import { z } from "zod";
import { ZIntegrationBase } from "./shared-types";

/**
 * Connected apps share one connect → map → deliver flow. The end user's login is held by Composio;
 * we only ever store a reference to it.
 */
export const ZConnectedAppType = z.enum(["salesforce", "googleSheets", "hubspot", "zoho"]);
export type TConnectedAppType = z.infer<typeof ZConnectedAppType>;

export const ZConnectedAppCredential = z.object({
  provider: z.literal("composio"),
  connectedAccountId: z.string().min(1),
  connectedAt: z.string(),
});
export type TConnectedAppCredential = z.infer<typeof ZConnectedAppCredential>;

export const ZConnectedAppFieldType = z.enum([
  "text",
  "number",
  "integer",
  "boolean",
  "date",
  "datetime",
  "email",
  "picklist",
  "multiPicklist",
  // accepts text, numbers and booleans alike, e.g. a spreadsheet cell
  "any",
]);
export type TConnectedAppFieldType = z.infer<typeof ZConnectedAppFieldType>;

export const ZConnectedAppField = z.object({
  id: z.string().min(1),
  label: z.string(),
  type: ZConnectedAppFieldType,
  required: z.boolean(),
  maxLength: z.number().int().positive().optional(),
  options: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
  // true when the app rejects values which are not part of `options`
  restrictedOptions: z.boolean().optional(),
});
export type TConnectedAppField = z.infer<typeof ZConnectedAppField>;

export const ZConnectedAppObject = z.object({
  id: z.string().min(1),
  label: z.string(),
  group: z.enum(["common", "custom", "other"]),
});
export type TConnectedAppObject = z.infer<typeof ZConnectedAppObject>;

/** The file an object lives in, e.g. the spreadsheet a tab belongs to. CRMs don't have one. */
export const ZConnectedAppContainer = z.object({
  id: z.string().min(1),
  label: z.string(),
});
export type TConnectedAppContainer = z.infer<typeof ZConnectedAppContainer>;

export const ZConnectedAppFieldMapping = z.object({
  // see apps/web/lib/connected-apps/sources.ts for the id format
  sourceId: z.string().min(1),
  sourceLabel: z.string(),
  // only set for the "fixed value" source
  fixedValue: z.string().optional(),
  field: ZConnectedAppField,
});
export type TConnectedAppFieldMapping = z.infer<typeof ZConnectedAppFieldMapping>;

export const ZConnectedAppMapping = z.object({
  id: z.string().min(1),
  createdAt: z.date(),
  surveyId: z.string(),
  surveyName: z.string(),
  container: ZConnectedAppContainer.optional(),
  object: ZConnectedAppObject,
  fields: z.array(ZConnectedAppFieldMapping).min(1),
});
export type TConnectedAppMapping = z.infer<typeof ZConnectedAppMapping>;

export const ZConnectedAppConfig = z.object({
  key: ZConnectedAppCredential,
  data: z.array(ZConnectedAppMapping),
});
export type TConnectedAppConfig = z.infer<typeof ZConnectedAppConfig>;

export const ZConnectedAppIntegration = ZIntegrationBase.extend({
  type: ZConnectedAppType,
  config: ZConnectedAppConfig,
});
export type TConnectedAppIntegration = z.infer<typeof ZConnectedAppIntegration>;

export const ZConnectedAppDeliveryStatus = z.enum(["pending", "success", "failed"]);

export const ZConnectedAppDelivery = z.object({
  id: z.string(),
  updatedAt: z.date(),
  mappingId: z.string(),
  surveyId: z.string(),
  responseId: z.string(),
  status: ZConnectedAppDeliveryStatus,
  message: z.string().nullable(),
  recordId: z.string().nullable(),
  attempts: z.number(),
});
export type TConnectedAppDelivery = z.infer<typeof ZConnectedAppDelivery>;
