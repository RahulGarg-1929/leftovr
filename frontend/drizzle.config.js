import { defineConfig } from "drizzle-kit";
import { existsSync } from "node:fs";

// Load local settings when running on your machine (Vercel sets env vars itself)
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.js",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL },
});
