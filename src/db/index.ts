import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL environment variable is required");
}

const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
};

const parsedPoolMax = Number.parseInt(process.env.DB_POOL_MAX ?? "", 10);
const poolMax =
  Number.isFinite(parsedPoolMax) && parsedPoolMax >= 1 && parsedPoolMax <= 100
    ? parsedPoolMax
    : 10;

export const pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString: databaseUrl,
    max: poolMax,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 15_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.pgPool = pool;
}

export const db = drizzle(pool, { schema });
export type Database = typeof db;
