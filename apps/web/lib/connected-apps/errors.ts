const MAX_MESSAGE_LENGTH = 500;

/** Turns whatever an app returned as error into one readable line. Salesforce for example returns a JSON array. */
export const getReadableError = (error: unknown): string => {
  const raw = error instanceof Error ? error.message : String(error);
  const messages = [...raw.matchAll(/"message"\s*:\s*"((?:[^"\\]|\\.)*)"/g)].map(([, message]) =>
    message.replace(/\\(.)/g, "$1")
  );
  const message = messages.length > 0 ? [...new Set(messages)].join(" ") : raw;
  return message.slice(0, MAX_MESSAGE_LENGTH);
};
