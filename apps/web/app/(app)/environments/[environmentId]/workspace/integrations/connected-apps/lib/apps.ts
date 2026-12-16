import { StaticImageData } from "next/image";
import { TConnectedAppType } from "@formbricks/types/integration/connected-app";
import GoogleSheetsLogo from "@/images/googleSheetsLogo.png";
import HubspotLogo from "@/images/hubspot-logo.svg";
import SalesforceLogo from "@/images/salesforce-logo.svg";
import ZohoLogo from "@/images/zoho-logo.svg";

interface ConnectedAppDetails {
  /** Brand name, therefore not translated */
  name: string;
  logo: StaticImageData;
  /** The user pastes a link to a file (e.g. a spreadsheet) before choosing where responses go */
  hasContainers?: boolean;
  /** Missing fields can be created from the mapping dialog */
  canCreateFields?: boolean;
}

export const connectedApps: Record<TConnectedAppType, ConnectedAppDetails> = {
  salesforce: { name: "Salesforce", logo: SalesforceLogo },
  googleSheets: {
    name: "Google Sheets",
    logo: GoogleSheetsLogo,
    hasContainers: true,
    canCreateFields: true,
  },
  hubspot: { name: "HubSpot", logo: HubspotLogo },
  zoho: { name: "Zoho CRM", logo: ZohoLogo },
};
