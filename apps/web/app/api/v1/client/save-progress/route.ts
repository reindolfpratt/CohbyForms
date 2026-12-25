import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@formbricks/database";
import { logger } from "@formbricks/logger";
import { TooManyRequestsError } from "@formbricks/types/errors";
import { responses } from "@/app/lib/api/response";
import { getPublicDomain } from "@/lib/getPublicUrl";
import { createResumeToken } from "@/lib/jwt";
import { getSurvey } from "@/lib/survey/service";
import { findMatchingLocale } from "@/lib/utils/locale";
import { applyIPRateLimit, applyRateLimit } from "@/modules/core/rate-limit/helpers";
import { rateLimitConfigs } from "@/modules/core/rate-limit/rate-limit-configs";
import { getOrganizationLogoUrl } from "@/modules/ee/whitelabel/email-customization/lib/organization";
import { sendResumeSurveyEmail } from "@/modules/email";
import { getEnvironmentContextForLinkSurvey } from "@/modules/survey/link/lib/environment";

const ZSaveProgressInput = z.object({
  surveyId: z.string().cuid2(),
  responseId: z.string().cuid2(),
  blockId: z.string().optional(),
  email: z.string().email().max(255),
});

export const POST = async (request: NextRequest): Promise<Response> => {
  try {
    await applyIPRateLimit(rateLimitConfigs.actions.saveSurveyProgress);

    const input = ZSaveProgressInput.safeParse(await request.json().catch(() => null));
    if (!input.success) {
      return responses.badRequestResponse("Invalid input");
    }

    const { surveyId, responseId, blockId, email } = input.data;

    const survey = await getSurvey(surveyId);
    if (survey?.type !== "link" || survey.status !== "inProgress") {
      return responses.notFoundResponse("Survey", surveyId);
    }

    if (survey.metadata?.isSaveProgressHidden) {
      return responses.forbiddenResponse("Saving progress is turned off for this survey");
    }

    const response = await prisma.response.findFirst({
      where: { id: responseId, surveyId },
      select: { finished: true, language: true },
    });

    if (!response) {
      return responses.notFoundResponse("Response", responseId);
    }

    if (response.finished) {
      return responses.badRequestResponse("Response is already finished");
    }

    await applyRateLimit(rateLimitConfigs.actions.saveSurveyProgressPerResponse, responseId);

    const resumeUrl = new URL(`/s/${surveyId}`, getPublicDomain());
    resumeUrl.searchParams.set(
      "resume",
      createResumeToken({
        responseId,
        blockId: survey.blocks.some((block) => block.id === blockId) ? blockId : undefined,
      })
    );
    if (response.language) {
      resumeUrl.searchParams.set("lang", response.language);
    }
    const resumeLink = resumeUrl.toString();

    const { organizationId } = await getEnvironmentContextForLinkSurvey(survey.environmentId);
    const logoUrl = await getOrganizationLogoUrl(organizationId);

    const emailSent = await sendResumeSurveyEmail({
      email,
      surveyName: survey.name,
      resumeLink,
      logoUrl: logoUrl ?? undefined,
      locale: await findMatchingLocale(),
    });

    // The respondent gets the link to copy only if it could not be emailed
    return Response.json({ success: true, emailSent, ...(emailSent ? {} : { resumeLink }) });
  } catch (error) {
    if (error instanceof TooManyRequestsError) {
      return responses.tooManyRequestsResponse(error.message);
    }

    logger.error(error, "Error saving survey progress");
    return responses.internalServerErrorResponse("Could not save the progress");
  }
};
