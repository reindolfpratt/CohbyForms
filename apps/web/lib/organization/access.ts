import "server-only";
import { IS_FORMBRICKS_CLOUD } from "@/lib/constants";
import { getIsMultiOrgEnabled } from "@/modules/ee/license-check/lib/utils";

/**
 * Whether people may open an organization of their own on this installation.
 *
 * The hosted service is multi-tenant by design: every sign-up gets its own organization. Self-hosted
 * installations stay single-tenant unless their license includes multiple organizations.
 */
export const getCanCreateOrganizations = async (): Promise<boolean> => {
  if (IS_FORMBRICKS_CLOUD) return true;
  return getIsMultiOrgEnabled();
};
