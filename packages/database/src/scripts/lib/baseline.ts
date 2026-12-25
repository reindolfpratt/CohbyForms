import { type PrismaClient } from "@prisma/client";
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { logger } from "@formbricks/logger";
import type { MigrationScript } from "../migration-runner";

const execFileAsync = promisify(execFile);

/**
 * Databases created with "prisma db push" have all tables but no record of the migrations. The last migration
 * whose result is part of baseline/schema.prisma. Everything after it runs as a normal migration.
 */
export const BASELINE_MIGRATION = "20261216120000_add_connected_apps";

type TPrismaClient = Pick<PrismaClient, "$queryRaw" | "$transaction">;

const doesTableExist = async (prisma: TPrismaClient, tableName: string): Promise<boolean> => {
  const [result] = await prisma.$queryRaw<{ exists: boolean }[]>`
    SELECT to_regclass(${`public."${tableName}"`}) IS NOT NULL AS "exists"
  `;
  return result.exists;
};

export const hasMigrationHistory = (prisma: TPrismaClient): Promise<boolean> =>
  doesTableExist(prisma, "_prisma_migrations");

/**
 * Compares the database with the frozen structure. "migrate diff" only reads: it exits with 0 when both are the
 * same and with 2 when they differ. It takes the address from DATABASE_URL, which keeps the password out of the
 * command and the build log.
 */
export const getStructureDifferences = async (baselineSchemaPath: string): Promise<string | null> => {
  try {
    await execFileAsync("pnpm", [
      "prisma",
      "migrate",
      "diff",
      "--from-schema-datasource",
      baselineSchemaPath,
      "--to-schema-datamodel",
      baselineSchemaPath,
      "--exit-code",
    ]);
    return null;
  } catch (error) {
    const { code, stdout, stderr } = error as { code?: number | string; stdout?: string; stderr?: string };

    if (code === 2) {
      return stdout?.trim() ?? "unknown differences";
    }

    throw new Error(
      `Could not compare the database with the expected structure. ${stderr?.trim() ?? ""}`.trim()
    );
  }
};

/**
 * Records the migrations a database already contains, so that only newer ones run from now on. Nothing is changed
 * when the database is empty, already has a history, or doesn't match the expected structure.
 */
export const recordBaseline = async ({
  prisma,
  migrations,
  migrationsDir,
  baselineSchemaPath,
}: {
  prisma: TPrismaClient;
  migrations: MigrationScript[];
  migrationsDir: string;
  baselineSchemaPath: string;
}): Promise<void> => {
  if (await hasMigrationHistory(prisma)) return;
  if (!(await doesTableExist(prisma, "Survey"))) return;

  logger.info("The database has tables but no migration history. Checking its structure...");

  const differences = await getStructureDifferences(baselineSchemaPath);
  if (differences) {
    throw new Error(
      `The database has no migration history and differs from the expected structure at ${BASELINE_MIGRATION}. Nothing was changed. Differences:\n${differences}`
    );
  }

  const coveredMigrations = migrations.filter(({ name }) => name <= BASELINE_MIGRATION);
  const schemaMigrations = await Promise.all(
    coveredMigrations
      .filter(({ type }) => type === "schema")
      .map(async ({ name }) => {
        const sql = await fs.readFile(path.join(migrationsDir, name, "migration.sql"));
        return { name, checksum: createHash("sha256").update(sql).digest("hex") };
      })
  );
  const dataMigrations = coveredMigrations.filter(({ type }) => type === "data");

  await prisma.$transaction(
    async (tx) => {
      // Same table as the one Prisma creates. This fails when another deployment created it in the meantime.
      await tx.$executeRaw`
        CREATE TABLE "public"."_prisma_migrations" (
          "id" VARCHAR(36) PRIMARY KEY NOT NULL,
          "checksum" VARCHAR(64) NOT NULL,
          "finished_at" TIMESTAMPTZ,
          "migration_name" VARCHAR(255) NOT NULL,
          "logs" TEXT,
          "rolled_back_at" TIMESTAMPTZ,
          "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
          "applied_steps_count" INTEGER NOT NULL DEFAULT 0
        )
      `;

      for (const { name, checksum } of schemaMigrations) {
        await tx.$executeRaw`
          INSERT INTO "public"."_prisma_migrations" ("id", "checksum", "finished_at", "migration_name", "started_at", "applied_steps_count")
          VALUES (${randomUUID()}, ${checksum}, clock_timestamp(), ${name}, clock_timestamp(), 1)
        `;
      }

      for (const { id, name } of dataMigrations) {
        await tx.$executeRaw`
          INSERT INTO "public"."DataMigration" ("id", "name", "status", "finished_at")
          VALUES (${id}, ${name}, 'applied', now())
          ON CONFLICT DO NOTHING
        `;
      }
    },
    { timeout: 5 * 60 * 1000 }
  );

  logger.info(
    `Recorded ${schemaMigrations.length.toString()} schema and ${dataMigrations.length.toString()} data migrations as already applied`
  );
};
