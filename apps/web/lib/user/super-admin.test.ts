import { getServerSession } from "next-auth";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AuthorizationError } from "@formbricks/types/errors";
import { getUser } from "@/lib/user/service";
import { assertSuperAdmin } from "./super-admin";

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: (fn: unknown) => fn,
}));
vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/modules/auth/lib/authOptions", () => ({ authOptions: {} }));
vi.mock("@/lib/user/service", () => ({ getUser: vi.fn() }));

describe("assertSuperAdmin", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: "user_1" } });
  });

  test("returns an active super admin", async () => {
    const admin = { id: "user_1", isActive: true, role: "super_admin" } as any;
    vi.mocked(getUser).mockResolvedValue(admin);
    expect(await assertSuperAdmin()).toBe(admin);
  });

  test.each([
    ["a normal user", { isActive: true, role: "user" }],
    ["an admin", { isActive: true, role: "admin" }],
    ["a deactivated super admin", { isActive: false, role: "super_admin" }],
    ["a deleted user", null],
  ])("refuses %s", async (_, user) => {
    vi.mocked(getUser).mockResolvedValue(user as any);
    await expect(assertSuperAdmin()).rejects.toThrow(AuthorizationError);
  });

  test("refuses visitors and doesn't trust a role in the session", async () => {
    vi.mocked(getServerSession).mockResolvedValue(null);
    await expect(assertSuperAdmin()).rejects.toThrow(AuthorizationError);

    vi.mocked(getServerSession).mockResolvedValue({ user: { role: "super_admin" } });
    await expect(assertSuperAdmin()).rejects.toThrow(AuthorizationError);
    expect(getUser).not.toHaveBeenCalled();
  });
});
