import "server-only";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { NEXTAUTH_SECRET } from "@/lib/constants";

const AUDIENCE = "google-sheets-connection";
const ZState = z.object({ environmentId: z.string(), userId: z.string() });

const getSecret = (): string => {
  if (!NEXTAUTH_SECRET) throw new Error("NEXTAUTH_SECRET is not set");
  return NEXTAUTH_SECRET;
};

/** Google hands this back to the callback, which proves who started the connection and for which environment. */
export const createGoogleSheetsState = (environmentId: string, userId: string): string =>
  jwt.sign({ environmentId, userId }, getSecret(), { audience: AUDIENCE, expiresIn: "1h" });

/** Returns the environment id, or null if this user didn't start the connection or took longer than an hour. */
export const verifyGoogleSheetsState = (state: string, userId: string): string | null => {
  const secret = getSecret();
  try {
    const payload = ZState.parse(jwt.verify(state, secret, { audience: AUDIENCE, algorithms: ["HS256"] }));
    return payload.userId === userId ? payload.environmentId : null;
  } catch {
    return null;
  }
};
