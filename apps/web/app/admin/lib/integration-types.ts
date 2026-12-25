/** The integrations a super admin can show or hide. The keys are used by the integrations page. */
export const ADMIN_INTEGRATION_TYPES = [
  "googleSheets",
  "notion",
  "airtable",
  "slack",
  "salesforce",
  "hubspot",
  "zoho",
  "zapier",
  "n8n",
  "make",
  "activepieces",
  "webhooks",
  "js", // Javascript SDK
] as const;

export type TAdminIntegrationType = (typeof ADMIN_INTEGRATION_TYPES)[number];
