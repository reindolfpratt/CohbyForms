import "server-only";
import { TConnectedAppType } from "@formbricks/types/integration/connected-app";
import { googleSheetsAdapter } from "./adapters/google-sheets";
import { hubspotAdapter } from "./adapters/hubspot";
import { salesforceAdapter } from "./adapters/salesforce";
import { zohoAdapter } from "./adapters/zoho";
import { ConnectedAppAdapter } from "./types";

export const connectedAppAdapters: Record<TConnectedAppType, ConnectedAppAdapter> = {
  salesforce: salesforceAdapter,
  googleSheets: googleSheetsAdapter,
  hubspot: hubspotAdapter,
  zoho: zohoAdapter,
};
