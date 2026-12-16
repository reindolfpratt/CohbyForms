import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  ComposioError,
  createConnectLink,
  deleteConnectedAccount,
  executeTool,
  getOrCreateAuthConfig,
  isActiveAccountOfUser,
} from "./client";

vi.mock("@/lib/constants", () => ({ COMPOSIO_API_KEY: "test-key" }));

const mockFetch = vi.fn();
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const ctx = { userId: "u1", connectedAccountId: "ca_1" };

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
});
afterEach(() => {
  vi.unstubAllGlobals();
  mockFetch.mockReset();
});

describe("composio client", () => {
  test("executes a tool on behalf of the right account", async () => {
    mockFetch.mockResolvedValue(reply({ successful: true, error: null, data: { id: "1" } }));
    expect(await executeTool(ctx, "SOME_TOOL", { a: 1 })).toEqual({ id: "1" });

    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://backend.composio.dev/api/v3.1/tools/execute/SOME_TOOL");
    expect(init.headers["x-api-key"]).toBe("test-key");
    expect(JSON.parse(init.body)).toEqual({
      user_id: "u1",
      connected_account_id: "ca_1",
      arguments: { a: 1 },
    });
  });

  test("throws if the tool or the request failed", async () => {
    mockFetch.mockResolvedValueOnce(reply({ successful: false, error: "Nope", data: {} }));
    await expect(executeTool(ctx, "T", {})).rejects.toThrow("Nope");

    mockFetch.mockResolvedValueOnce(reply({ error: { message: "Bad key" } }, 401));
    await expect(executeTool(ctx, "T", {})).rejects.toMatchObject({ message: "Bad key", status: 401 });

    mockFetch.mockRejectedValueOnce(Object.assign(new Error("x"), { name: "TimeoutError" }));
    await expect(executeTool(ctx, "T", {})).rejects.toThrow(ComposioError);
  });

  test("reuses its own auth config and ignores others of the same toolkit", async () => {
    mockFetch.mockResolvedValueOnce(
      reply({
        items: [
          { id: "ac_x", name: "other" },
          { id: "ac_1", name: "cohbyforms-hubspot" },
        ],
      })
    );
    expect(await getOrCreateAuthConfig("hubspot")).toBe("ac_1");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  test("creates an auth config with limited scopes", async () => {
    mockFetch
      .mockResolvedValueOnce(reply({ items: [] }))
      .mockResolvedValueOnce(reply({ auth_config: { id: "ac_2" } }, 201));
    expect(await getOrCreateAuthConfig("googlesheets", ["scope"])).toBe("ac_2");
    expect(JSON.parse(mockFetch.mock.calls[1][1].body)).toEqual({
      toolkit: { slug: "googlesheets" },
      auth_config: {
        type: "use_composio_managed_auth",
        name: "cohbyforms-googlesheets",
        credentials: { scopes: ["scope"] },
      },
    });
  });

  test("creates a connect link", async () => {
    mockFetch.mockResolvedValue(reply({ redirect_url: "https://connect.test" }, 201));
    expect(await createConnectLink({ authConfigId: "ac", userId: "u", callbackUrl: "https://me" })).toBe(
      "https://connect.test"
    );
  });

  test("only accepts an active account of the same toolkit", async () => {
    const params = { connectedAccountId: "ca_1", userId: "u1", toolkit: "zoho" };
    const account = { id: "ca_1", status: "ACTIVE", toolkit: { slug: "zoho" } };

    mockFetch.mockResolvedValueOnce(reply({ items: [account] }));
    expect(await isActiveAccountOfUser(params)).toBe(true);
    expect(mockFetch.mock.calls[0][0]).toContain("user_ids=u1");

    for (const items of [
      [],
      [{ ...account, id: "ca_2" }],
      [{ ...account, status: "EXPIRED" }],
      [{ ...account, toolkit: { slug: "hubspot" } }],
    ]) {
      mockFetch.mockResolvedValueOnce(reply({ items }));
      expect(await isActiveAccountOfUser(params)).toBe(false);
    }
  });

  test("deleting an account that is already gone is fine", async () => {
    mockFetch.mockResolvedValueOnce(reply({}, 404));
    await expect(deleteConnectedAccount("ca_1", { revoke: true })).resolves.toBeUndefined();
    mockFetch.mockResolvedValueOnce(reply({}, 500));
    await expect(deleteConnectedAccount("ca_1", { revoke: true })).rejects.toThrow(ComposioError);
  });
});
