/**
 * Migrations need a direct connection. Neon's pooled address is the direct one with "-pooler" added to the first
 * part of the host name, so it can be turned into the direct address.
 */
export const getDirectDatabaseUrl = (databaseUrl: string): string => {
  const url = new URL(databaseUrl);

  if (!url.hostname.endsWith(".neon.tech")) {
    return databaseUrl;
  }

  const [endpoint, ...rest] = url.hostname.split(".");
  url.hostname = [endpoint.replace(/-pooler$/, ""), ...rest].join(".");
  url.searchParams.delete("pgbouncer");

  return url.toString();
};

type TDeployTarget = { shouldMigrate: false; reason: string } | { shouldMigrate: true; databaseUrl: string };

/**
 * Previews use the same database as the live site, so only a production deployment may change it.
 */
export const getDeployTarget = (env: Record<string, string | undefined>): TDeployTarget => {
  if (env.VERCEL_ENV !== "production") {
    return { shouldMigrate: false, reason: "this is not a production deployment" };
  }

  // An empty value counts as not set
  const databaseUrl = [env.MIGRATE_DATABASE_URL, env.DATABASE_URL].find(Boolean);

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not available during the build, so the database can't be updated.");
  }

  return { shouldMigrate: true, databaseUrl: getDirectDatabaseUrl(databaseUrl) };
};
