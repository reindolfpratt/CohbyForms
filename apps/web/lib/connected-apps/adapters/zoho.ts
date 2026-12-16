import { InvalidInputError } from "@formbricks/types/errors";
import { TConnectedAppField, TConnectedAppFieldType } from "@formbricks/types/integration/connected-app";
import { executeTool } from "@/lib/composio/client";
import { ConnectedAppAdapter, TFieldAndValue } from "../types";

interface ZohoModule {
  api_name?: string;
  plural_label?: string;
  module_name?: string;
  api_supported?: boolean;
  creatable?: boolean;
  generated_type?: string;
  status?: string;
}

interface ZohoField {
  api_name: string;
  field_label?: string;
  data_type: string;
  length?: number;
  system_mandatory?: boolean;
  read_only?: boolean;
  field_read_only?: boolean;
  operation_type?: { api_create?: boolean };
  pick_list_values?: { display_value: string; actual_value: string; type?: string }[];
}

const COMMON_MODULES = new Set(["Leads", "Contacts", "Accounts", "Deals", "Tasks", "Cases"]);

const FIELD_TYPES: Record<string, TConnectedAppFieldType> = {
  text: "text",
  textarea: "text",
  phone: "text",
  website: "text",
  email: "email",
  integer: "integer",
  bigint: "integer",
  double: "number",
  currency: "number",
  percent: "number",
  decimal: "number",
  boolean: "boolean",
  date: "date",
  datetime: "datetime",
  picklist: "picklist",
  multiselectpicklist: "multiPicklist",
};

const toField = (field: ZohoField): TConnectedAppField | null => {
  const type = FIELD_TYPES[field.data_type];
  const isReadOnly = field.read_only || field.field_read_only || field.operation_type?.api_create === false;
  if (!type || isReadOnly) return null;

  const isPicklist = type === "picklist" || type === "multiPicklist";
  return {
    id: field.api_name,
    label: field.field_label ?? field.api_name,
    type,
    required: Boolean(field.system_mandatory),
    ...(field.length && type === "text" ? { maxLength: field.length } : {}),
    ...(isPicklist && {
      options: (field.pick_list_values ?? [])
        .filter((option) => option.type !== "unused" && option.actual_value !== "-None-")
        .map((option) => ({ value: option.actual_value, label: option.display_value })),
    }),
  };
};

const formatValue = ({ field, value }: TFieldAndValue) => {
  // Zoho doesn't accept milliseconds
  if (field.type === "datetime" && typeof value === "string") {
    return value.replace(/\.\d{3}Z$/, "+00:00");
  }
  return value;
};

export const zohoAdapter: ConnectedAppAdapter = {
  toolkit: "zoho",

  listObjects: async (ctx) => {
    const { modules } = await executeTool<{ modules: ZohoModule[] }>(ctx, "ZOHO_LIST_MODULES", {});

    return modules.flatMap((module) => {
      const isUsable =
        module.api_supported !== false &&
        module.creatable !== false &&
        (module.status === undefined || module.status === "visible");
      if (!module.api_name || !isUsable) return [];

      const otherGroup = module.generated_type === "custom" ? ("custom" as const) : ("other" as const);
      return [
        {
          id: module.api_name,
          label: module.plural_label ?? module.module_name ?? module.api_name,
          group: COMMON_MODULES.has(module.api_name) ? ("common" as const) : otherGroup,
        },
      ];
    });
  },

  listFields: async (ctx, objectId) => {
    const { fields } = await executeTool<{ fields: ZohoField[] }>(ctx, "ZOHO_GET_MODULE_FIELDS", {
      module_api_name: objectId,
    });
    return fields.map(toField).filter((field) => field !== null);
  },

  createRecord: async (ctx, mapping, values) => {
    const { data } = await executeTool<{
      data?: { status: string; message: string; details?: { id?: string } }[];
    }>(ctx, "ZOHO_CREATE_ZOHO_RECORD", {
      module_api_name: mapping.object.id,
      data: [Object.fromEntries(values.map((item) => [item.field.id, formatValue(item)]))],
    });

    const result = data?.[0];
    if (result && result.status !== "success") {
      throw new InvalidInputError(result.message);
    }
    return result?.details?.id ?? null;
  },
};
