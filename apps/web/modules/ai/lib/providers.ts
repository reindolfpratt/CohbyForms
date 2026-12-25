import "server-only";
import { logger } from "@formbricks/logger";
import { OperationNotAllowedError, UnknownError } from "@formbricks/types/errors";
import { TOrganizationAIProviderId } from "@formbricks/types/organizations";

// Kept in one place because providers retire models about once a year.
// Claude: platform.claude.com/docs/en/about-claude/model-deprecations
// OpenAI: developers.openai.com/api/docs/deprecations
// Gemini: aistudio.google.com/docs/deprecations
const MODELS: Record<TOrganizationAIProviderId, string> = {
  anthropic: "claude-sonnet-5-6",
  openai: "gpt-6-luna",
  google: "gemini-3.8-flash",
};

const PROVIDER_NAMES: Record<TOrganizationAIProviderId, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google AI",
};

// Has to end before the page's own time limit (maxDuration = 60)
const TIMEOUT_MS = 55_000;
const MAX_OUTPUT_TOKENS = 16_000;

interface TAIRequest {
  apiKey: string;
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
}

const postJson = async (
  provider: TOrganizationAIProviderId,
  url: string,
  headers: Record<string, string>,
  body: unknown
): Promise<unknown> => {
  const name = PROVIDER_NAMES[provider];

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return await response.json();
  } catch (error) {
    logger.error({ provider, reason: error instanceof Error ? error.name : "unknown" }, "AI request failed");
    throw new UnknownError(`${name} did not answer in time. Please try again or ask for a shorter survey.`);
  }

  // The provider's own message can repeat part of the key, so it goes to neither the log nor the user
  logger.error(
    { provider, model: MODELS[provider], status: response.status },
    "AI provider returned an error"
  );

  if (response.status === 401 || response.status === 403) {
    throw new OperationNotAllowedError(
      `${name} did not accept the API key. Please check it in the organization's AI settings.`
    );
  }
  if (response.status === 429) {
    throw new UnknownError(
      `Your ${name} account is out of credit or over its limit. Please try again later.`
    );
  }
  throw new UnknownError(`${name} could not create the survey (error ${response.status}). Please try again.`);
};

const declined = (provider: TOrganizationAIProviderId) =>
  new UnknownError(
    `${PROVIDER_NAMES[provider]} could not answer this request. Please describe it differently.`
  );

const askAnthropic = async ({ apiKey, system, prompt, schema }: TAIRequest): Promise<string> => {
  const data = (await postJson(
    "anthropic",
    "https://api.anthropic.com/v1/messages",
    { "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    {
      model: MODELS.anthropic,
      max_tokens: MAX_OUTPUT_TOKENS,
      system,
      messages: [{ role: "user", content: prompt }],
      output_config: { effort: "low", format: { type: "json_schema", schema } },
    }
  )) as { stop_reason?: string; content?: { type: string; text?: string }[] };

  // Only a finished answer follows the schema. Others: refusal, max_tokens, schema_enforcement_failed
  const answer = data.content?.filter((block) => block.type === "text").at(-1)?.text;
  if (data.stop_reason !== "end_turn" || !answer) throw declined("anthropic");
  return answer;
};

const askOpenAI = async ({ apiKey, system, prompt, schema }: TAIRequest): Promise<string> => {
  const data = (await postJson(
    "openai",
    "https://api.openai.com/v1/responses",
    { Authorization: `Bearer ${apiKey}` },
    {
      model: MODELS.openai,
      max_output_tokens: MAX_OUTPUT_TOKENS,
      reasoning: { effort: "low" },
      store: false,
      input: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
      text: { format: { type: "json_schema", name: "survey_draft", strict: true, schema } },
    }
  )) as {
    status?: string;
    output?: { type: string; content?: { type: string; text?: string }[] }[];
  };

  const answer = data.output
    ?.filter((item) => item.type === "message")
    .flatMap((item) => item.content ?? [])
    .filter((part) => part.type === "output_text")
    .at(-1)?.text;
  if (data.status !== "completed" || !answer) throw declined("openai");
  return answer;
};

const askGoogle = async ({ apiKey, system, prompt, schema }: TAIRequest): Promise<string> => {
  const data = (await postJson(
    "google",
    `https://generativelanguage.googleapis.com/v1beta/models/${MODELS.google}:generateContent`,
    { "x-goog-api-key": apiKey },
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        responseMimeType: "application/json",
        responseJsonSchema: schema,
      },
    }
  )) as {
    candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  };

  const candidate = data.candidates?.[0];
  const answer = candidate?.content?.parts
    ?.filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");
  if (candidate?.finishReason !== "STOP" || !answer) throw declined("google");
  return answer;
};

const ASK: Record<TOrganizationAIProviderId, (request: TAIRequest) => Promise<string>> = {
  anthropic: askAnthropic,
  openai: askOpenAI,
  google: askGoogle,
};

/** Sends the request to the given provider and returns its JSON answer as text */
export const askProvider = (provider: TOrganizationAIProviderId, request: TAIRequest): Promise<string> =>
  ASK[provider](request);
