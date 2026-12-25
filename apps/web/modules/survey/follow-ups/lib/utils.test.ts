import { describe, expect, test } from "vitest";
import { getSurveyFollowUpsPermission } from "./utils";

describe("getSurveyFollowUpsPermission", () => {
  test("is locked on the free plan", async () => {
    expect(await getSurveyFollowUpsPermission("free")).toBe(false);
  });

  test.each(["startup", "enterprise"] as const)("is included in the %s plan", async (plan) => {
    expect(await getSurveyFollowUpsPermission(plan)).toBe(true);
  });
});
