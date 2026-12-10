import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Unit tests. Tests that need Postgres run only when TEST_DATABASE_URL points
// at a throwaway database (its tables are wiped), e.g.
//   TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/leftovr_test npm test
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    globalSetup: ["tests/global-setup.mjs"],
    fileParallelism: false,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "",
      GEMINI_API_KEY: "test-key",
      UNSPLASH_ACCESS_KEY: "",
    },
  },
});
