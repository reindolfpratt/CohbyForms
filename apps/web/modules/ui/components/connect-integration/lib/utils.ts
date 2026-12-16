import { TFunction } from "i18next";
import { TIntegrationType } from "@formbricks/types/integration";

export const getIntegrationDetails = (integrationType: TIntegrationType, t: TFunction) => {
  switch (integrationType) {
    case "googleSheets":
      return {
        text: t("environments.integrations.google_sheets.google_sheets_integration_description"),
        connectButtonLabel: t("environments.integrations.google_sheets.connect_with_google_sheets"),
        notConfiguredText: t(
          "environments.integrations.google_sheets.google_sheet_integration_is_not_configured"
        ),
      };
    case "airtable":
      return {
        text: t("environments.integrations.airtable.airtable_integration_description"),
        connectButtonLabel: t("environments.integrations.airtable.connect_with_airtable"),
        notConfiguredText: t("environments.integrations.airtable.airtable_integration_is_not_configured"),
      };
    case "notion":
      return {
        text: t("environments.integrations.notion.notion_integration_description"),
        connectButtonLabel: t("environments.integrations.notion.connect_with_notion"),
        notConfiguredText: t("environments.integrations.notion.notion_integration_is_not_configured"),
      };
    case "slack":
      return {
        text: t("environments.integrations.slack.slack_integration_description"),
        connectButtonLabel: t("environments.integrations.slack.connect_with_slack"),
        notConfiguredText: t("environments.integrations.slack.slack_integration_is_not_configured"),
      };
    case "salesforce":
      return {
        text: t("environments.integrations.salesforce.salesforce_integration_description"),
        connectButtonLabel: t("environments.integrations.salesforce.connect_with_salesforce"),
        notConfiguredText: t("environments.integrations.salesforce.salesforce_integration_is_not_configured"),
      };
    case "hubspot":
      return {
        text: t("environments.integrations.hubspot.hubspot_integration_description"),
        connectButtonLabel: t("environments.integrations.hubspot.connect_with_hubspot"),
        notConfiguredText: t("environments.integrations.hubspot.hubspot_integration_is_not_configured"),
      };
    case "zoho":
      return {
        text: t("environments.integrations.zoho.zoho_integration_description"),
        connectButtonLabel: t("environments.integrations.zoho.connect_with_zoho"),
        notConfiguredText: t("environments.integrations.zoho.zoho_integration_is_not_configured"),
      };
    case "n8n":
      return {
        text: t("environments.integrations.n8n.n8n_integration_description"),
        connectButtonLabel: t("environments.integrations.n8n.connect_with_n8n"),
        notConfiguredText: t("environments.integrations.n8n.n8n_integration_is_not_configured"),
      };
  }
};
