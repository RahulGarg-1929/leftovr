import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Reuse one connection pool across hot reloads and serverless invocations
const globalForDb = globalThis;

const pool =
  globalForDb.__leftovrPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
  });

if (process.env.NODE_ENV !== "production") globalForDb.__leftovrPool = pool;

export const db = drizzle(pool, { schema });
export * from "./schema";
