import { logger } from "@formbricks/logger";
import type { MigrationScript } from "../../src/scripts/migration-runner";

export const renameCustomPlanToEnterprise: MigrationScript = {
  type: "data",
  id: "k3v9q2mhx7t1wz8pr5cy6bd0",
  name: "20261224120100_rename_custom_plan_to_enterprise",
  run: async ({ tx }) => {
    // Only the plan's name changes. Limits and billing details stay as they are.
    const updatedOrganizations = await tx.$executeRaw`
      UPDATE "Organization"
      SET billing = jsonb_set(billing, '{plan}', '"enterprise"')
      WHERE billing->>'plan' = 'custom'
    `;

    logger.info(`Renamed the plan of ${updatedOrganizations.toString()} organizations to "enterprise"`);
  },
};
