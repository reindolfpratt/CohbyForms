import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { checkConnectedAppAccess } from "@/lib/connected-apps/access";
import { createOAuthState } from "@/lib/integration/oauth-state";
import { createOrUpdateIntegration } from "@/lib/integration/service";
import { GET as notionCallback } from "./notion/callback/route";
import { GET as slackCallback } from "./slack/callback/route";

// The real wrapper already refuses requests without a session
vi.mock("@/app/lib/api/with-api-logging", () => ({
  withV1ApiWrapper:
    ({ handler }: { handler: (params: unknown) => Promise<{ response: Response }> }) =>
    async (req: NextRequest) =>
      (await handler({ req, authentication: { user: { id: "user1" } } })).response,
}));
vi.mock("@/lib/connected-apps/access", () => ({ checkConnectedAppAccess: vi.fn() }));
vi.mock("@/lib/integration/service", () => ({
  createOrUpdateIntegration: vi.fn(),
  getIntegrationByType: vi.fn(),
}));
vi.mock("@/lib/crypto", () => ({ symmetricEncrypt: (text: string) => text }));
vi.mock("@/lib/constants", () => ({
  NEXTAUTH_SECRET: "test-secret",
  ENCRYPTION_KEY: "key",
  WEBAPP_URL: "https://forms.test",
  SLACK_CLIENT_ID: "id",
  SLACK_CLIENT_SECRET: "secret",
  NOTION_OAUTH_CLIENT_ID: "id",
  NOTION_OAUTH_CLIENT_SECRET: "secret",
  NOTION_REDIRECT_URI: "https://forms.test/callback",
}));

describe.each([
  ["slack" as const, slackCallback],
  ["notion" as const, notionCallback],
])("%s callback", (app, GET) => {
  const callback = (state: string) =>
    GET(new NextRequest(`https://forms.test/callback?code=c&state=${state}`), {});

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("fetch", async () => Response.json({ ok: true, access_token: "token" }));
    vi.mocked(createOrUpdateIntegration).mockResolvedValue({ id: "i1" } as never);
  });

  test("connects the environment of the user who started it", async () => {
    const response = await callback(createOAuthState(app, "env1", "user1"));
    expect(response.headers.get("location")).toBe(
      `https://forms.test/environments/env1/workspace/integrations/${app}`
    );
    expect(createOrUpdateIntegration).toHaveBeenCalledWith("env1", expect.objectContaining({ type: app }));
  });

  test("doesn't touch the environment of another client", async () => {
    expect((await callback("env2")).status).toBe(400);
    expect((await callback(createOAuthState(app, "env2", "user2"))).status).toBe(400);

    vi.mocked(checkConnectedAppAccess).mockRejectedValue(new Error("Not authorized"));
    expect((await callback(createOAuthState(app, "env2", "user1"))).status).toBe(400);
    expect(createOrUpdateIntegration).not.toHaveBeenCalled();
  });
});
