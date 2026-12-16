import { TFunction } from "i18next";
import { describe, expect, test } from "vitest";
import { TResponse } from "@formbricks/types/responses";
import { TSurvey } from "@formbricks/types/surveys/types";
import { getSourceValue, getSources } from "./sources";

const t = ((key: string) => key.split(".").at(-1)) as unknown as TFunction;
const shown = { show: true, required: false, placeholder: { default: "" } };
const hidden = { ...shown, show: false };

const survey = {
  id: "s1",
  name: "Enquiry",
  blocks: [
    {
      id: "b1",
      elements: [
        { id: "q1", type: "openText", headline: { default: "<p>Your message</p>" } },
        {
          id: "about",
          type: "contactInfo",
          headline: { default: "About you" },
          firstName: shown,
          lastName: shown,
          email: shown,
          phone: hidden,
          company: shown,
        },
        {
          id: "pic",
          type: "pictureSelection",
          headline: { default: "Pick" },
          choices: [
            { id: "p1", imageUrl: "https://x/1.png" },
            { id: "p2", imageUrl: "https://x/2.png" },
          ],
        },
      ],
    },
  ],
  variables: [{ id: "v1", name: "score", type: "number", value: 0 }],
  hiddenFields: { enabled: true, fieldIds: ["utm"] },
} as unknown as TSurvey;

const response = {
  id: "r1",
  createdAt: new Date("2026-12-16T10:00:00Z"),
  language: "en",
  data: { q1: "Hi", about: ["Ama", "Mensah", "ama@example.com", "", "Acme"], pic: ["p2"], utm: "ads" },
  variables: { v1: 7 },
  meta: { url: "https://site.test/form" },
} as unknown as TResponse;

describe("getSources", () => {
  test("lists questions, the visible parts of contact questions, variables, hidden fields and metadata", () => {
    const sources = getSources(survey, t);
    expect(sources.filter(({ group }) => group !== "metadata")).toEqual([
      { id: "element:q1", label: "Your message", group: "questions" },
      { id: "element:about", label: "About you", group: "questions" },
      { id: "element:about:firstName", label: "About you: part_first_name", group: "questions" },
      { id: "element:about:lastName", label: "About you: part_last_name", group: "questions" },
      { id: "element:about:email", label: "About you: email", group: "questions" },
      { id: "element:about:company", label: "About you: part_company", group: "questions" },
      { id: "element:pic", label: "Pick", group: "questions" },
      { id: "variable:v1", label: "score", group: "variables" },
      { id: "hidden:utm", label: "utm", group: "hiddenFields" },
    ]);
    expect(sources.filter(({ group }) => group === "metadata")).toHaveLength(7);
  });
});

describe("getSourceValue", () => {
  test.each([
    ["element:q1", "Hi"],
    ["element:about:firstName", "Ama"],
    // hidden inputs still take up a place in the answer
    ["element:about:company", "Acme"],
    ["element:pic", ["https://x/2.png"]],
    ["element:deleted", undefined],
    ["variable:v1", 7],
    ["hidden:utm", "ads"],
    ["meta:createdAt", "2026-12-16T10:00:00.000Z"],
    ["meta:surveyName", "Enquiry"],
    ["meta:url", "https://site.test/form"],
    ["meta:country", undefined],
  ])("%s", (sourceId, expected) => {
    expect(getSourceValue({ sourceId }, survey, response)).toEqual(expected);
  });

  test("fixed value", () => {
    expect(getSourceValue({ sourceId: "fixed", fixedValue: "Website" }, survey, response)).toBe("Website");
  });
});
