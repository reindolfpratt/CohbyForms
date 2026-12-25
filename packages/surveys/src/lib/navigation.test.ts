import { describe, expect, test } from "vitest";
import { type TJsEnvironmentStateSurvey } from "@formbricks/types/js";
import { type TSurveyBlock } from "@formbricks/types/surveys/blocks";
import { getFirstBlock, getInitialVariables, getNextBlock, getResumePosition } from "./navigation";

const element = (id: string, hidden = false) => ({
  id,
  type: "openText",
  headline: { default: id },
  required: false,
  inputType: "text",
  hidden,
});

const equals = (elementId: string, value: string) => ({
  id: `group-${elementId}`,
  connector: "and",
  conditions: [
    {
      id: `condition-${elementId}`,
      leftOperand: { type: "element", value: elementId },
      operator: "equals",
      rightOperand: { type: "static", value },
    },
  ],
});

const block = (id: string, overrides: Record<string, unknown> = {}) =>
  ({ id, name: id, elements: [element(`${id}-q`)], ...overrides }) as unknown as TSurveyBlock;

const survey = (blocks: TSurveyBlock[], overrides: Record<string, unknown> = {}) =>
  ({
    id: "survey",
    blocks,
    endings: [{ id: "ending", type: "endScreen" }],
    variables: [{ id: "score", name: "score", type: "number", value: 0 }],
    welcomeCard: { enabled: false },
    hiddenFields: { enabled: false },
    ...overrides,
  }) as unknown as TJsEnvironmentStateSurvey;

const addToScore = (value: number) => ({
  id: `calculate-${value}`,
  objective: "calculate",
  variableId: "score",
  operator: "add",
  value: { type: "static", value },
});

const hiddenBlock = (id: string, overrides: Record<string, unknown> = {}) =>
  block(id, { elements: [element(`${id}-q`, true)], ...overrides });

describe("getNextBlock", () => {
  test("continues with the following block", () => {
    const s = survey([block("a"), block("b")]);
    expect(getNextBlock(s, s.blocks[0], {}, {}, "default").nextBlockId).toBe("b");
  });

  test("has nothing left after the last block", () => {
    const s = survey([block("a")]);
    expect(getNextBlock(s, s.blocks[0], {}, {}, "default").nextBlockId).toBeUndefined();
  });

  test("jumps when the logic matches and uses the fallback otherwise", () => {
    const s = survey([
      block("a", {
        logic: [
          {
            id: "l",
            conditions: equals("a-q", "yes"),
            actions: [{ id: "j", objective: "jumpToBlock", target: "c" }],
          },
        ],
        logicFallback: "d",
      }),
      block("b"),
      block("c"),
      block("d"),
    ]);
    expect(getNextBlock(s, s.blocks[0], { "a-q": "yes" }, {}, "default").nextBlockId).toBe("c");
    expect(getNextBlock(s, s.blocks[0], { "a-q": "no" }, {}, "default").nextBlockId).toBe("d");
  });

  test("skips blocks without visible elements but still applies their logic", () => {
    const s = survey([
      block("a"),
      hiddenBlock("b", {
        logic: [
          {
            id: "l",
            conditions: equals("a-q", "yes"),
            actions: [addToScore(5), { id: "r", objective: "requireAnswer", target: "c-q" }],
          },
        ],
      }),
      hiddenBlock("c1"),
      block("c"),
    ]);
    expect(getNextBlock(s, s.blocks[0], { "a-q": "yes" }, { score: 1 }, "default")).toEqual({
      nextBlockId: "c",
      variables: { score: 6 },
      requiredElementIds: ["c-q"],
    });
  });

  test("ends instead of looping between hidden blocks", () => {
    const s = survey([
      block("a"),
      hiddenBlock("b", { logicFallback: "c" }),
      hiddenBlock("c", { logicFallback: "b" }),
    ]);
    expect(getNextBlock(s, s.blocks[0], {}, {}, "default").nextBlockId).toBeUndefined();
  });

  test("a trailing hidden block leads to its ending", () => {
    const s = survey([block("a"), hiddenBlock("b", { logicFallback: "ending" })]);
    expect(getNextBlock(s, s.blocks[0], {}, {}, "default").nextBlockId).toBe("ending");
  });
});

describe("getFirstBlock", () => {
  test("starts at the first block with something to show", () => {
    const s = survey([hiddenBlock("a"), block("b")]);
    expect(getFirstBlock(s, {}, {}, "default").nextBlockId).toBe("b");
  });

  test("falls back to the first block when everything is hidden", () => {
    const s = survey([hiddenBlock("a"), hiddenBlock("b")]);
    expect(getFirstBlock(s, {}, {}, "default").nextBlockId).toBe("a");
  });
});

describe("getResumePosition", () => {
  const scored = (id: string, value: number) =>
    block(id, {
      logic: [{ id: `l-${id}`, conditions: equals(`${id}-q`, "yes"), actions: [addToScore(value)] }],
    });
  const data = { "a-q": "yes", "b-q": "yes", "c-q": "draft" };

  test("returns to the first page that was not submitted, with variables and history", () => {
    const s = survey([scored("a", 1), scored("b", 2), block("c"), block("d")]);
    expect(getResumePosition(s, data, { "a-q": 10, "b-q": 10 }, "default")).toEqual({
      blockId: "c",
      history: ["a", "b"],
      variableStack: [
        { questionId: "a-q", variables: { score: 0 } },
        { questionId: "b-q", variables: { score: 1 } },
      ],
      variables: { score: 3 },
      requiredBy: {},
    });
  });

  test("returns to the page the progress was saved on, even if later pages were submitted", () => {
    const s = survey([scored("a", 1), scored("b", 2), block("c")]);
    const position = getResumePosition(s, data, { "a-q": 10, "b-q": 10 }, "default", "b");
    expect(position).toMatchObject({ blockId: "b", history: ["a"], variables: { score: 1 } });
  });

  test("passes pages without recorded time on the way to the saved page", () => {
    const s = survey([block("a"), block("b"), block("c")]);
    expect(getResumePosition(s, {}, {}, "default", "c")).toMatchObject({ blockId: "c", history: ["a", "b"] });
  });

  test("ignores a saved page that no longer exists", () => {
    const s = survey([block("a"), block("b")]);
    expect(getResumePosition(s, {}, { "a-q": 1 }, "default", "deleted").blockId).toBe("b");
  });

  test("shows the welcome card only when nothing was saved", () => {
    const s = survey([block("a"), block("b")], { welcomeCard: { enabled: true } });
    expect(getResumePosition(s, {}, {}, "default").blockId).toBe("start");
    expect(getResumePosition(s, { "a-q": "draft" }, {}, "default", "a")).toMatchObject({
      blockId: "a",
      history: ["start"],
    });
    expect(getResumePosition(s, {}, { "a-q": 1 }, "default")).toMatchObject({
      blockId: "b",
      history: ["start", "a"],
    });
  });

  test("restores elements that logic made required", () => {
    const s = survey([
      block("a", {
        logic: [
          {
            id: "l",
            conditions: equals("a-q", "yes"),
            actions: [{ id: "r", objective: "requireAnswer", target: "b-q" }],
          },
        ],
      }),
      block("b"),
    ]);
    expect(getResumePosition(s, data, { "a-q": 1 }, "default").requiredBy).toEqual({ "a-q": ["b-q"] });
  });

  test("stays on the last page rather than on an ending", () => {
    const s = survey([block("a")]);
    expect(getResumePosition(s, {}, { "a-q": 1 }, "default").blockId).toBe("a");
  });

  test("survives pages that jump back to each other", () => {
    const s = survey([block("a"), block("b", { logicFallback: "a" })]);
    expect(getResumePosition(s, {}, { "a-q": 1, "b-q": 1 }, "default").history).toEqual(["a", "b"]);
  });
});

test("getInitialVariables reads the configured values", () => {
  expect(getInitialVariables(survey([]))).toEqual({ score: 0 });
});
