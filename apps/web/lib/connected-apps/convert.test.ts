import { describe, expect, test } from "vitest";
import { TConnectedAppField } from "@formbricks/types/integration/connected-app";
import { convertValue } from "./convert";

const field = (type: TConnectedAppField["type"], extra: Partial<TConnectedAppField> = {}) => ({
  id: "f",
  label: "Field",
  type,
  required: false,
  ...extra,
});
const options = [
  { value: "new_biz", label: "New Business" },
  { value: "renewal", label: "Renewal" },
];

describe("convertValue", () => {
  test.each([undefined, "", "  ", [], ["", ""]])("treats %j as no answer, without a warning", (raw) => {
    expect(convertValue(raw, field("number"))).toEqual({ value: null });
  });

  test("text joins several answers and respects the maximum length", () => {
    expect(convertValue(["a", "b"], field("text"))).toEqual({ value: "a; b" });
    expect(convertValue("abcdef", field("text", { maxLength: 3 }))).toEqual({ value: "abc" });
  });

  test("any keeps numbers as numbers", () => {
    expect(convertValue(9, field("any"))).toEqual({ value: 9 });
    expect(convertValue("=1+1", field("any"))).toEqual({ value: "=1+1" });
  });

  test.each([
    ["42", 42],
    ["£1,250.50", 1250.5],
    ["-3", -3],
    ["0", 0],
  ])("reads the number %s", (raw, expected) => {
    expect(convertValue(raw, field("number"))).toEqual({ value: expected });
  });

  test.each(["12,5", "1.234,56", "about 5", "5-10"])("doesn't guess what %s means as a number", (raw) => {
    expect(convertValue(raw, field("number"))).toMatchObject({ value: null, warning: expect.any(String) });
  });

  test("integer rounds", () => {
    expect(convertValue("2.6", field("integer"))).toEqual({ value: 3 });
  });

  test.each([
    ["accepted", true],
    ["Yes", true],
    ["dismissed", false],
    ["no", false],
  ])("reads the boolean %s", (raw, expected) => {
    expect(convertValue(raw, field("boolean"))).toEqual({ value: expected });
  });

  test("leaves out unclear booleans", () => {
    expect(convertValue("maybe", field("boolean"))).toMatchObject({ value: null });
  });

  test.each([
    ["2026-03-05", "2026-03-05"],
    ["2026-03-05T23:30:00.000Z", "2026-03-05"],
    ["5 March 2026", "2026-03-05"],
  ])("reads the date %s", (raw, expected) => {
    expect(convertValue(raw, field("date"))).toEqual({ value: expected });
  });

  test.each(["03/04/2026", "hello 5", "next March", "2026-13-45"])("doesn't guess the date %s", (raw) => {
    expect(convertValue(raw, field("date"))).toMatchObject({ value: null, warning: expect.any(String) });
  });

  test("datetime keeps the time", () => {
    expect(convertValue("2026-03-05T10:00:00.000Z", field("datetime"))).toEqual({
      value: "2026-03-05T10:00:00.000Z",
    });
  });

  test("email leaves out invalid addresses, which would make a CRM reject the whole record", () => {
    expect(convertValue("a@b.co", field("email"))).toEqual({ value: "a@b.co" });
    expect(convertValue("nope", field("email"))).toMatchObject({ value: null });
  });

  test("picklist finds the option by label or value, ignoring case", () => {
    expect(convertValue("new business", field("picklist", { options }))).toEqual({ value: "new_biz" });
    expect(convertValue("RENEWAL", field("picklist", { options }))).toEqual({ value: "renewal" });
  });

  test("picklist only passes on unknown values if the app allows them", () => {
    expect(convertValue("Else", field("picklist", { options }))).toEqual({ value: "Else" });
    expect(convertValue("Else", field("picklist", { options, restrictedOptions: true }))).toMatchObject({
      value: null,
      warning: expect.stringContaining("Else"),
    });
  });

  test("multiPicklist converts each answer and drops an empty 'other'", () => {
    expect(
      convertValue(
        ["Renewal", "", "New Business"],
        field("multiPicklist", { options, restrictedOptions: true })
      )
    ).toEqual({ value: ["renewal", "new_biz"] });
    expect(
      convertValue(["Renewal", "Else"], field("multiPicklist", { options, restrictedOptions: true }))
    ).toMatchObject({ value: null });
  });
});
