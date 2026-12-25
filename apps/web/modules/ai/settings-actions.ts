"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@formbricks/database";
import { ZId } from "@formbricks/types/common";
import { ResourceNotFoundError } from "@formbricks/types/errors";
import { assertPaidPlan } from "@/lib/billing/plans";
import { authenticatedActionClient } from "@/lib/utils/action-client";
import { checkAuthorizationUpdated } from "@/lib/utils/action-client/action-client-middleware";
import { applyAIKeyChanges } from "./lib/crypto";

// No spaces or line breaks: the key is sent in a header. null removes the saved key.
const ZApiKeyChange = z
  .string()
  .trim()
  .max(500)
  .regex(/^[\x21-\x7E]*$/, "This does not look like an API key")
  .nullable()
  .optional();

const ZUpdateOrganizationAISettingsAction = z.object({
  organizationId: ZId,
  isAIEnabled: z.boolean(),
  keys: z.object({ openai: ZApiKeyChange, anthropic: ZApiKeyChange, google: ZApiKeyChange }).strict(),
});

export const updateOrganizationAISettingsAction = authenticatedActionClient
  .schema(ZUpdateOrganizationAISettingsAction)
  .action(async ({ ctx, parsedInput }) => {
    const { organizationId, isAIEnabled, keys } = parsedInput;

    await checkAuthorizationUpdated({
      userId: ctx.user.id,
      organizationId,
      access: [{ type: "organization", roles: ["owner", "manager"] }],
    });
    await assertPaidPlan(organizationId, "AI features are not part of the free plan");

    const organization = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { aiConfig: true },
    });
    if (!organization) throw new ResourceNotFoundError("Organization", organizationId);

    const aiConfig = applyAIKeyChanges(organization.aiConfig, keys);

    await prisma.organization.update({
      where: { id: organizationId },
      data: { isAIEnabled, aiConfig },
      select: { id: true },
    });

    revalidatePath("/(app)/environments/[environmentId]", "layout");

    return { isAIEnabled, savedKeys: aiConfig.providers.map((provider) => provider.id) };
  });
