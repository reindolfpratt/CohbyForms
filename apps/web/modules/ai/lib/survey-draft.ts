import type { TFunction } from "i18next";
import { z } from "zod";
import { UnknownError } from "@formbricks/types/errors";
import { TSurveyElement, TSurveyElementTypeEnum } from "@formbricks/types/surveys/elements";
import { TTemplate, ZTemplate } from "@formbricks/types/templates";
import {
  buildBlock,
  buildConsentElement,
  buildMultipleChoiceElement,
  buildNPSElement,
  buildOpenTextElement,
  buildRatingElement,
} from "@/app/lib/survey-block-builder";
import { getDefaultEndingCard } from "@/app/lib/survey-builder";
import { createI18nString } from "@/lib/i18n/utils";

const QUESTION_TYPES = [
  "shortText",
  "longText",
  "email",
  "phone",
  "number",
  "url",
  "singleChoice",
  "multipleChoice",
  "ranking",
  "rating",
  "nps",
  "date",
  "consent",
  "contactInfo",
  "address",
  "fileUpload",
] as const;

const MAX_QUESTIONS = 50;
const MAX_OPTIONS = 25;

const text = { type: "string" } as const;

/**
 * What we ask the AI for: a small outline instead of a finished survey. The survey itself is put together
 * by our own code below, so ids and required settings are always right.
 * Every field is required (empty when not needed) because all three providers support that.
 */
export const SURVEY_DRAFT_JSON_SCHEMA = {
  type: "object",
  properties: {
    name: text,
    description: text,
    welcomeHeadline: text,
    welcomeText: text,
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: QUESTION_TYPES },
          headline: text,
          description: text,
          required: { type: "boolean" },
          options: { type: "array", items: text },
          lowLabel: text,
          highLabel: text,
        },
        required: ["type", "headline", "description", "required", "options", "lowLabel", "highLabel"],
        additionalProperties: false,
      },
    },
    endingHeadline: text,
    endingText: text,
  },
  required: [
    "name",
    "description",
    "welcomeHeadline",
    "welcomeText",
    "questions",
    "endingHeadline",
    "endingText",
  ],
  additionalProperties: false,
};

const ZText = z.string().trim().default("");

const ZSurveyDraft = z.object({
  name: ZText,
  description: ZText,
  welcomeHeadline: ZText,
  welcomeText: ZText,
  questions: z.array(
    z.object({
      type: z.enum(QUESTION_TYPES),
      headline: z.string().trim().min(1),
      description: ZText,
      required: z.boolean().default(false),
      options: z.array(z.string().trim()).default([]),
      lowLabel: ZText,
      highLabel: ZText,
    })
  ),
  endingHeadline: ZText,
  endingText: ZText,
});

type TSurveyDraftQuestion = z.infer<typeof ZSurveyDraft>["questions"][number];

const TEXT_INPUT_TYPES = {
  shortText: "text",
  longText: "text",
  email: "email",
  phone: "phone",
  number: "number",
  url: "url",
} as const;

const buildElement = (question: TSurveyDraftQuestion, t: TFunction): TSurveyElement => {
  const { type, headline, required } = question;
  const subheader = question.description || undefined;
  const lowerLabel = question.lowLabel || undefined;
  const upperLabel = question.highLabel || undefined;
  const options = [...new Set(question.options.filter(Boolean))].slice(0, MAX_OPTIONS);

  const field = (label: string, isRequired: boolean, show = true) => ({
    show,
    required: show && isRequired,
    placeholder: createI18nString(label, []),
  });

  switch (type) {
    case "singleChoice":
    case "multipleChoice":
    case "ranking": {
      // A choice question without choices cannot be answered, ask it as an open question instead
      if (options.length < 2) {
        return buildOpenTextElement({ headline, subheader, required, inputType: "text" });
      }
      const choiceElement = buildMultipleChoiceElement({
        type:
          type === "multipleChoice"
            ? TSurveyElementTypeEnum.MultipleChoiceMulti
            : TSurveyElementTypeEnum.MultipleChoiceSingle,
        headline,
        subheader,
        required,
        choices: options,
      });
      return type === "ranking" ? { ...choiceElement, type: TSurveyElementTypeEnum.Ranking } : choiceElement;
    }
    case "rating":
      return buildRatingElement({
        headline,
        subheader,
        required,
        scale: "number",
        range: 5,
        lowerLabel,
        upperLabel,
      });
    case "nps":
      return buildNPSElement({ headline, subheader, required, lowerLabel, upperLabel });
    case "consent":
      return buildConsentElement({
        headline,
        subheader: question.description,
        required,
        label: options[0] ?? headline,
      });
    case "date":
      return {
        ...buildBaseElement(headline, subheader, required),
        type: TSurveyElementTypeEnum.Date,
        format: "d-M-y",
      };
    case "fileUpload":
      return {
        ...buildBaseElement(headline, subheader, required),
        type: TSurveyElementTypeEnum.FileUpload,
        allowMultipleFiles: false,
      };
    case "contactInfo":
      return {
        ...buildBaseElement(headline, subheader, required),
        type: TSurveyElementTypeEnum.ContactInfo,
        firstName: field(t("environments.surveys.edit.first_name"), required),
        lastName: field(t("environments.surveys.edit.last_name"), required),
        email: field(t("common.email"), required),
        phone: field(t("common.phone"), false),
        company: field(t("environments.surveys.edit.company"), false),
      };
    case "address":
      return {
        ...buildBaseElement(headline, subheader, required),
        type: TSurveyElementTypeEnum.Address,
        addressLine1: field(t("environments.surveys.edit.address_line_1"), required),
        addressLine2: field(t("environments.surveys.edit.address_line_2"), false),
        city: field(t("environments.surveys.edit.city"), required),
        state: field(t("environments.surveys.edit.state"), false),
        zip: field(t("environments.surveys.edit.zip"), false),
        country: field(t("environments.surveys.edit.country"), required),
      };
    default:
      return buildOpenTextElement({
        headline,
        subheader,
        required,
        inputType: TEXT_INPUT_TYPES[type],
        longAnswer: type === "longText",
      });
  }
};

/** The fields every kind of question has */
const buildBaseElement = (headline: string, subheader: string | undefined, required: boolean) => {
  const element = buildOpenTextElement({ headline, subheader, required, inputType: "text" });
  return {
    id: element.id,
    headline: element.headline,
    subheader: element.subheader,
    required: element.required,
  };
};

/** Turns the AI's answer into a survey template, or explains that the answer was unusable. */
export const buildTemplateFromDraft = (answer: string, t: TFunction): TTemplate => {
  const unusable = () =>
    new UnknownError("The AI did not return a usable survey. Please try again or describe it differently.");

  let json: unknown;
  try {
    // Some models wrap JSON in a Markdown code block
    json = JSON.parse(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1));
  } catch {
    throw unusable();
  }

  const draft = ZSurveyDraft.safeParse(json);
  if (!draft.success || draft.data.questions.length === 0) throw unusable();

  const { name, description, welcomeHeadline, welcomeText, endingHeadline, endingText } = draft.data;
  const surveyName = name || draft.data.questions[0].headline;
  const endingCard = getDefaultEndingCard([], t);

  const template = ZTemplate.safeParse({
    name: surveyName,
    description,
    preset: {
      name: surveyName,
      welcomeCard: {
        enabled: Boolean(welcomeHeadline),
        headline: createI18nString(welcomeHeadline || surveyName, []),
        subheader: createI18nString(welcomeText, []),
        buttonLabel: createI18nString(t("common.next"), []),
        timeToFinish: false,
        showResponseCount: false,
      },
      blocks: draft.data.questions
        .slice(0, MAX_QUESTIONS)
        .map((question, index) =>
          buildBlock({ name: `Block ${index + 1}`, elements: [buildElement(question, t)], t })
        ),
      endings: [
        {
          ...endingCard,
          headline: endingHeadline ? createI18nString(endingHeadline, []) : endingCard.headline,
          subheader: endingText ? createI18nString(endingText, []) : endingCard.subheader,
        },
      ],
      hiddenFields: { enabled: true, fieldIds: [] },
    },
  });

  if (!template.success) throw unusable();
  return template.data;
};
