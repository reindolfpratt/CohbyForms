import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { logger } from "@formbricks/logger";
import { askProvider } from "./providers";

vi.mock("@formbricks/logger", () => ({ logger: { error: vi.fn() } }));

const request = { apiKey: "secret-key", system: "System", prompt: "Prompt", schema: { type: "object" } };
const fetchMock = vi.fn();

const answers = {
  anthropic: {
    good: { stop_reason: "end_turn", content: [{ type: "thinking" }, { type: "text", text: "{}" }] },
    unfinished: { stop_reason: "max_tokens", content: [{ type: "text", text: "{" }] },
  },
  openai: {
    good: {
      status: "completed",
      output: [{ type: "reasoning" }, { type: "message", content: [{ type: "output_text", text: "{}" }] }],
    },
    unfinished: { status: "incomplete", output: [] },
  },
  google: {
    good: {
      candidates: [
        { finishReason: "STOP", content: { parts: [{ text: "hm", thought: true }, { text: "{}" }] } },
      ],
    },
    unfinished: { candidates: [{ finishReason: "SAFETY" }] },
  },
};

describe("askProvider", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe.each(["anthropic", "openai", "google"] as const)("%s", (provider) => {
    test("returns the answer and sends the key in a header only", async () => {
      fetchMock.mockResolvedValue(Response.json(answers[provider].good));

      expect(await askProvider(provider, request)).toBe("{}");

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).not.toContain("secret-key");
      expect(init.body).not.toContain("secret-key");
      expect(JSON.stringify(init.headers)).toContain("secret-key");
    });

    test("refuses unfinished answers", async () => {
      fetchMock.mockResolvedValue(Response.json(answers[provider].unfinished));
      await expect(askProvider(provider, request)).rejects.toThrow("could not answer this request");
    });

    test.each([
      [401, "did not accept the API key"],
      [429, "out of credit or over its limit"],
      [500, "error 500"],
    ])("explains status %i without repeating the provider's text", async (status, message) => {
      fetchMock.mockResolvedValue(new Response("Incorrect key: secret-key", { status }));

      const error = await askProvider(provider, request).catch((e: Error) => e);

      expect((error as Error).message).toContain(message);
      expect((error as Error).message).not.toContain("secret-key");
      expect(JSON.stringify(vi.mocked(logger.error).mock.calls)).not.toContain("secret-key");
    });

    test("explains that it took too long", async () => {
      fetchMock.mockRejectedValue(new DOMException("Timeout", "TimeoutError"));
      await expect(askProvider(provider, request)).rejects.toThrow("did not answer in time");
    });
  });
});
