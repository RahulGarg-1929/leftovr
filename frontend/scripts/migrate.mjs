// Applies database migrations from ./drizzle. Runs before `next build`.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { existsSync } from "node:fs";

// Load local settings when running on your machine (Vercel sets env vars itself)
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

if (!process.env.DATABASE_URL) {
  console.warn("⚠️ DATABASE_URL not set, skipping database migrations");
  process.exit(0);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  console.log("✅ Database migrations applied");
} finally {
  await pool.end();
}
