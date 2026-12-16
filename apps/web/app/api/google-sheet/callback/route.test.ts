import { getServerSession } from "next-auth";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { checkConnectedAppAccess } from "@/lib/connected-apps/access";
import { createOAuthState } from "@/lib/integration/oauth-state";
import { createOrUpdateIntegration } from "@/lib/integration/service";
import { GET } from "./route";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/modules/auth/lib/authOptions", () => ({ authOptions: {} }));
vi.mock("@/lib/connected-apps/access", () => ({ checkConnectedAppAccess: vi.fn() }));
vi.mock("@/lib/integration/service", () => ({ createOrUpdateIntegration: vi.fn() }));
vi.mock("@/lib/constants", () => ({
  NEXTAUTH_SECRET: "test-secret",
  GOOGLE_SHEETS_CLIENT_ID: "id",
  GOOGLE_SHEETS_CLIENT_SECRET: "secret",
  GOOGLE_SHEETS_REDIRECT_URL: "https://forms.test/api/google-sheet/callback",
  WEBAPP_URL: "https://forms.test",
}));
vi.mock("googleapis", () => ({
  google: {
    auth: {
      OAuth2: class {
        getToken = async () => ({ res: { data: { access_token: "token" } } });
        setCredentials = () => undefined;
      },
    },
    oauth2: () => ({ userinfo: { get: async () => ({ data: { email: "a@b.co" } }) } }),
  },
}));

const pageUrl = "https://forms.test/environments/env1/workspace/integrations/google-sheets";
const callback = (params: Record<string, string>) =>
  GET(new Request(`https://forms.test/api/google-sheet/callback?${new URLSearchParams(params).toString()}`));
const state = createOAuthState("googleSheets", "env1", "user1");

describe("google sheets callback", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: "user1" } });
    vi.mocked(createOrUpdateIntegration).mockResolvedValue({ id: "i1" } as never);
  });

  test("saves the connection of the user who started it", async () => {
    const response = await callback({ code: "c", state });
    expect(response.headers.get("location")).toBe(pageUrl);
    expect(createOrUpdateIntegration).toHaveBeenCalledWith(
      "env1",
      expect.objectContaining({ type: "googleSheets" })
    );
  });

  test("refuses everyone else without changing anything", async () => {
    expect((await callback({ code: "c", state: "env1" })).status).toBe(400);

    vi.mocked(getServerSession).mockResolvedValueOnce({ user: { id: "user2" } });
    expect((await callback({ code: "c", state })).status).toBe(400);

    vi.mocked(checkConnectedAppAccess).mockRejectedValueOnce(new Error("Not authorized"));
    expect((await callback({ code: "c", state })).status).toBe(400);

    vi.mocked(getServerSession).mockResolvedValueOnce(null);
    expect((await callback({ code: "c", state })).status).toBe(401);

    expect(createOrUpdateIntegration).not.toHaveBeenCalled();
  });

  test("keeps the existing connection if the user declines at Google", async () => {
    const response = await callback({ error: "access_denied", state });
    expect(response.headers.get("location")).toBe(`${pageUrl}?error=connection_failed`);
    expect(createOrUpdateIntegration).not.toHaveBeenCalled();
  });
});
