"use server";

import { z } from "zod";
import { ZId } from "@formbricks/types/common";
import { authenticatedActionClient } from "@/lib/utils/action-client";
import { checkAuthorizationUpdated } from "@/lib/utils/action-client/action-client-middleware";
import { getOrganizationIdFromEnvironmentId, getProjectIdFromEnvironmentId } from "@/lib/utils/helper";
import { getTranslate } from "@/lingodotdev/server";
import { MAX_PROMPT_LENGTH } from "@/modules/ai/lib/constants";
import { applyRateLimit } from "@/modules/core/rate-limit/helpers";
import { rateLimitConfigs } from "@/modules/core/rate-limit/rate-limit-configs";
import { generateSurveyFromPrompt } from "./lib/service";

const ZGenerateSurveyAction = z.object({
  environmentId: ZId,
  prompt: z.string().trim().min(1).max(MAX_PROMPT_LENGTH),
});

export const generateSurveyAction = authenticatedActionClient
  .schema(ZGenerateSurveyAction)
  .action(async ({ ctx, parsedInput }) => {
    const organizationId = await getOrganizationIdFromEnvironmentId(parsedInput.environmentId);

    // The same people who can create a survey here, because this spends the organization's AI credit
    await checkAuthorizationUpdated({
      userId: ctx.user.id,
      organizationId,
      access: [
        {
          type: "organization",
          roles: ["owner", "manager"],
        },
        {
          type: "projectTeam",
          projectId: await getProjectIdFromEnvironmentId(parsedInput.environmentId),
          minPermission: "readWrite",
        },
      ],
    });

    await applyRateLimit(rateLimitConfigs.actions.generateSurvey, organizationId);

    return await generateSurveyFromPrompt(organizationId, parsedInput.prompt, await getTranslate());
  });
