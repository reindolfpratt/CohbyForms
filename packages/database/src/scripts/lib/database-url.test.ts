import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { getDeployTarget, getDirectDatabaseUrl } from "./database-url";

const POOLED =
  "postgresql://user:p%40ss@ep-example-123-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require";
const DIRECT = "postgresql://user:p%40ss@ep-example-123.us-east-1.aws.neon.tech/neondb?sslmode=require";

void describe("getDirectDatabaseUrl", () => {
  void test("turns Neon's pooled address into the direct one", () => {
    assert.equal(getDirectDatabaseUrl(POOLED), DIRECT);
    assert.equal(getDirectDatabaseUrl(`${POOLED}&pgbouncer=true`), DIRECT);
  });

  void test("keeps a direct address", () => {
    assert.equal(getDirectDatabaseUrl(DIRECT), DIRECT);
  });

  void test("leaves other providers alone", () => {
    const url = "postgresql://postgres:postgres@my-pooler.example.com:5432/app?pgbouncer=true";
    assert.equal(getDirectDatabaseUrl(url), url);
  });
});

void describe("getDeployTarget", () => {
  void test("never migrates outside a production deployment", () => {
    for (const VERCEL_ENV of [undefined, "", "preview", "development"]) {
      assert.equal(getDeployTarget({ VERCEL_ENV, DATABASE_URL: POOLED }).shouldMigrate, false);
    }
  });

  void test("uses the direct address in production", () => {
    assert.deepEqual(getDeployTarget({ VERCEL_ENV: "production", DATABASE_URL: POOLED }), {
      shouldMigrate: true,
      databaseUrl: DIRECT,
    });
  });

  void test("prefers MIGRATE_DATABASE_URL unless it is empty", () => {
    const other = "postgresql://a:b@localhost:5432/other";
    assert.deepEqual(
      getDeployTarget({ VERCEL_ENV: "production", DATABASE_URL: POOLED, MIGRATE_DATABASE_URL: other }),
      { shouldMigrate: true, databaseUrl: other }
    );
    assert.deepEqual(
      getDeployTarget({ VERCEL_ENV: "production", DATABASE_URL: other, MIGRATE_DATABASE_URL: "" }),
      { shouldMigrate: true, databaseUrl: other }
    );
  });

  void test("fails loudly when production has no database address", () => {
    assert.throws(() => getDeployTarget({ VERCEL_ENV: "production" }), /DATABASE_URL/);
  });
});
