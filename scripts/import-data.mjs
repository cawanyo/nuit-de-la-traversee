// Copies the local data (data/db.json and data/uploads) into the online database and Vercel Blob.
//
//   vercel env pull .env.production.local
//   node --env-file=.env.production.local scripts/import-data.mjs [--force]
//
// Without --force it refuses to replace data that already has registrations or orders online.
import { readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import { put } from "@vercel/blob";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.error("DATABASE_URL manquant. Récupérez les variables avec « vercel env pull .env.production.local ».");
  process.exit(1);
}
const force = process.argv.includes("--force");
const dataDir = process.env.LOCAL_DATA_DIR ?? path.join(process.cwd(), "data");
const db = JSON.parse(await readFile(path.join(dataDir, "db.json"), "utf8"));

// Local photos (/media/…) move to Vercel Blob so they still show once online.
const types = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
async function movePhoto(src) {
  if (!src?.startsWith("/media/")) return src;
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.warn(`  photo ${src} gardée telle quelle : BLOB_READ_WRITE_TOKEN manquant`);
    return src;
  }
  const name = src.slice(7);
  const body = await readFile(path.join(dataDir, "uploads", name));
  const blob = await put(`photos/${name}`, body, { access: "public", contentType: types[name.split(".").pop()] });
  console.log(`  photo envoyée : ${name}`);
  return blob.url;
}
for (const v of db.vendors ?? []) v.image = await movePhoto(v.image);
for (const p of db.prizes ?? []) if (p.image) p.image = await movePhoto(p.image);

const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
try {
  await sql`create table if not exists ndlt_store (id int primary key, data jsonb not null, updated_at timestamptz not null default now())`;
  const [row] = await sql`select data from ndlt_store where id = 1`;
  const online = row?.data;
  const busy = online && ((online.registrations?.length ?? 0) > 0 || (online.raffleOrders?.length ?? 0) > 0);
  if (busy && !force) {
    console.error(
      `La base en ligne contient déjà ${online.registrations.length} inscription(s) et ${online.raffleOrders.length} commande(s). ` +
        "Relancez avec --force pour les remplacer.",
    );
    process.exit(1);
  }
  await sql`insert into ndlt_store (id, data) values (1, ${sql.json(db)})
            on conflict (id) do update set data = excluded.data, updated_at = now()`;
  console.log(
    `Import terminé : ${db.registrations?.length ?? 0} inscription(s), ${db.raffleOrders?.length ?? 0} commande(s), ` +
      `${db.vendors?.length ?? 0} prestataire(s), ${db.prizes?.length ?? 0} lot(s).`,
  );
} finally {
  await sql.end();
}
