import { describe, expect, test } from "vitest";
import { TSource } from "@/lib/connected-apps/sources";
import { createRow, findRowsProblem, getNewFieldId, getSavedRows, suggestRows } from "./mapping-rows";

const field = (id: string, label: string, required = false) => ({
  id,
  label,
  type: "text" as const,
  required,
});
const sources: TSource[] = [
  { id: "element:about", label: "About you", group: "questions" },
  { id: "element:about:lastName", label: "About you: Last name", group: "questions" },
  { id: "element:q1", label: "E-mail", group: "questions" },
  { id: "meta:url", label: "Page URL", group: "metadata" },
];
const pairs = (rows: { sourceId: string; fieldId: string }[]) =>
  rows.map((row) => [row.sourceId, row.fieldId]);

describe("suggestRows", () => {
  test("puts required fields first and matches by name", () => {
    const fields = [
      field("Email", "Email"),
      field("Phone", "Phone"),
      field("Company", "Company", true),
      field("LastName", "Last Name", true),
    ];
    expect(pairs(suggestRows(sources, fields, false))).toEqual([
      ["", "Company"],
      ["element:about:lastName", "LastName"],
      ["element:q1", "Email"],
    ]);
  });

  test("suggests one column per question for an empty spreadsheet", () => {
    expect(pairs(suggestRows(sources, [], true))).toEqual([
      ["element:about:lastName", "new:About you: Last name"],
      ["element:q1", "new:E-mail"],
    ]);
  });

  test("starts with a blank row if nothing matches", () => {
    expect(pairs(suggestRows(sources, [field("x", "X")], false))).toEqual([["", ""]]);
  });
});

test("getSavedRows blanks fields that are gone", () => {
  const mapping = {
    fields: [
      { sourceId: "a", sourceLabel: "A", field: field("Email", "Email") },
      { sourceId: "fixed", sourceLabel: "Fixed", fixedValue: "Web", field: field("Old", "Old") },
    ],
  } as never;
  expect(getSavedRows(mapping, [field("Email", "Email")])).toEqual([
    expect.objectContaining({ sourceId: "a", fieldId: "Email", fixedValue: "" }),
    expect.objectContaining({ sourceId: "fixed", fieldId: "", fixedValue: "Web" }),
  ]);
});

describe("findRowsProblem", () => {
  const fields = [field("LastName", "Last Name", true), field("Email", "Email")];
  const valid = createRow({ sourceId: "a", fieldId: "LastName" });

  test.each([
    [null, [valid]],
    [null, [valid, createRow()]],
    [null, [valid, createRow({ sourceId: "fixed", fixedValue: "x", fieldId: "Email" })]],
    ["incomplete", []],
    ["incomplete", [valid, createRow({ sourceId: "b" })]],
    ["incomplete", [valid, createRow({ sourceId: "fixed", fixedValue: " ", fieldId: "Email" })]],
    ["duplicateField", [valid, valid]],
    ["missingRequiredField", [createRow({ sourceId: "b", fieldId: "Email" })]],
  ])("%s", (problem, rows) => {
    expect(findRowsProblem(rows, fields)).toBe(problem);
  });

  test("a new column can't be created twice", () => {
    const rows = ["a", "b"].map((sourceId) => createRow({ sourceId, fieldId: getNewFieldId("Name") }));
    expect(findRowsProblem(rows, [])).toBe("duplicateField");
  });
});
