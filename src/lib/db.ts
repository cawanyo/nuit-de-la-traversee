import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import type { Db } from "./types";
import { seed } from "./seed";

// A small JSON-file store: enough for one event and a few thousand records.
// Swap this module for a real database (Postgres, SQLite) before going to production
// on a host with an ephemeral filesystem.
const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<Db> {
  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    const stored = JSON.parse(raw) as Partial<Db>;
    // New event settings get their default until the organizers change them.
    return { ...structuredClone(seed), ...stored, event: { ...structuredClone(seed.event), ...stored.event } } as Db;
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

/** Read a snapshot of the store. Always at request time, so organizer edits show at once. */
export async function read(): Promise<Db> {
  await connection();
  const run = queue.then(load);
  queue = run.catch(() => undefined);
  return run;
}

/** Run a mutation in order with every other write, then persist it. */
export function write<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const db = await load();
    const result = await fn(db);
    await save(db);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

export const newId = () => randomUUID().slice(0, 8);
