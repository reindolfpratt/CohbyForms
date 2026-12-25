import "server-only";
import { OperationNotAllowedError, ResourceNotFoundError } from "@formbricks/types/errors";
import {
  TOrganizationBilling,
  TOrganizationBillingPlan,
  TOrganizationBillingPlanLimits,
} from "@formbricks/types/organizations";
import { BILLING_LIMITS, IS_FORMBRICKS_CLOUD, PROJECT_FEATURE_KEYS } from "@/lib/constants";
import { getOrganization, getOrganizationByEnvironmentId } from "@/lib/organization/service";
import { getOrganizationProjectsLimit } from "@/modules/ee/license-check/lib/utils";

const LIMITS_BY_PLAN = {
  free: BILLING_LIMITS.FREE,
  startup: BILLING_LIMITS.STARTUP,
  enterprise: BILLING_LIMITS.ENTERPRISE,
} as const;

/** The limits a plan comes with. The only place that turns a plan into limits. */
export const getPlanLimits = (plan: TOrganizationBillingPlan): TOrganizationBillingPlanLimits => {
  const limits = LIMITS_BY_PLAN[plan];
  return {
    projects: limits.PROJECTS,
    monthly: { responses: limits.RESPONSES, miu: limits.MIU },
  };
};

export const isPaidPlan = (plan: TOrganizationBillingPlan): boolean => plan !== PROJECT_FEATURE_KEYS.FREE;

/** Refuses an action on the free plan. Use next to every screen that is locked on the free plan. */
export const assertPaidPlan = async (organizationId: string, message: string): Promise<void> => {
  const organization = await getOrganization(organizationId);
  if (!organization) throw new ResourceNotFoundError("Organization", organizationId);
  if (!isPaidPlan(organization.billing.plan)) throw new OperationNotAllowedError(message);
};

/** Same rule for routes that only know the environment */
export const getIsEnvironmentOnPaidPlan = async (environmentId: string): Promise<boolean> => {
  const organization = await getOrganizationByEnvironmentId(environmentId);
  return organization ? isPaidPlan(organization.billing.plan) : false;
};

/** On the hosted service the plan sets the number of workspaces, elsewhere the license does. */
export const getWorkspaceLimit = async (limits: TOrganizationBilling["limits"]): Promise<number> => {
  if (IS_FORMBRICKS_CLOUD) return limits.projects ?? Infinity;
  return getOrganizationProjectsLimit(limits);
};
