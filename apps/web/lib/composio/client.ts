import "server-only";
import { COMPOSIO_API_KEY } from "@/lib/constants";

// We call the REST API directly: the official SDK requires a newer major version of zod than this repo uses.
const COMPOSIO_API_URL = "https://backend.composio.dev/api/v3.1";
const DEFAULT_TIMEOUT_MS = 15_000;

export const isComposioConfigured = Boolean(COMPOSIO_API_KEY);

export class ComposioError extends Error {
  constructor(
    message: string,
    public readonly status?: number
  ) {
    super(message);
    this.name = "ComposioError";
  }
}

interface ComposioRequestOptions {
  method?: "GET" | "POST" | "DELETE";
  query?: Record<string, string>;
  body?: Record<string, unknown>;
  timeoutMs?: number;
}

const readErrorMessage = (body: unknown, status: number): string => {
  const error = (body as { error?: { message?: unknown } | string } | null)?.error;
  if (typeof error === "string") return error;
  if (typeof error?.message === "string") return error.message;
  return `Composio request failed with status ${status.toString()}`;
};

const composioRequest = async <T>(path: string, options: ComposioRequestOptions = {}): Promise<T> => {
  if (!COMPOSIO_API_KEY) {
    throw new ComposioError("COMPOSIO_API_KEY is not configured");
  }

  const { method = "GET", query, body, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const search = query ? `?${new URLSearchParams(query).toString()}` : "";

  let response: Response;
  try {
    response = await fetch(`${COMPOSIO_API_URL}${path}${search}`, {
      method,
      headers: {
        "x-api-key": COMPOSIO_API_KEY,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === "TimeoutError";
    throw new ComposioError(
      isTimeout ? "The connected app took too long to answer" : "Could not reach Composio"
    );
  }

  const responseBody: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ComposioError(readErrorMessage(responseBody, response.status), response.status);
  }

  return responseBody as T;
};

interface AuthConfigListResponse {
  items: { id: string; name: string }[];
}

/**
 * Returns our auth config for a toolkit, creating it on first use. It relies on Composio's own OAuth app, so no
 * developer account at Google, Salesforce, ... is needed. To switch to an own OAuth app later, create a custom auth
 * config with the same name in the Composio dashboard.
 */
export const getOrCreateAuthConfig = async (toolkit: string, scopes?: string[]): Promise<string> => {
  const name = `cohbyforms-${toolkit}`;

  const existing = await composioRequest<AuthConfigListResponse>("/auth_configs", {
    query: { toolkit_slug: toolkit, search: name, limit: "50" },
  });
  const match = existing.items.find((item) => item.name === name);
  if (match) return match.id;

  const created = await composioRequest<{ auth_config: { id: string } }>("/auth_configs", {
    method: "POST",
    body: {
      toolkit: { slug: toolkit },
      auth_config: {
        type: "use_composio_managed_auth",
        name,
        ...(scopes ? { credentials: { scopes } } : {}),
      },
    },
  });
  return created.auth_config.id;
};

export const createConnectLink = async (params: {
  authConfigId: string;
  userId: string;
  callbackUrl: string;
}): Promise<string> => {
  const link = await composioRequest<{ redirect_url: string }>("/connected_accounts/link", {
    method: "POST",
    body: {
      auth_config_id: params.authConfigId,
      user_id: params.userId,
      callback_url: params.callbackUrl,
    },
  });
  return link.redirect_url;
};

/** True when the account is active, belongs to the given user and was created for the given toolkit. */
export const isActiveAccountOfUser = async (params: {
  connectedAccountId: string;
  userId: string;
  toolkit: string;
}): Promise<boolean> => {
  const accounts = await composioRequest<{
    items: { id: string; status: string; toolkit: { slug: string } }[];
  }>("/connected_accounts", {
    query: {
      user_ids: params.userId,
      connected_account_ids: params.connectedAccountId,
      toolkit_slugs: params.toolkit,
      statuses: "ACTIVE",
    },
  });

  return accounts.items.some(
    (account) =>
      account.id === params.connectedAccountId &&
      account.status === "ACTIVE" &&
      account.toolkit.slug === params.toolkit
  );
};

/** Deletes the connection at Composio and, if wanted, revokes our access at the connected app as well. */
export const deleteConnectedAccount = async (
  connectedAccountId: string,
  { revoke }: { revoke: boolean }
): Promise<void> => {
  try {
    await composioRequest(`/connected_accounts/${encodeURIComponent(connectedAccountId)}`, {
      method: "DELETE",
      query: { revoke_on_delete: String(revoke) },
    });
  } catch (error) {
    // already gone
    if (error instanceof ComposioError && error.status === 404) return;
    throw error;
  }
};

export interface ToolContext {
  userId: string;
  connectedAccountId: string;
  timeoutMs?: number;
}

export const executeTool = async <T>(
  ctx: ToolContext,
  toolSlug: string,
  args: Record<string, unknown>
): Promise<T> => {
  const result = await composioRequest<{ data: T; error: string | null; successful: boolean }>(
    `/tools/execute/${toolSlug}`,
    {
      method: "POST",
      body: { user_id: ctx.userId, connected_account_id: ctx.connectedAccountId, arguments: args },
      timeoutMs: ctx.timeoutMs,
    }
  );

  if (!result.successful) {
    throw new ComposioError(result.error ?? `${toolSlug} failed`);
  }
  return result.data;
};
