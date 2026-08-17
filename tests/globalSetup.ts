import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { resolve } from "node:path";

const TEST_DATABASE_URL = "file:./test.db";
const testDatabaseFiles = [
  resolve(process.cwd(), "prisma/test.db"),
  resolve(process.cwd(), "prisma/test.db-journal"),
];

export default function globalSetup(): () => void {
  if (process.env.DATABASE_URL !== TEST_DATABASE_URL) {
    throw new Error(`Refusing to reset non-test database: ${process.env.DATABASE_URL ?? "<unset>"}`);
  }

  for (const file of testDatabaseFiles) rmSync(file, { force: true });

  execFileSync(
    "npx",
    ["prisma", "db", "push", "--skip-generate"],
    {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
      stdio: "pipe",
    }
  );

  return () => {
    for (const file of testDatabaseFiles) rmSync(file, { force: true });
  };
}
