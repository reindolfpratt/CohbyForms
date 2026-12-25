import "server-only";
import { createCacheKey } from "@formbricks/cache";
import { TOrganizationBillingPlanLimits } from "@formbricks/types/organizations";
import { cache } from "@/lib/cache";
import { IS_FORMBRICKS_CLOUD } from "@/lib/constants";
import { getMonthlyOrganizationResponseCount } from "@/lib/organization/service";

/**
 * Whether an organization on the hosted version has used up the responses its plan includes this month.
 * The count is cached for a minute because this runs every time a survey is opened.
 */
export const getIsMonthlyResponseLimitReached = async (
  organizationId: string,
  limits: TOrganizationBillingPlanLimits
): Promise<boolean> => {
  const monthlyLimit = limits.monthly.responses;
  if (!IS_FORMBRICKS_CLOUD || monthlyLimit === null) return false;

  const responseCount = await cache.withCache(
    () => getMonthlyOrganizationResponseCount(organizationId),
    createCacheKey.custom("analytics", organizationId, "monthly_response_count"),
    60 * 1000
  );

  return responseCount >= monthlyLimit;
};
