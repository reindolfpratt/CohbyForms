import "server-only";
import type { TFunction } from "i18next";
import { OperationNotAllowedError } from "@formbricks/types/errors";
import { TTemplate } from "@formbricks/types/templates";
import { getOrganizationAIKeys } from "@/modules/survey/lib/organization";
import { decryptAIConfig } from "./crypto";
import { askProvider } from "./providers";
import { SURVEY_DRAFT_JSON_SCHEMA, buildTemplateFromDraft } from "./survey-draft";

const SYSTEM_PROMPT = `You design surveys and forms. Write a survey that fits the user's description.

- Write in the language of the description, unless it asks for another one.
- Without a number in the description, write 5 to 10 questions. Never write more than 50.
- Pick the question type that makes answering easiest. "nps" is the 0 to 10 recommendation question and "rating" is a 1 to 5 scale.
- "options" holds the choices of singleChoice, multipleChoice and ranking questions (2 to 25), and for consent one entry: the sentence next to the checkbox. Leave it empty for all other types.
- "lowLabel" and "highLabel" name the ends of nps and rating scales. Leave them empty for all other types.
- Leave "description" empty unless the question needs an explanation.
- Use plain text only, no HTML or Markdown.`;

export const generateSurveyFromPrompt = async (
  organizationId: string,
  prompt: string,
  t: TFunction
): Promise<TTemplate> => {
  const organization = await getOrganizationAIKeys(organizationId);
  if (!organization?.isAIEnabled) {
    throw new OperationNotAllowedError("AI features are turned off for this organization.");
  }

  const [provider] = decryptAIConfig(organization.aiConfig).providers;
  if (!provider) {
    throw new OperationNotAllowedError("Please add an AI API key in the organization settings first.");
  }

  const answer = await askProvider(provider.id, {
    apiKey: provider.apiKey,
    system: SYSTEM_PROMPT,
    prompt,
    schema: SURVEY_DRAFT_JSON_SCHEMA,
  });

  return buildTemplateFromDraft(answer, t);
};
