import jwt from "jsonwebtoken";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { checkConnectedAppAccess } from "@/lib/connected-apps/access";
import { createOAuthState, verifyOAuthState } from "./oauth-state";

vi.mock("@/lib/constants", () => ({ NEXTAUTH_SECRET: "test-secret" }));
vi.mock("@/lib/connected-apps/access", () => ({ checkConnectedAppAccess: vi.fn() }));

describe("oauth state", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("returns the environment to the user who started the connection", async () => {
    expect(await verifyOAuthState("slack", createOAuthState("slack", "env1", "user1"), "user1")).toBe("env1");
    expect(checkConnectedAppAccess).toHaveBeenCalledWith("user1", "env1");
  });

  test("refuses another user, another app and a user without permission", async () => {
    const state = createOAuthState("slack", "env1", "user1");
    expect(await verifyOAuthState("slack", state, "user2")).toBeNull();
    expect(await verifyOAuthState("notion", state, "user1")).toBeNull();

    vi.mocked(checkConnectedAppAccess).mockRejectedValue(new Error("Not authorized"));
    expect(await verifyOAuthState("slack", state, "user1")).toBeNull();
  });

  test("refuses a plain environment id, other tokens and forged ones", async () => {
    const payload = { environmentId: "env1", userId: "user1" };
    const forged = jwt.sign(payload, "other", { audience: "integration-slack" });
    for (const state of [null, "", "env1", jwt.sign(payload, "test-secret"), forged]) {
      expect(await verifyOAuthState("slack", state, "user1")).toBeNull();
    }
  });

  test("expires after an hour", async () => {
    vi.useFakeTimers();
    const state = createOAuthState("slack", "env1", "user1");
    vi.advanceTimersByTime(61 * 60 * 1000);
    expect(await verifyOAuthState("slack", state, "user1")).toBeNull();
  });
});
