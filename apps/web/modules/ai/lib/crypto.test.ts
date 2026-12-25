import { describe, expect, test, vi } from "vitest";
import { applyAIKeyChanges, decryptAIConfig, parseAIConfig } from "./crypto";

vi.mock("@/lib/constants", () => ({ ENCRYPTION_KEY: "0123456789abcdef0123456789abcdef" }));

describe("AI keys", () => {
  test("are stored encrypted and can be read again", () => {
    const config = applyAIKeyChanges({}, { openai: "sk-secret" });

    expect(JSON.stringify(config)).not.toContain("sk-secret");
    expect(decryptAIConfig(config)).toEqual({ providers: [{ id: "openai", apiKey: "sk-secret" }] });
  });

  test("stay as they are unless they are changed or removed", () => {
    const saved = applyAIKeyChanges({}, { openai: "sk-1", anthropic: "sk-2" });

    expect(applyAIKeyChanges(saved, {})).toEqual(saved);
    // An empty field in the form means "no change"
    expect(applyAIKeyChanges(saved, { openai: "" })).toEqual(saved);
    expect(decryptAIConfig(applyAIKeyChanges(saved, { openai: null, google: "sk-3" })).providers).toEqual([
      { id: "anthropic", apiKey: "sk-2" },
      { id: "google", apiKey: "sk-3" },
    ]);
  });

  test("treats missing and unknown settings as empty", () => {
    for (const value of [null, undefined, {}, { providers: "x" }]) {
      expect(parseAIConfig(value)).toEqual({ providers: [] });
    }
  });
});
