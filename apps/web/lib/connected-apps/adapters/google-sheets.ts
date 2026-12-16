import { InvalidInputError } from "@formbricks/types/errors";
import { TConnectedAppField } from "@formbricks/types/integration/connected-app";
import { ToolContext, executeTool } from "@/lib/composio/client";
import { GOOGLE_SHEET_MESSAGE_LIMIT } from "@/lib/constants";
import { ConnectedAppAdapter } from "../types";

const SPREADSHEET_URL_REGEX = /^https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/;

const quoteTab = (tab: string) => `'${tab.replace(/'/g, "''")}'`;

/** 0 -> A, 25 -> Z, 26 -> AA */
export const toColumnLetter = (index: number): string => {
  const letter = String.fromCharCode(65 + (index % 26));
  return index < 26 ? letter : toColumnLetter(Math.floor(index / 26) - 1) + letter;
};

const toField = (header: string): TConnectedAppField => ({
  id: header,
  label: header,
  type: "any",
  required: false,
  maxLength: GOOGLE_SHEET_MESSAGE_LIMIT,
});

const requireSpreadsheet = (spreadsheetId?: string): string => {
  if (!spreadsheetId) throw new InvalidInputError("No spreadsheet selected");
  return spreadsheetId;
};

const getSpreadsheet = (ctx: ToolContext, spreadsheetId: string) =>
  executeTool<{
    properties: { title: string };
    sheets: { properties: { title: string; sheetType?: string } }[];
  }>(ctx, "GOOGLESHEETS_GET_SPREADSHEET_INFO", { spreadsheet_id: spreadsheetId });

const getHeaders = async (ctx: ToolContext, spreadsheetId: string, tab: string): Promise<string[]> => {
  const { values } = await executeTool<{ values?: unknown[][] }>(ctx, "GOOGLESHEETS_VALUES_GET", {
    spreadsheet_id: spreadsheetId,
    range: `${quoteTab(tab)}!1:1`,
  });
  return (values?.[0] ?? []).map((header) => String(header ?? "").trim());
};

export const googleSheetsAdapter: ConnectedAppAdapter = {
  toolkit: "googlesheets",
  // Composio asks for access to all of Google Drive by default, we only need spreadsheets
  scopes: ["https://www.googleapis.com/auth/spreadsheets", "https://www.googleapis.com/auth/userinfo.email"],

  resolveContainer: async (ctx, input) => {
    const spreadsheetId = SPREADSHEET_URL_REGEX.exec(input.trim())?.[1];
    if (!spreadsheetId) throw new InvalidInputError("Please enter a valid Google Sheets link");

    const { properties } = await getSpreadsheet(ctx, spreadsheetId);
    return { id: spreadsheetId, label: properties.title };
  },

  listObjects: async (ctx, containerId) => {
    const { sheets } = await getSpreadsheet(ctx, requireSpreadsheet(containerId));
    return sheets
      .filter(({ properties }) => !properties.sheetType || properties.sheetType === "GRID")
      .map(({ properties }) => ({ id: properties.title, label: properties.title, group: "common" as const }));
  },

  listFields: async (ctx, objectId, containerId) => {
    const headers = await getHeaders(ctx, requireSpreadsheet(containerId), objectId);
    if (headers.length > 0 && !headers[0]) {
      throw new InvalidInputError("The first column of this tab needs a heading in row 1");
    }
    return [...new Set(headers.filter(Boolean))].map(toField);
  },

  createFields: async (ctx, objectId, labels, containerId) => {
    const spreadsheetId = requireSpreadsheet(containerId);
    const headers = await getHeaders(ctx, spreadsheetId, objectId);
    const missingLabels = labels.filter((label) => !headers.includes(label));

    if (missingLabels.length > 0) {
      const firstColumn = toColumnLetter(headers.length);
      const lastColumn = toColumnLetter(headers.length + missingLabels.length - 1);
      await executeTool(ctx, "GOOGLESHEETS_VALUES_UPDATE", {
        spreadsheet_id: spreadsheetId,
        range: `${quoteTab(objectId)}!${firstColumn}1:${lastColumn}1`,
        value_input_option: "RAW",
        values: [missingLabels],
      });
    }
    return labels.map(toField);
  },

  createRecord: async (ctx, mapping, values) => {
    const spreadsheetId = requireSpreadsheet(mapping.container?.id);
    const tab = mapping.object.id;

    // Look the columns up by name every time, so that moving or adding columns never mixes up the data
    const headers = await getHeaders(ctx, spreadsheetId, tab);
    const missingField = values.find(({ field }) => !headers.includes(field.id))?.field;
    if (missingField) {
      throw new InvalidInputError(`The column "${missingField.label}" no longer exists in "${tab}"`);
    }

    const row = headers.map((header, idx) => {
      if (headers.indexOf(header) !== idx) return null;
      const value = values.find(({ field }) => field.id === header)?.value ?? null;
      return Array.isArray(value) ? value.join("; ") : value;
    });

    const { updates } = await executeTool<{ updates?: { updatedRange?: string } }>(
      ctx,
      "GOOGLESHEETS_SPREADSHEETS_VALUES_APPEND",
      {
        spreadsheetId,
        range: `${quoteTab(tab)}!A1`,
        // RAW prevents answers such as "=IMPORTDATA(...)" from being run as formulas
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        values: [row],
      }
    );
    return updates?.updatedRange ?? null;
  },
};
