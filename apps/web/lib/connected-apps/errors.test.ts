import { describe, expect, test } from "vitest";
import { getReadableError } from "./errors";

describe("getReadableError", () => {
  test("reads the messages of a Salesforce error", () => {
    const error = new Error(
      '[{"message":"Required fields are missing: [Company]","errorCode":"REQUIRED_FIELD_MISSING","fields":["Company"]}] [x-request-id: 1]'
    );
    expect(getReadableError(error)).toBe("Required fields are missing: [Company]");
  });

  test("unescapes quotes", () => {
    expect(getReadableError(new Error('{"message":"Bad \\"Stage\\" value"}'))).toBe('Bad "Stage" value');
  });

  test("keeps plain messages, but not endlessly long ones", () => {
    expect(getReadableError(new Error("Timeout"))).toBe("Timeout");
    expect(getReadableError("x".repeat(1000))).toHaveLength(500);
  });
});
