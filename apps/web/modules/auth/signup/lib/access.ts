import "server-only";
import { logger } from "@formbricks/logger";
import { OperationNotAllowedError } from "@formbricks/types/errors";
import { SIGNUP_ENABLED } from "@/lib/constants";
import { getIsFreshInstance } from "@/lib/instance/service";
import { verifyInviteToken } from "@/lib/jwt";
import { getCanCreateOrganizations } from "@/lib/organization/access";
import { getIsValidInviteToken } from "@/modules/auth/signup/lib/invite";

/** Whether anyone may sign up without an invite. */
export const getIsPublicSignupEnabled = async (): Promise<boolean> =>
  SIGNUP_ENABLED && (await getCanCreateOrganizations());

/** Whether an invite token is genuine, still exists and has not expired. */
export const getIsUsableInviteToken = async (inviteToken: string): Promise<boolean> => {
  try {
    const { inviteId } = verifyInviteToken(inviteToken);
    return await getIsValidInviteToken(inviteId);
  } catch (error) {
    logger.debug({ error }, "Invite token could not be verified");
    return false;
  }
};

/**
 * Decides on the server whether a sign-up may go ahead. The sign-up page applies the same rules, but the
 * action can be called without it. Runs before the account is created so a bad invite leaves nothing behind.
 */
export const assertSignupAllowed = async (inviteToken: string | undefined): Promise<void> => {
  if (inviteToken) {
    if (await getIsUsableInviteToken(inviteToken)) return;
    throw new OperationNotAllowedError("This invite is invalid or has expired");
  }

  if (await getIsPublicSignupEnabled()) return;

  // The very first account of a new installation is created without an invite
  if (await getIsFreshInstance()) return;

  throw new OperationNotAllowedError("Sign up is only possible with an invite");
};
