import "server-only";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { checkConnectedAppAccess } from "@/lib/connected-apps/access";
import { NEXTAUTH_SECRET } from "@/lib/constants";

type TOAuthApp = "googleSheets" | "slack" | "notion";

const ZState = z.object({ environmentId: z.string(), userId: z.string() });
const getAudience = (app: TOAuthApp) => `integration-${app}`;

const getSecret = (): string => {
  if (!NEXTAUTH_SECRET) throw new Error("NEXTAUTH_SECRET is not set");
  return NEXTAUTH_SECRET;
};

/** The app hands this back to our callback, which proves who started the connection and for which environment. */
export const createOAuthState = (app: TOAuthApp, environmentId: string, userId: string): string =>
  jwt.sign({ environmentId, userId }, getSecret(), { audience: getAudience(app), expiresIn: "1h" });

/**
 * Returns the environment to connect. Returns null if this user didn't start the connection, took longer than an
 * hour or isn't allowed to edit the integrations (anymore).
 */
export const verifyOAuthState = async (
  app: TOAuthApp,
  state: string | null,
  userId: string
): Promise<string | null> => {
  const secret = getSecret();
  try {
    const payload = ZState.parse(
      jwt.verify(state ?? "", secret, { audience: getAudience(app), algorithms: ["HS256"] })
    );
    if (payload.userId !== userId) return null;

    await checkConnectedAppAccess(userId, payload.environmentId);
    return payload.environmentId;
  } catch {
    return null;
  }
};
