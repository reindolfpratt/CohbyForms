import { InvalidInputError } from "@formbricks/types/errors";
import { TConnectedAppField, TConnectedAppFieldType } from "@formbricks/types/integration/connected-app";
import { executeTool } from "@/lib/composio/client";
import { ConnectedAppAdapter } from "../types";

interface SalesforceObject {
  name: string;
  label: string;
  custom: boolean;
  createable: boolean;
  deprecatedAndHidden: boolean;
  customSetting: boolean;
  layoutable: boolean;
}

interface SalesforceField {
  name: string;
  label: string;
  type: string;
  length?: number;
  createable: boolean;
  nillable: boolean;
  defaultedOnCreate: boolean;
  restrictedPicklist?: boolean;
  picklistValues?: { active: boolean; label: string | null; value: string }[] | null;
}

const COMMON_OBJECTS = new Set(["Lead", "Contact", "Account", "Opportunity", "Case", "Task", "Campaign"]);
const OBJECTS_PER_PAGE = 200;

// Compound fields (address, location) can't be written to directly, binary fields aren't supported
const FIELD_TYPES: Record<string, TConnectedAppFieldType> = {
  string: "text",
  textarea: "text",
  phone: "text",
  url: "text",
  reference: "text",
  combobox: "text",
  encryptedstring: "text",
  email: "email",
  double: "number",
  currency: "number",
  percent: "number",
  int: "integer",
  long: "integer",
  boolean: "boolean",
  date: "date",
  datetime: "datetime",
  picklist: "picklist",
  multipicklist: "multiPicklist",
};

const toField = (field: SalesforceField): TConnectedAppField | null => {
  const type = FIELD_TYPES[field.type];
  if (!field.createable || !type) return null;

  const isPicklist = type === "picklist" || type === "multiPicklist";
  return {
    id: field.name,
    label: field.label,
    type,
    // Salesforce fills in booleans and fields with a default value by itself
    required: !field.nillable && !field.defaultedOnCreate && type !== "boolean",
    ...(field.length ? { maxLength: field.length } : {}),
    ...(isPicklist && {
      options: (field.picklistValues ?? [])
        .filter((option) => option.active)
        .map((option) => ({ value: option.value, label: option.label ?? option.value })),
      restrictedOptions: Boolean(field.restrictedPicklist),
    }),
  };
};

export const salesforceAdapter: ConnectedAppAdapter = {
  toolkit: "salesforce",

  listObjects: async (ctx) => {
    const getPage = (page: number) =>
      executeTool<{ sobjects: SalesforceObject[]; pagination?: { total_pages?: number } }>(
        ctx,
        "SALESFORCE_GET_ALL_CUSTOM_OBJECTS",
        { page, page_size: OBJECTS_PER_PAGE }
      );

    const firstPage = await getPage(1);
    const pageCount = firstPage.pagination?.total_pages ?? 1;
    const otherPages = await Promise.all(
      Array.from({ length: Math.max(pageCount - 1, 0) }, (_, idx) => getPage(idx + 2))
    );

    return [firstPage, ...otherPages]
      .flatMap((page) => page.sobjects)
      .filter(
        (object) =>
          object.createable && !object.deprecatedAndHidden && !object.customSetting && object.layoutable
      )
      .map((object) => {
        const otherGroup = object.custom ? ("custom" as const) : ("other" as const);
        return {
          id: object.name,
          label: object.label,
          group: COMMON_OBJECTS.has(object.name) ? ("common" as const) : otherGroup,
        };
      });
  },

  listFields: async (ctx, objectId) => {
    const { fields } = await executeTool<{ fields: SalesforceField[] }>(
      ctx,
      "SALESFORCE_GET_ALL_FIELDS_FOR_OBJECT",
      { object_name: objectId }
    );
    return fields.map(toField).filter((field) => field !== null);
  },

  createRecord: async (ctx, mapping, values) => {
    const result = await executeTool<{ id?: string; success?: boolean; errors?: { message: string }[] }>(
      ctx,
      "SALESFORCE_CREATE_S_OBJECT_RECORD",
      {
        sobject_type: mapping.object.id,
        fields: Object.fromEntries(
          values.map(({ field, value }) => [field.id, Array.isArray(value) ? value.join(";") : value])
        ),
      }
    );

    if (result.success === false) {
      throw new InvalidInputError(
        result.errors?.map((error) => error.message).join(" ") || "Salesforce rejected the record"
      );
    }
    return result.id ?? null;
  },
};
