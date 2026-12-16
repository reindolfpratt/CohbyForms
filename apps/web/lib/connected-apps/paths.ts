import { TConnectedAppType } from "@formbricks/types/integration/connected-app";

/** Last part of the URL of each app's page: /environments/:id/workspace/integrations/:path */
export const connectedAppPaths: Record<TConnectedAppType, string> = {
  salesforce: "salesforce",
  googleSheets: "google-sheets",
  hubspot: "hubspot",
  zoho: "zoho",
};
