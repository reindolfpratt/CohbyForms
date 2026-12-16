import { createId } from "@paralleldrive/cuid2";
import { TConnectedAppField, TConnectedAppMapping } from "@formbricks/types/integration/connected-app";
import { FIXED_VALUE_SOURCE_ID, TSource } from "@/lib/connected-apps/sources";

const NEW_FIELD_PREFIX = "new:";

export interface TMappingRow {
  id: string;
  sourceId: string;
  fixedValue: string;
  /** The id of an existing field or, for a field which is created on save, NEW_FIELD_PREFIX + its label */
  fieldId: string;
}

export const createRow = (row: Partial<TMappingRow> = {}): TMappingRow => ({
  id: createId(),
  sourceId: "",
  fixedValue: "",
  fieldId: "",
  ...row,
});

export const getNewFieldId = (label: string) => `${NEW_FIELD_PREFIX}${label.slice(0, 500).trim()}`;

export const getNewFieldLabel = (fieldId: string): string | null =>
  fieldId.startsWith(NEW_FIELD_PREFIX) ? fieldId.slice(NEW_FIELD_PREFIX.length) : null;

const normalize = (label: string) => label.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** "About you: First name" matches a field called "First Name" just like "First name" does */
const isMatch = (source: TSource, field: TConnectedAppField) => {
  const lastPart = source.label.split(":").at(-1) ?? "";
  return [source.label, lastPart].some((label) => normalize(label) === normalize(field.label));
};

/** Starts a new mapping: required fields first, then everything with the same name on both sides. */
export const suggestRows = (
  sources: TSource[],
  fields: TConnectedAppField[],
  canCreateFields: boolean
): TMappingRow[] => {
  // Contact info and address questions are suggested input by input rather than as one text
  const answerSources = sources.filter(
    ({ id, group }) => group !== "metadata" && !sources.some((source) => source.id.startsWith(`${id}:`))
  );

  // An empty spreadsheet gets one column per question
  if (fields.length === 0 && canCreateFields) {
    const labels = new Set<string>();
    return answerSources.flatMap((source) => {
      if (labels.has(source.label)) return [];
      labels.add(source.label);
      return [createRow({ sourceId: source.id, fieldId: getNewFieldId(source.label) })];
    });
  }

  const usedSourceIds = new Set<string>();
  const toRow = (field: TConnectedAppField) => {
    const source = answerSources.find((item) => !usedSourceIds.has(item.id) && isMatch(item, field));
    if (source) usedSourceIds.add(source.id);
    return createRow({ fieldId: field.id, sourceId: source?.id ?? "" });
  };

  const requiredRows = fields.filter(({ required }) => required).map(toRow);
  const matchingRows = fields
    .filter(({ required }) => !required)
    .map(toRow)
    .filter(({ sourceId }) => sourceId);

  const rows = [...requiredRows, ...matchingRows];
  return rows.length > 0 ? rows : [createRow()];
};

/** Opens a saved mapping. Fields that were deleted in the app since then are left blank. */
export const getSavedRows = (mapping: TConnectedAppMapping, fields: TConnectedAppField[]): TMappingRow[] => {
  const fieldIds = new Set(fields.map(({ id }) => id));
  return mapping.fields.map(({ sourceId, fixedValue, field }) =>
    createRow({
      sourceId,
      fixedValue: fixedValue ?? "",
      fieldId: fieldIds.has(field.id) ? field.id : "",
    })
  );
};

export type TRowsProblem = "incomplete" | "duplicateField" | "missingRequiredField";

/** Ignores rows that were left completely blank */
export const getFilledRows = (rows: TMappingRow[]) => rows.filter((row) => row.sourceId || row.fieldId);

export const findRowsProblem = (rows: TMappingRow[], fields: TConnectedAppField[]): TRowsProblem | null => {
  const filledRows = getFilledRows(rows);
  const isIncomplete = filledRows.some(
    (row) =>
      !row.sourceId || !row.fieldId || (row.sourceId === FIXED_VALUE_SOURCE_ID && !row.fixedValue.trim())
  );
  if (filledRows.length === 0 || isIncomplete) return "incomplete";

  const fieldIds = filledRows.map((row) => getNewFieldLabel(row.fieldId) ?? row.fieldId);
  if (new Set(fieldIds).size !== fieldIds.length) return "duplicateField";
  if (fields.some(({ id, required }) => required && !fieldIds.includes(id))) return "missingRequiredField";
  return null;
};
