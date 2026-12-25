import { beforeEach, describe, expect, test, vi } from "vitest";
import { getIsFreshInstance } from "@/lib/instance/service";
import { verifyInviteToken } from "@/lib/jwt";
import { getCanCreateOrganizations } from "@/lib/organization/access";
import { getIsValidInviteToken } from "@/modules/auth/signup/lib/invite";
import { assertSignupAllowed } from "./access";

const mocks = vi.hoisted(() => ({ isSignupEnabled: true }));

vi.mock("@/lib/constants", () => ({
  get SIGNUP_ENABLED() {
    return mocks.isSignupEnabled;
  },
}));
vi.mock("@/lib/instance/service", () => ({ getIsFreshInstance: vi.fn() }));
vi.mock("@/lib/jwt", () => ({ verifyInviteToken: vi.fn() }));
vi.mock("@/lib/organization/access", () => ({ getCanCreateOrganizations: vi.fn() }));
vi.mock("@/modules/auth/signup/lib/invite", () => ({ getIsValidInviteToken: vi.fn() }));

describe("assertSignupAllowed", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.isSignupEnabled = true;
    vi.mocked(getCanCreateOrganizations).mockResolvedValue(true);
    vi.mocked(getIsFreshInstance).mockResolvedValue(false);
    vi.mocked(verifyInviteToken).mockReturnValue({ inviteId: "invite_1", email: "a@example.com" });
  });

  test("lets anyone sign up on the hosted service", async () => {
    await expect(assertSignupAllowed(undefined)).resolves.toBeUndefined();
  });

  test("needs an invite when sign-up is closed", async () => {
    mocks.isSignupEnabled = false;
    await expect(assertSignupAllowed(undefined)).rejects.toThrow("only possible with an invite");

    vi.mocked(getIsValidInviteToken).mockResolvedValue(true);
    await expect(assertSignupAllowed("token")).resolves.toBeUndefined();
  });

  test("lets the first account of a new installation through", async () => {
    vi.mocked(getCanCreateOrganizations).mockResolvedValue(false);
    vi.mocked(getIsFreshInstance).mockResolvedValue(true);
    await expect(assertSignupAllowed(undefined)).resolves.toBeUndefined();
  });

  test("refuses expired and forged invites, also while sign-up is open", async () => {
    vi.mocked(getIsValidInviteToken).mockResolvedValue(false);
    await expect(assertSignupAllowed("expired")).rejects.toThrow("invalid or has expired");

    vi.mocked(verifyInviteToken).mockImplementation(() => {
      throw new Error("jwt malformed");
    });
    await expect(assertSignupAllowed("forged")).rejects.toThrow("invalid or has expired");
  });
});
