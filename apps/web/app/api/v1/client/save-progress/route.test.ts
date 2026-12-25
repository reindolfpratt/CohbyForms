import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { prisma } from "@formbricks/database";
import { TooManyRequestsError } from "@formbricks/types/errors";
import { createResumeToken } from "@/lib/jwt";
import { getSurvey } from "@/lib/survey/service";
import { applyIPRateLimit } from "@/modules/core/rate-limit/helpers";
import { sendResumeSurveyEmail } from "@/modules/email";
import { POST } from "./route";

vi.mock("@formbricks/database", () => ({ prisma: { response: { findFirst: vi.fn() } } }));
vi.mock("@/lib/getPublicUrl", () => ({ getPublicDomain: () => "https://forms.example.com" }));
vi.mock("@/lib/jwt", () => ({ createResumeToken: vi.fn() }));
vi.mock("@/lib/survey/service", () => ({ getSurvey: vi.fn() }));
vi.mock("@/lib/utils/locale", () => ({ findMatchingLocale: async () => "en-US" }));
vi.mock("@/modules/core/rate-limit/helpers", () => ({ applyIPRateLimit: vi.fn(), applyRateLimit: vi.fn() }));
vi.mock("@/modules/ee/whitelabel/email-customization/lib/organization", () => ({
  getOrganizationLogoUrl: async () => null,
}));
vi.mock("@/modules/email", () => ({ sendResumeSurveyEmail: vi.fn() }));
vi.mock("@/modules/survey/link/lib/environment", () => ({
  getEnvironmentContextForLinkSurvey: async () => ({ organizationId: "org" }),
}));

const SURVEY_ID = "cm0000000000000000000surv";
const RESPONSE_ID = "cm0000000000000000000resp";
const LINK = `https://forms.example.com/s/${SURVEY_ID}?resume=token&lang=de`;

const survey = {
  type: "link",
  status: "inProgress",
  name: "S",
  environmentId: "env",
  blocks: [{ id: "block_1" }],
};

const save = (changes: Record<string, unknown> = {}) =>
  POST(
    new NextRequest("https://forms.example.com/api/v1/client/save-progress", {
      method: "POST",
      body: JSON.stringify({
        surveyId: SURVEY_ID,
        responseId: RESPONSE_ID,
        blockId: "block_1",
        email: "respondent@example.com",
        ...changes,
      }),
    })
  );

describe("POST save-progress", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getSurvey).mockResolvedValue(survey as any);
    vi.mocked(prisma.response.findFirst).mockResolvedValue({ finished: false, language: "de" } as any);
    vi.mocked(createResumeToken).mockReturnValue("token");
    vi.mocked(sendResumeSurveyEmail).mockResolvedValue(true);
  });

  test("emails the link and doesn't return it", async () => {
    const response = await save();

    expect(await response.json()).toEqual({ success: true, emailSent: true });
    expect(createResumeToken).toHaveBeenCalledWith({ responseId: RESPONSE_ID, blockId: "block_1" });
    expect(sendResumeSurveyEmail).toHaveBeenCalledWith(expect.objectContaining({ resumeLink: LINK }));
  });

  test("returns the link when the email could not be sent", async () => {
    vi.mocked(sendResumeSurveyEmail).mockResolvedValue(false);
    expect(await (await save()).json()).toEqual({ success: true, emailSent: false, resumeLink: LINK });
  });

  test("only looks for the response inside this survey", async () => {
    vi.mocked(prisma.response.findFirst).mockResolvedValue(null);

    expect((await save()).status).toBe(404);
    expect(prisma.response.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: RESPONSE_ID, surveyId: SURVEY_ID } })
    );
  });

  test("ignores a page that isn't part of the survey", async () => {
    await save({ blockId: "other" });
    expect(createResumeToken).toHaveBeenCalledWith({ responseId: RESPONSE_ID, blockId: undefined });
  });

  test("refuses closed surveys, finished responses, a switched-off feature and bad input", async () => {
    vi.mocked(getSurvey).mockResolvedValueOnce({ ...survey, status: "completed" } as any);
    expect((await save()).status).toBe(404);

    vi.mocked(getSurvey).mockResolvedValueOnce({
      ...survey,
      metadata: { isSaveProgressHidden: true },
    } as any);
    expect((await save()).status).toBe(403);

    vi.mocked(prisma.response.findFirst).mockResolvedValueOnce({ finished: true } as any);
    expect((await save()).status).toBe(400);

    expect((await save({ email: "nope" })).status).toBe(400);
    expect(sendResumeSurveyEmail).not.toHaveBeenCalled();
  });

  test("answers 429 when it is used too often", async () => {
    vi.mocked(applyIPRateLimit).mockRejectedValue(new TooManyRequestsError("Too many"));
    expect((await save()).status).toBe(429);
  });
});
