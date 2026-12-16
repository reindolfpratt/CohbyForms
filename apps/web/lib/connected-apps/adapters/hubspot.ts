import { InvalidInputError } from "@formbricks/types/errors";
import { TConnectedAppField, TConnectedAppFieldType } from "@formbricks/types/integration/connected-app";
import { executeTool } from "@/lib/composio/client";
import { ConnectedAppAdapter } from "../types";

interface HubspotProperty {
  name: string;
  label: string;
  type: string;
  fieldType: string;
  hidden?: boolean;
  archived?: boolean;
  calculated?: boolean;
  readOnlyValue?: boolean;
  modificationMetadata?: { readOnlyValue?: boolean };
  options?: { label: string; value: string; hidden?: boolean }[];
}

const OBJECTS = [
  { id: "contacts", label: "Contacts", requiredProperties: [] },
  { id: "companies", label: "Companies", requiredProperties: ["name"] },
  { id: "deals", label: "Deals", requiredProperties: ["dealname", "dealstage"] },
  { id: "tickets", label: "Tickets", requiredProperties: ["subject", "hs_pipeline_stage"] },
];

const getFieldType = (property: HubspotProperty): TConnectedAppFieldType | null => {
  switch (property.type) {
    case "string":
    case "phone_number":
      return property.name === "email" ? "email" : "text";
    case "number":
      return "number";
    case "bool":
      return "boolean";
    case "date":
      return "date";
    case "datetime":
      return "datetime";
    case "enumeration":
      if (property.fieldType === "booleancheckbox") return "boolean";
      return property.fieldType === "checkbox" ? "multiPicklist" : "picklist";
    default:
      return null;
  }
};

// Stages and pipelines live in a separate endpoint, the properties themselves have no options
const PIPELINE_PROPERTIES: Record<string, { pipeline: string; stage: string }> = {
  deals: { pipeline: "pipeline", stage: "dealstage" },
  tickets: { pipeline: "hs_pipeline", stage: "hs_pipeline_stage" },
};

interface HubspotPipeline {
  id: string;
  label: string;
  stages?: { id: string; label: string }[];
}

const toField = (property: HubspotProperty, requiredProperties: string[]): TConnectedAppField | null => {
  const type = getFieldType(property);
  const isReadOnly =
    property.readOnlyValue || property.modificationMetadata?.readOnlyValue || property.calculated;
  if (!type || isReadOnly || property.hidden || property.archived) return null;

  const isPicklist = type === "picklist" || type === "multiPicklist";
  const options = (property.options ?? [])
    .filter((option) => !option.hidden)
    .map(({ value, label }) => ({ value, label }));
  return {
    id: property.name,
    label: property.label,
    type,
    required: requiredProperties.includes(property.name),
    ...(isPicklist && { options, restrictedOptions: options.length > 0 }),
  };
};

const addPipelineOptions = (
  fields: TConnectedAppField[],
  objectId: string,
  pipelines: HubspotPipeline[]
): TConnectedAppField[] => {
  const optionsByField: Record<string, TConnectedAppField["options"]> = {
    [PIPELINE_PROPERTIES[objectId].pipeline]: pipelines.map(({ id, label }) => ({ value: id, label })),
    [PIPELINE_PROPERTIES[objectId].stage]: pipelines.flatMap((pipeline) =>
      (pipeline.stages ?? []).map((stage) => ({
        value: stage.id,
        label: pipelines.length > 1 ? `${stage.label} (${pipeline.label})` : stage.label,
      }))
    ),
  };

  return fields.map((field) =>
    optionsByField[field.id]?.length
      ? { ...field, type: "picklist", options: optionsByField[field.id], restrictedOptions: true }
      : field
  );
};

export const hubspotAdapter: ConnectedAppAdapter = {
  toolkit: "hubspot",

  listObjects: async () => OBJECTS.map(({ id, label }) => ({ id, label, group: "common" as const })),

  listFields: async (ctx, objectId) => {
    const object = OBJECTS.find(({ id }) => id === objectId);
    if (!object) throw new InvalidInputError("This HubSpot object is not supported");

    const { results } = await executeTool<{ results: HubspotProperty[] }>(
      ctx,
      "HUBSPOT_READ_ALL_PROPERTIES_FOR_OBJECT_TYPE",
      { objectType: objectId }
    );
    const fields = results
      .map((property) => toField(property, object.requiredProperties))
      .filter((field) => field !== null);
    if (!(objectId in PIPELINE_PROPERTIES)) return fields;

    const pipelines = await executeTool<{ results?: HubspotPipeline[] }>(
      ctx,
      "HUBSPOT_RETRIEVE_ALL_PIPELINES_FOR_SPECIFIED_OBJECT_TYPE",
      { objectType: objectId }
    );
    return addPipelineOptions(fields, objectId, pipelines.results ?? []);
  },

  createRecord: async (ctx, mapping, values) => {
    const result = await executeTool<{ id?: string }>(ctx, "HUBSPOT_CREATE_CRM_OBJECT_WITH_PROPERTIES", {
      objectType: mapping.object.id,
      associations: [],
      // HubSpot expects every value as a string
      properties: Object.fromEntries(
        values.map(({ field, value }) => [field.id, Array.isArray(value) ? value.join(";") : String(value)])
      ),
    });
    return result.id ?? null;
  },
};
