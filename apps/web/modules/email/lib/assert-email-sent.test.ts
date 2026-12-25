import { describe, expect, test, vi } from "vitest";
import { getIsEmailServerAvailable } from "@/modules/email";
import { assertEmailSent, assertEmailServerAvailable } from "./assert-email-sent";

vi.mock("@/modules/email", () => ({ getIsEmailServerAvailable: vi.fn() }));
vi.mock("@/lingodotdev/server", () => ({ getTranslate: async () => (key: string) => key }));

describe("assert-email-sent", () => {
  test("only complains when the email was not sent", async () => {
    await expect(assertEmailSent(true)).resolves.toBeUndefined();
    await expect(assertEmailSent(false)).rejects.toThrow("common.email_could_not_be_sent");
  });

  test("only complains when the email server is not available", async () => {
    vi.mocked(getIsEmailServerAvailable).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await expect(assertEmailServerAvailable()).resolves.toBeUndefined();
    await expect(assertEmailServerAvailable()).rejects.toThrow("common.email_could_not_be_sent");
  });
});
