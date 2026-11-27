import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "./db.js";
import { runMigrations } from "./migrate.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_PATH = path.resolve(__dirname, "../db/seeds/001_miraflores_ways_seed.sql");

export async function runSeed() {
  await runMigrations();

  const existing = await pool.query("SELECT COUNT(*)::int AS total FROM ways");
  if (existing.rows[0].total > 0) {
    console.log(`[seed] ways ya tiene ${existing.rows[0].total} aristas; omitiendo seed.`);
    return;
  }

  const sql = await fs.readFile(SEED_PATH, "utf8");
  await pool.query(sql);
  console.log("[seed] Red peatonal de Miraflores cargada en ways.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runSeed()
    .then(() => pool.end())
    .catch((error) => {
      console.error("[seed] Error:", error);
      process.exitCode = 1;
      return pool.end();
    });
}
