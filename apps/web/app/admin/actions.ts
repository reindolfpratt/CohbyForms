"use server";

import { revalidatePath } from "next/cache";
import { ZId } from "@formbricks/types/common";
import { ResourceNotFoundError } from "@formbricks/types/errors";
import { TOrganizationBillingPlan, ZOrganizationBillingPlan } from "@formbricks/types/organizations";
import { getPlanLimits } from "@/lib/billing/plans";
import { getOrganization, updateOrganization } from "@/lib/organization/service";
import { assertSuperAdmin } from "@/lib/user/super-admin";

export async function updateOrganizationTierAction(
  organizationId: string,
  newPlan: TOrganizationBillingPlan
) {
  await assertSuperAdmin();
  const id = ZId.parse(organizationId);
  const plan = ZOrganizationBillingPlan.parse(newPlan);

  const organization = await getOrganization(id);
  if (!organization) throw new ResourceNotFoundError("Organization", id);

  await updateOrganization(id, {
    billing: { ...organization.billing, plan, limits: getPlanLimits(plan) },
  });

  revalidatePath("/admin");
  return { success: true, plan };
}
