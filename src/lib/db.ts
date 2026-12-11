import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import postgres from "postgres";
import type { Db, Dish, Prize } from "./types";
import { seed } from "./seed";
import { ticketStock } from "./raffle";
import { withPhoto, type ShownPrize } from "./lot-photos";

/*
 * The whole event fits in one JSON document (content, registrations, orders): a few hundred KB at most.
 * - With DATABASE_URL (or POSTGRES_URL, as Vercel's Neon integration sets it), it lives in one Postgres row,
 *   and every change runs in a transaction holding that row's lock, so writes never overlap.
 * - Without it (local development), it lives in data/db.json, with writes queued in this process.
 */

const DATABASE_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL;

// Data from earlier versions of the site (several vendors, the raffle) that is no longer used.
const RETIRED = ["vendors", "prizes", "raffleOrders", "nextTicketNumber", "messages"];
const RETIRED_EVENT = ["ticketPriceCents", "maxTicketsPerOrder", "firstTicket", "lastTicket", "drawTime"];

/** Fills in settings added after the data was first saved, with their defaults, and drops retired ones. */
function normalize(stored: Partial<Db>): Db {
  const base = structuredClone(seed);
  const db = {
    ...base,
    ...stored,
    event: { ...base.event, ...stored.event },
    caterer: { ...base.caterer, ...stored.caterer },
    raffle: { ...base.raffle, ...stored.raffle },
  } as Db & Record<string, unknown>;
  for (const k of RETIRED) delete db[k];
  // Dishes no longer carry photos.
  for (const d of db.menu as (Dish & { image?: string })[]) delete d.image;
  for (const k of RETIRED_EVENT) delete (db.event as unknown as Record<string, unknown>)[k];
  // Prizes are no longer split into lots and services, and may carry a photo.
  for (const l of db.lots as (Prize & { kind?: string })[]) {
    delete l.kind;
    l.image ??= "";
  }
  return db;
}

/* ───────── Postgres ───────── */

const g = globalThis as unknown as { __ndltSql?: postgres.Sql; __ndltReady?: Promise<void> };

function sql() {
  // prepare: false keeps it compatible with poolers (Neon, Supabase, PgBouncer).
  g.__ndltSql ??= postgres(DATABASE_URL!, { max: 5, prepare: false, idle_timeout: 20, connect_timeout: 15, onnotice: () => {} });
  return g.__ndltSql;
}

function ready() {
  g.__ndltReady ??= (async () => {
    const s = sql();
    await s`create table if not exists ndlt_store (
      id int primary key,
      data jsonb not null,
      updated_at timestamptz not null default now()
    )`;
    await s`insert into ndlt_store (id, data) values (1, ${s.json(seed as unknown as postgres.JSONValue)}) on conflict (id) do nothing`;
  })().catch((err) => {
    g.__ndltReady = undefined;
    throw err;
  });
  return g.__ndltReady;
}

const asJson = (db: Db) => db as unknown as postgres.JSONValue;

async function pgRead(): Promise<Db> {
  await ready();
  const [row] = await sql()`select data from ndlt_store where id = 1`;
  return normalize(row.data as Partial<Db>);
}

async function pgWrite<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  await ready();
  return (await sql().begin(async (tx) => {
    const [row] = await tx`select data from ndlt_store where id = 1 for update`;
    const db = normalize(row.data as Partial<Db>);
    const result = await fn(db);
    await tx`update ndlt_store set data = ${tx.json(asJson(db))}, updated_at = now() where id = 1`;
    return result;
  })) as T;
}

/* ───────── Local file ───────── */

const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");
let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<Db> {
  try {
    return normalize(JSON.parse(await fs.readFile(DB_FILE, "utf8")) as Partial<Db>);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    const fresh = structuredClone(seed);
    await save(fresh);
    return fresh;
  }
}

async function save(db: Db) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${randomUUID()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2));
  await fs.rename(tmp, DB_FILE);
}

function fileRead(): Promise<Db> {
  const run = queue.then(load);
  queue = run.catch(() => undefined);
  return run;
}

function fileWrite<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const db = await load();
    const result = await fn(db);
    await save(db);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

/* ───────── API ───────── */

function backend() {
  if (!DATABASE_URL && process.env.VERCEL)
    throw new Error("DATABASE_URL manquant : ajoutez une base Postgres au projet Vercel (Storage → Neon), puis redéployez.");
  return DATABASE_URL ? "pg" : "file";
}

/** Read a snapshot of the store. Always at request time, so organizer edits show at once. */
export async function read(): Promise<Db> {
  await connection();
  return backend() === "pg" ? pgRead() : fileRead();
}

/** What visitors see: everything but registrations and orders, plus the seats already taken. */
export type Content = Pick<Db, "event" | "programme" | "caterer" | "menu" | "formulas" | "faq" | "raffle"> & {
  /** Each with its photo, or the one proposed for it. */
  lots: ShownPrize[];
  seatsTaken: number;
  ticketsLeft: number;
};

const CONTENT = "content";

/**
 * The public content, cached so public pages are served without a database round trip.
 * Every write expires it, so an organizer's change shows on the next visit.
 */
export async function readContent(): Promise<Content> {
  "use cache";
  cacheTag(CONTENT);
  cacheLife("hours");
  const db = backend() === "pg" ? await pgRead() : await fileRead();
  const seatsTaken = db.registrations.filter((r) => r.status === "confirmée").reduce((n, r) => n + r.guests, 0);
  const { event, programme, caterer, menu, formulas, faq, raffle, lots } = db;
  const ticketsLeft = ticketStock(raffle, db.ticketOrders).left;
  return { event, programme, caterer, menu, formulas, faq, raffle, lots: lots.map(withPhoto), seatsTaken, ticketsLeft };
}

/** Run a mutation in order with every other write, then persist it. */
export async function write<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  const result = await (backend() === "pg" ? pgWrite(fn) : fileWrite(fn));
  revalidateTag(CONTENT, { expire: 0 });
  return result;
}

export const newId = () => randomUUID().slice(0, 8);
