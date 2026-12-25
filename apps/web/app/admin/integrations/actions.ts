"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@formbricks/database";
import { ADMIN_INTEGRATION_TYPES, TAdminIntegrationType } from "@/app/admin/lib/integration-types";
import { assertSuperAdmin } from "@/lib/user/super-admin";

const ZToggleIntegration = z.object({ type: z.enum(ADMIN_INTEGRATION_TYPES), isEnabled: z.boolean() });

export async function toggleIntegrationAction(integrationType: TAdminIntegrationType, enabled: boolean) {
  await assertSuperAdmin();
  const { type, isEnabled } = ZToggleIntegration.parse({ type: integrationType, isEnabled: enabled });

  await prisma.globalIntegrationSettings.upsert({
    where: { type },
    update: { isEnabled },
    create: { type, isEnabled },
  });

  revalidatePath("/admin/integrations");
  revalidatePath("/(app)/environments/[environmentId]/workspace/integrations", "page");
}
