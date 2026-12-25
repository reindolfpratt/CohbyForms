import { logger } from "@formbricks/logger";
import { getDeployTarget } from "./lib/database-url";

/**
 * Runs after the build on Vercel. When it fails the deployment fails too, and the previous version stays live.
 */
const deployMigrations = async (): Promise<void> => {
  const target = getDeployTarget(process.env);

  if (!target.shouldMigrate) {
    logger.info(`Skipping database migrations: ${target.reason}`);
    return;
  }

  // The Prisma client reads the address when the runner is loaded, so it has to be set before that
  process.env.DATABASE_URL = target.databaseUrl;
  const { applyMigrations } = await import("./migration-runner");
  await applyMigrations();
};

deployMigrations()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    logger.fatal(error, "Migration failed");
    process.exit(1);
  });
