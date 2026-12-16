import { TConnectedAppField } from "@formbricks/types/integration/connected-app";
import { TResponseDataValue } from "@formbricks/types/responses";
import { processResponseData } from "@/lib/responses";
import { TFieldValue } from "./types";

type TConversion = { value: TFieldValue } | { value: null; warning?: string };

const TRUE_VALUES = new Set(["true", "yes", "y", "1", "on", "accepted", "clicked", "booked"]);
const FALSE_VALUES = new Set(["false", "no", "n", "0", "off", "dismissed"]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MONTH_REGEX = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i;

const toNumber = (text: string): number | null => {
  const cleaned = text.replace(/[\s£$€%]/g, "");
  // Commas only count as thousands separators ("1,250"), since "12,5" could mean 12.5
  const isNumber = /^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(cleaned);
  return isNumber ? Number(cleaned.replace(/,/g, "")) : null;
};

const toBoolean = (text: string): boolean | null => {
  const normalized = text.trim().toLowerCase();
  if (TRUE_VALUES.has(normalized)) return true;
  if (FALSE_VALUES.has(normalized)) return false;
  return null;
};

const toDate = (text: string): Date | null => {
  const isIso = /^\d{4}-\d{2}-\d{2}/.test(text);
  // "3 March 2026" is clear, while 03/04/2026 could be March or April. Better to send no date than a wrong one.
  const isWrittenOut = MONTH_REGEX.test(text) && /\b\d{4}\b/.test(text);
  if (!isIso && !isWrittenOut) return null;

  // Without a time zone, text dates are read as local time, so pin them to UTC to keep the day
  const date = new Date(isIso ? text : `${text} UTC`);
  return Number.isNaN(date.getTime()) ? null : date;
};

const findOption = (field: TConnectedAppField, text: string): string | null => {
  const normalized = text.trim().toLowerCase();
  const option = field.options?.find(
    ({ value, label }) => value.toLowerCase() === normalized || label.toLowerCase() === normalized
  );
  if (option) return option.value;
  return field.restrictedOptions ? null : text;
};

/** Converts an answer to what the target field accepts. Answers that can't be converted are left out with a warning. */
export const convertValue = (raw: TResponseDataValue, field: TConnectedAppField): TConversion => {
  const text = processResponseData(raw).trim();
  if (text === "") return { value: null };

  const skip = (): TConversion => ({
    value: null,
    warning: `"${field.label}" was left empty because "${text.slice(0, 80)}" doesn't fit this field.`,
  });

  switch (field.type) {
    case "any":
      return { value: typeof raw === "number" ? raw : text.slice(0, field.maxLength) };

    case "number":
    case "integer": {
      const number = toNumber(text);
      if (number === null) return skip();
      return { value: field.type === "integer" ? Math.round(number) : number };
    }

    case "boolean": {
      const boolean = toBoolean(text);
      return boolean === null ? skip() : { value: boolean };
    }

    case "date":
    case "datetime": {
      const date = toDate(text);
      if (!date) return skip();
      const iso = date.toISOString();
      return { value: field.type === "date" ? iso.slice(0, 10) : iso };
    }

    case "email":
      return EMAIL_REGEX.test(text) ? { value: text } : skip();

    case "picklist": {
      const option = findOption(field, text);
      return option === null ? skip() : { value: option };
    }

    case "multiPicklist": {
      const answers = Array.isArray(raw) ? raw.filter((answer) => answer.trim() !== "") : [text];
      const options = answers.map((answer) => findOption(field, answer));
      const validOptions = options.filter((option) => option !== null);
      return validOptions.length === options.length ? { value: validOptions } : skip();
    }

    default:
      return { value: text.slice(0, field.maxLength) };
  }
};
