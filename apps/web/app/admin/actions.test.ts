import { beforeEach, describe, expect, test, vi } from "vitest";
import { prisma } from "@formbricks/database";
import { AuthorizationError } from "@formbricks/types/errors";
import { getOrganization, updateOrganization } from "@/lib/organization/service";
import { deleteUser, getUser } from "@/lib/user/service";
import { assertSuperAdmin } from "@/lib/user/super-admin";
import { updateOrganizationTierAction } from "./actions";
import { toggleIntegrationAction } from "./integrations/actions";
import { deleteAdminUserAction } from "./users/actions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@formbricks/database", () => ({ prisma: { globalIntegrationSettings: { upsert: vi.fn() } } }));
vi.mock("@/lib/user/super-admin", () => ({ assertSuperAdmin: vi.fn() }));
vi.mock("@/lib/user/service", () => ({ getUser: vi.fn(), deleteUser: vi.fn() }));
vi.mock("@/lib/organization/service", () => ({
  getOrganization: vi.fn(),
  getOrganizationByEnvironmentId: vi.fn(),
  updateOrganization: vi.fn(),
}));

const ADMIN_ID = "cm0000000000000000000admi";
const OTHER_ID = "cm0000000000000000000othe";

describe("admin actions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(assertSuperAdmin).mockResolvedValue({ id: ADMIN_ID } as any);
  });

  test("do nothing for people who are not super admins", async () => {
    vi.mocked(assertSuperAdmin).mockRejectedValue(new AuthorizationError("Not authorized"));

    await expect(updateOrganizationTierAction(OTHER_ID, "enterprise")).rejects.toThrow(AuthorizationError);
    await expect(toggleIntegrationAction("slack", true)).rejects.toThrow(AuthorizationError);
    await expect(deleteAdminUserAction(OTHER_ID)).rejects.toThrow(AuthorizationError);

    expect(updateOrganization).not.toHaveBeenCalled();
    expect(prisma.globalIntegrationSettings.upsert).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  test("changing a plan also changes its limits and keeps the Stripe customer", async () => {
    vi.mocked(getOrganization).mockResolvedValue({
      id: OTHER_ID,
      billing: { plan: "free", stripeCustomerId: "cus_1", period: "monthly" },
    } as any);

    await updateOrganizationTierAction(OTHER_ID, "startup");

    expect(updateOrganization).toHaveBeenCalledWith(OTHER_ID, {
      billing: {
        plan: "startup",
        stripeCustomerId: "cus_1",
        period: "monthly",
        limits: { projects: 3, monthly: { responses: 5000, miu: 7500 } },
      },
    });
  });

  test("refuse plans and integrations that don't exist", async () => {
    await expect(updateOrganizationTierAction(OTHER_ID, "custom" as any)).rejects.toThrow();
    await expect(toggleIntegrationAction("unknown" as any, true)).rejects.toThrow();
    expect(updateOrganization).not.toHaveBeenCalled();
    expect(prisma.globalIntegrationSettings.upsert).not.toHaveBeenCalled();
  });

  test("delete a user, but never an admin's own account or another super admin", async () => {
    vi.mocked(getUser).mockResolvedValueOnce({ id: OTHER_ID, role: "super_admin" } as any);
    expect(await deleteAdminUserAction(OTHER_ID)).toMatchObject({ success: false });
    expect(await deleteAdminUserAction(ADMIN_ID)).toMatchObject({ success: false });
    expect(deleteUser).not.toHaveBeenCalled();

    vi.mocked(getUser).mockResolvedValueOnce({ id: OTHER_ID, role: "user" } as any);
    expect(await deleteAdminUserAction(OTHER_ID)).toEqual({ success: true });
    expect(deleteUser).toHaveBeenCalledWith(OTHER_ID);
  });
});
