import { UnknownError } from "@formbricks/types/errors";
import { TUserLocale } from "@formbricks/types/user";
import { getTranslate } from "@/lingodotdev/server";
import { getIsEmailServerAvailable } from "@/modules/email";

const throwEmailNotSentError = async (locale?: TUserLocale): Promise<never> => {
  const t = await getTranslate(locale);
  throw new UnknownError(t("common.email_could_not_be_sent"));
};

/**
 * Stops an action with a clear message when its email was not sent.
 * @param isSent - What the send function returned
 * @param locale - The language of the message, by default the one of the current visitor
 */
export const assertEmailSent = async (isSent: boolean, locale?: TUserLocale): Promise<void> => {
  if (!isSent) await throwEmailNotSentError(locale);
};

/**
 * For actions that must not reveal whether an account exists: checks the email server before
 * looking up the account, so that everybody gets the same answer when emails cannot be sent.
 */
export const assertEmailServerAvailable = async (): Promise<void> => {
  if (!(await getIsEmailServerAvailable())) await throwEmailNotSentError();
};
