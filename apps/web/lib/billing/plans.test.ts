import { beforeEach, describe, expect, test, vi } from "vitest";
import { OperationNotAllowedError, ResourceNotFoundError } from "@formbricks/types/errors";
import { getOrganization, getOrganizationByEnvironmentId } from "@/lib/organization/service";
import { getOrganizationProjectsLimit } from "@/modules/ee/license-check/lib/utils";
import { assertPaidPlan, getIsEnvironmentOnPaidPlan, getPlanLimits, getWorkspaceLimit } from "./plans";

const mocks = vi.hoisted(() => ({ isCloud: true }));

vi.mock("@/lib/constants", () => ({
  get IS_FORMBRICKS_CLOUD() {
    return mocks.isCloud;
  },
  PROJECT_FEATURE_KEYS: { FREE: "free", STARTUP: "startup", ENTERPRISE: "enterprise" },
  BILLING_LIMITS: {
    FREE: { PROJECTS: 1, RESPONSES: 700, MIU: 200 },
    STARTUP: { PROJECTS: 3, RESPONSES: 5000, MIU: 7500 },
    ENTERPRISE: { PROJECTS: null, RESPONSES: null, MIU: null },
  },
}));
vi.mock("@/lib/organization/service", () => ({
  getOrganization: vi.fn(),
  getOrganizationByEnvironmentId: vi.fn(),
}));
vi.mock("@/modules/ee/license-check/lib/utils", () => ({ getOrganizationProjectsLimit: vi.fn() }));

const onPlan = (plan: string) => ({ billing: { plan } }) as any;

describe("plans", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.isCloud = true;
  });

  test("turns a plan into its limits", () => {
    expect(getPlanLimits("free")).toEqual({ projects: 1, monthly: { responses: 700, miu: 200 } });
    expect(getPlanLimits("enterprise")).toEqual({ projects: null, monthly: { responses: null, miu: null } });
  });

  test("refuses locked features on the free plan only", async () => {
    vi.mocked(getOrganization).mockResolvedValueOnce(onPlan("free"));
    await expect(assertPaidPlan("org", "Locked")).rejects.toThrow(new OperationNotAllowedError("Locked"));

    vi.mocked(getOrganization).mockResolvedValueOnce(onPlan("startup"));
    await expect(assertPaidPlan("org", "Locked")).resolves.toBeUndefined();

    vi.mocked(getOrganization).mockResolvedValueOnce(null);
    await expect(assertPaidPlan("org", "Locked")).rejects.toThrow(ResourceNotFoundError);
  });

  test("applies the same rule to an environment", async () => {
    vi.mocked(getOrganizationByEnvironmentId)
      .mockResolvedValueOnce(onPlan("free"))
      .mockResolvedValueOnce(onPlan("enterprise"))
      .mockResolvedValueOnce(null);

    expect(await getIsEnvironmentOnPaidPlan("env")).toBe(false);
    expect(await getIsEnvironmentOnPaidPlan("env")).toBe(true);
    expect(await getIsEnvironmentOnPaidPlan("env")).toBe(false);
  });

  test("takes the number of workspaces from the plan on the hosted service, else from the license", async () => {
    vi.mocked(getOrganizationProjectsLimit).mockResolvedValue(3);

    expect(await getWorkspaceLimit(getPlanLimits("free"))).toBe(1);
    expect(await getWorkspaceLimit(getPlanLimits("enterprise"))).toBe(Infinity);

    mocks.isCloud = false;
    expect(await getWorkspaceLimit(getPlanLimits("free"))).toBe(3);
  });
});
