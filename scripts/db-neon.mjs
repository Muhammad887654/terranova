import { readFile } from "node:fs/promises";
import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";

neonConfig.webSocketConstructor = ws;

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not configured");

const file = process.argv[2];
if (!file) throw new Error("SQL file argument is required");

const pool = new Pool({ connectionString });
try {
  const sql = await readFile(file, "utf8");
  await pool.query(sql);
  console.log(`Applied ${file} to Neon`);
} finally {
  await pool.end();
}
