import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import type { MigrationScript } from "../migration-runner";
import { BASELINE_MIGRATION, recordBaseline } from "./baseline";

const { env } = process;
const packageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

const migrations: MigrationScript[] = [
  { type: "schema", name: "20240101000000_first" },
  { type: "data", id: "data-old", name: "20240102000000_old_data" },
  { type: "schema", name: BASELINE_MIGRATION },
  { type: "schema", name: "20991231000000_newer" },
  { type: "data", id: "data-new", name: "20991231000001_newer_data" },
];

const createPrisma = (existingTables: string[]) => {
  const statements: { sql: string; values: unknown[] }[] = [];
  const prisma = {
    $queryRaw: (_strings: TemplateStringsArray, table: string) =>
      Promise.resolve([{ exists: existingTables.some((name) => table === `public."${name}"`) }]),
    $transaction: (run: (tx: unknown) => Promise<void>) =>
      run({
        $executeRaw: (strings: TemplateStringsArray, ...values: unknown[]) => {
          statements.push({ sql: strings.join("?"), values });
          return Promise.resolve(1);
        },
      }),
  } as unknown as Parameters<typeof recordBaseline>[0]["prisma"];

  return { prisma, statements };
};

void describe("recordBaseline", () => {
  let dir = "";
  let originalPath: string | undefined;

  // Stands in for "pnpm prisma migrate diff"
  const fakeDiff = (exitCode: number, output = "") =>
    fs.writeFile(path.join(dir, "bin/pnpm"), `#!/bin/sh\necho "${output}"\nexit ${exitCode.toString()}\n`, {
      mode: 0o755,
    });

  before(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "baseline-"));
    await fs.mkdir(path.join(dir, "bin"));
    for (const { type, name } of migrations) {
      await fs.mkdir(path.join(dir, name));
      if (type === "schema") await fs.writeFile(path.join(dir, name, "migration.sql"), "SELECT 1;");
    }
    originalPath = env.PATH;
    env.PATH = `${path.join(dir, "bin")}:${originalPath ?? ""}`;
  });

  after(async () => {
    env.PATH = originalPath;
    await fs.rm(dir, { recursive: true });
  });

  const run = (prisma: Parameters<typeof recordBaseline>[0]["prisma"]) =>
    recordBaseline({ prisma, migrations, migrationsDir: dir, baselineSchemaPath: "schema.prisma" });

  void test("does nothing for an empty database or one with a history", async () => {
    await fakeDiff(1);
    for (const tables of [[], ["Survey", "_prisma_migrations"]]) {
      const { prisma, statements } = createPrisma(tables);
      await run(prisma);
      assert.deepEqual(statements, []);
    }
  });

  void test("changes nothing when the structure differs or can't be read", async () => {
    const { prisma, statements } = createPrisma(["Survey"]);
    await fakeDiff(2, "Changed the Survey table");
    await assert.rejects(run(prisma), /Nothing was changed[\s\S]*Changed the Survey table/);
    await fakeDiff(1);
    await assert.rejects(run(prisma), /Could not compare/);
    assert.deepEqual(statements, []);
  });

  void test("records only the migrations up to the baseline", async () => {
    const { prisma, statements } = createPrisma(["Survey"]);
    await fakeDiff(0);
    await run(prisma);

    assert.match(statements[0].sql, /CREATE TABLE "public"."_prisma_migrations"/);
    assert.deepEqual(
      statements.slice(1).map(({ values }) => values.slice(-2)),
      [
        // sha256 of "SELECT 1;"
        ["17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a", "20240101000000_first"],
        ["17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a", BASELINE_MIGRATION],
        ["data-old", "20240102000000_old_data"],
      ]
    );
  });
});

void describe("baseline files", () => {
  void test("the baseline migration still exists", async () => {
    await fs.access(path.join(packageDir, "migration", BASELINE_MIGRATION, "migration.sql"));
    await fs.access(path.join(packageDir, "baseline/schema.prisma"));
  });
});
