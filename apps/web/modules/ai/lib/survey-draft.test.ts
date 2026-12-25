import { describe, expect, test } from "vitest";
import { ZSurveyElements } from "@formbricks/types/surveys/elements";
import { SURVEY_DRAFT_JSON_SCHEMA, buildTemplateFromDraft } from "./survey-draft";

const t = ((key: string) => key) as any;
const questionTypes = SURVEY_DRAFT_JSON_SCHEMA.properties.questions.items.properties.type.enum;

const question = (changes: Record<string, unknown> = {}) => ({
  type: "shortText",
  headline: "Question",
  description: "",
  required: true,
  options: [],
  lowLabel: "",
  highLabel: "",
  ...changes,
});

const draft = (questions: unknown[]) =>
  JSON.stringify({
    name: "Feedback",
    description: "",
    welcomeHeadline: "Hi",
    welcomeText: "",
    questions,
    endingHeadline: "Thanks",
    endingText: "",
  });

const getElements = (questions: unknown[]) =>
  buildTemplateFromDraft(draft(questions), t).preset.blocks.flatMap((block) => block.elements);

describe("buildTemplateFromDraft", () => {
  test("builds a valid question of every type", () => {
    const elements = getElements(questionTypes.map((type) => question({ type, options: ["A", "B"] })));

    expect(elements).toHaveLength(questionTypes.length);
    expect(ZSurveyElements.safeParse(elements).error?.issues).toBeUndefined();
    expect(new Set(elements.map((element) => element.id)).size).toBe(questionTypes.length);
  });

  test("asks a choice question without choices as an open question", () => {
    expect(getElements([question({ type: "singleChoice", options: ["Only", "Only", ""] })])[0].type).toBe(
      "openText"
    );
  });

  test("accepts an answer inside a code block", () => {
    const answer = `\`\`\`json\n${draft([question()])}\n\`\`\``;
    expect(buildTemplateFromDraft(answer, t).name).toBe("Feedback");
  });

  test("never builds more than 50 questions", () => {
    expect(getElements(Array.from({ length: 60 }, () => question()))).toHaveLength(50);
  });

  test.each([
    ["no JSON", "Sorry, I can't do that."],
    ["no questions", draft([])],
    ["an unknown question type", draft([question({ type: "hologram" })])],
  ])("explains that an answer with %s is unusable", (_, answer) => {
    expect(() => buildTemplateFromDraft(answer, t)).toThrow("did not return a usable survey");
  });
});
