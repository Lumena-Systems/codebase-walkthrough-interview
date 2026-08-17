import { defineConfig } from "vitest/config";

// Tests must never inherit a developer's configured database.
process.env.DATABASE_URL = "file:./test.db";

export default defineConfig({
  test: {
    fileParallelism: false,
    globalSetup: ["./tests/globalSetup.ts"],
    hookTimeout: 30_000,
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
  },
});
