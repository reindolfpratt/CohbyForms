import jwt from "jsonwebtoken";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createGoogleSheetsState, verifyGoogleSheetsState } from "./state";

vi.mock("@/lib/constants", () => ({ NEXTAUTH_SECRET: "test-secret" }));

describe("google sheets state", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("returns the environment to the user who started the connection", () => {
    expect(verifyGoogleSheetsState(createGoogleSheetsState("env1", "user1"), "user1")).toBe("env1");
  });

  test("refuses another user", () => {
    expect(verifyGoogleSheetsState(createGoogleSheetsState("env1", "user1"), "user2")).toBeNull();
  });

  test("refuses a plain environment id, other tokens and forged ones", () => {
    const payload = { environmentId: "env1", userId: "user1" };
    const audience = "google-sheets-connection";
    expect(verifyGoogleSheetsState("env1", "user1")).toBeNull();
    expect(verifyGoogleSheetsState("", "user1")).toBeNull();
    expect(verifyGoogleSheetsState(jwt.sign(payload, "test-secret"), "user1")).toBeNull();
    expect(verifyGoogleSheetsState(jwt.sign(payload, "other", { audience }), "user1")).toBeNull();
  });

  test("expires after an hour", () => {
    vi.useFakeTimers();
    const state = createGoogleSheetsState("env1", "user1");
    vi.advanceTimersByTime(61 * 60 * 1000);
    expect(verifyGoogleSheetsState(state, "user1")).toBeNull();
  });
});
