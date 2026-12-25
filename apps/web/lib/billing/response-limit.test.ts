import { beforeEach, describe, expect, test, vi } from "vitest";
import { getMonthlyOrganizationResponseCount } from "@/lib/organization/service";
import { getIsMonthlyResponseLimitReached } from "./response-limit";

const mocks = vi.hoisted(() => ({ isCloud: true }));

vi.mock("@/lib/constants", () => ({
  get IS_FORMBRICKS_CLOUD() {
    return mocks.isCloud;
  },
}));
vi.mock("@/lib/cache", () => ({ cache: { withCache: (fn: () => unknown) => fn() } }));
vi.mock("@/lib/organization/service", () => ({ getMonthlyOrganizationResponseCount: vi.fn() }));

const limits = (responses: number | null) => ({ projects: null, monthly: { responses, miu: null } });

describe("getIsMonthlyResponseLimitReached", () => {
  beforeEach(() => {
    mocks.isCloud = true;
    vi.mocked(getMonthlyOrganizationResponseCount).mockReset().mockResolvedValue(700);
  });

  test("compares the count with the limit", async () => {
    expect(await getIsMonthlyResponseLimitReached("org", limits(701))).toBe(false);
    expect(await getIsMonthlyResponseLimitReached("org", limits(700))).toBe(true);
  });

  test("doesn't count for unlimited plans or outside the hosted service", async () => {
    expect(await getIsMonthlyResponseLimitReached("org", limits(null))).toBe(false);
    mocks.isCloud = false;
    expect(await getIsMonthlyResponseLimitReached("org", limits(1))).toBe(false);
    expect(getMonthlyOrganizationResponseCount).not.toHaveBeenCalled();
  });
});
