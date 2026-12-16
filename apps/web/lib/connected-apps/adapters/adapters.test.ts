import { beforeEach, describe, expect, test, vi } from "vitest";
import { TConnectedAppField } from "@formbricks/types/integration/connected-app";
import { executeTool } from "@/lib/composio/client";
import { googleSheetsAdapter, toColumnLetter } from "./google-sheets";
import { hubspotAdapter } from "./hubspot";
import { salesforceAdapter } from "./salesforce";
import { zohoAdapter } from "./zoho";

vi.mock("@/lib/composio/client", () => ({ executeTool: vi.fn() }));
vi.mock("@/lib/constants", () => ({ GOOGLE_SHEET_MESSAGE_LIMIT: 49995 }));

const ctx = { userId: "u", connectedAccountId: "ca" };
const mockTool = vi.mocked(executeTool);
const field = (id: string, type: TConnectedAppField["type"] = "text"): TConnectedAppField => ({
  id,
  label: id,
  type,
  required: false,
});
const object = (id: string) => ({ object: { id, label: id, group: "common" as const } });

beforeEach(() => {
  mockTool.mockReset();
});

describe("salesforce", () => {
  // Shapes taken from a real org
  const sobject = {
    createable: true,
    deprecatedAndHidden: false,
    customSetting: false,
    layoutable: true,
    custom: false,
  };
  const baseField = {
    createable: true,
    nillable: true,
    defaultedOnCreate: false,
    length: 0,
    picklistValues: [],
  };

  test("loads all pages of objects and leaves out the ones that can't be used", async () => {
    mockTool.mockImplementation(async (_ctx, _slug, { page }) =>
      page === 1
        ? {
            pagination: { total_pages: 2 },
            sobjects: [
              { ...sobject, name: "Lead", label: "Lead" },
              { ...sobject, name: "LeadHistory", label: "History", createable: false },
            ],
          }
        : { sobjects: [{ ...sobject, name: "Enquiry__c", label: "Enquiry", custom: true }] }
    );
    expect(await salesforceAdapter.listObjects(ctx)).toEqual([
      { id: "Lead", label: "Lead", group: "common" },
      { id: "Enquiry__c", label: "Enquiry", group: "custom" },
    ]);
  });

  test("maps fields", async () => {
    mockTool.mockResolvedValue({
      fields: [
        { ...baseField, name: "LastName", label: "Last Name", type: "string", nillable: false, length: 80 },
        {
          ...baseField,
          name: "Status",
          label: "Status",
          type: "picklist",
          nillable: false,
          defaultedOnCreate: true,
          restrictedPicklist: true,
          picklistValues: [
            { active: true, label: "New", value: "New" },
            { active: false, label: "Old", value: "Old" },
          ],
        },
        { ...baseField, name: "Address", label: "Address", type: "address" },
        { ...baseField, name: "CreatedDate", label: "Created", type: "datetime", createable: false },
      ],
    });
    expect(await salesforceAdapter.listFields(ctx, "Lead")).toEqual([
      { id: "LastName", label: "Last Name", type: "text", required: true, maxLength: 80 },
      {
        id: "Status",
        label: "Status",
        type: "picklist",
        required: false,
        options: [{ value: "New", label: "New" }],
        restrictedOptions: true,
      },
    ]);
  });

  test("creates a record", async () => {
    mockTool.mockResolvedValue({ id: "00Q1", success: true, errors: [] });
    const id = await salesforceAdapter.createRecord(ctx, object("Lead"), [
      { field: field("LastName"), value: "Mensah" },
      { field: field("Topics__c", "multiPicklist"), value: ["a", "b"] },
    ]);
    expect(id).toBe("00Q1");
    expect(mockTool).toHaveBeenCalledWith(ctx, "SALESFORCE_CREATE_S_OBJECT_RECORD", {
      sobject_type: "Lead",
      fields: { LastName: "Mensah", Topics__c: "a;b" },
    });
  });

  test("reports why Salesforce refused a record", async () => {
    mockTool.mockResolvedValue({ success: false, errors: [{ message: "Duplicate" }] });
    await expect(salesforceAdapter.createRecord(ctx, object("Lead"), [])).rejects.toThrow("Duplicate");
  });
});

describe("hubspot", () => {
  const property = { groupName: "x", fieldType: "text", type: "string" };

  test("maps properties and leaves out read-only and hidden ones", async () => {
    mockTool.mockResolvedValue({
      results: [
        { ...property, name: "email", label: "Email" },
        { ...property, name: "agree", label: "Agree", type: "enumeration", fieldType: "booleancheckbox" },
        {
          ...property,
          name: "topics",
          label: "Topics",
          type: "enumeration",
          fieldType: "checkbox",
          options: [{ label: "A", value: "a" }],
        },
        {
          ...property,
          name: "hs_object_id",
          label: "ID",
          type: "number",
          modificationMetadata: { readOnlyValue: true },
        },
        { ...property, name: "secret", label: "Secret", hidden: true },
      ],
    });
    expect(await hubspotAdapter.listFields(ctx, "contacts")).toEqual([
      { id: "email", label: "Email", type: "email", required: false },
      { id: "agree", label: "Agree", type: "boolean", required: false },
      {
        id: "topics",
        label: "Topics",
        type: "multiPicklist",
        required: false,
        options: [{ label: "A", value: "a" }],
        restrictedOptions: true,
      },
    ]);
  });

  test("offers the pipeline stages of deals", async () => {
    mockTool.mockImplementation(async (_ctx, slug) =>
      slug === "HUBSPOT_RETRIEVE_ALL_PIPELINES_FOR_SPECIFIED_OBJECT_TYPE"
        ? { results: [{ id: "default", label: "Sales", stages: [{ id: "s1", label: "Booked" }] }] }
        : { results: [{ ...property, name: "dealstage", label: "Stage", type: "enumeration", options: [] }] }
    );
    expect(await hubspotAdapter.listFields(ctx, "deals")).toEqual([
      {
        id: "dealstage",
        label: "Stage",
        type: "picklist",
        required: true,
        options: [{ value: "s1", label: "Booked" }],
        restrictedOptions: true,
      },
    ]);
  });

  test("sends every value as a string", async () => {
    mockTool.mockResolvedValue({ id: "51" });
    await hubspotAdapter.createRecord(ctx, object("contacts"), [
      { field: field("email"), value: "a@b.co" },
      { field: field("agree", "boolean"), value: true },
      { field: field("score", "number"), value: 9 },
    ]);
    expect(mockTool).toHaveBeenCalledWith(ctx, "HUBSPOT_CREATE_CRM_OBJECT_WITH_PROPERTIES", {
      objectType: "contacts",
      associations: [],
      properties: { email: "a@b.co", agree: "true", score: "9" },
    });
  });
});

describe("zoho", () => {
  test("lists usable modules", async () => {
    mockTool.mockResolvedValue({
      modules: [
        { api_name: "Leads", plural_label: "Leads", api_supported: true, creatable: true, status: "visible" },
        { api_name: "CustomModule1", plural_label: "Visits", generated_type: "custom" },
        { api_name: "Home", plural_label: "Home", api_supported: false },
        { api_name: "Old", plural_label: "Old", status: "user_hidden" },
      ],
    });
    expect(await zohoAdapter.listObjects(ctx)).toEqual([
      { id: "Leads", label: "Leads", group: "common" },
      { id: "CustomModule1", label: "Visits", group: "custom" },
    ]);
  });

  test("maps fields", async () => {
    mockTool.mockResolvedValue({
      fields: [
        {
          api_name: "Last_Name",
          field_label: "Last Name",
          data_type: "text",
          length: 80,
          system_mandatory: true,
        },
        { api_name: "Owner", field_label: "Owner", data_type: "ownerlookup" },
        { api_name: "Created_Time", data_type: "datetime", operation_type: { api_create: false } },
        {
          api_name: "Lead_Source",
          field_label: "Lead Source",
          data_type: "picklist",
          pick_list_values: [
            { display_value: "-None-", actual_value: "-None-" },
            { display_value: "Web", actual_value: "Web" },
          ],
        },
      ],
    });
    expect(await zohoAdapter.listFields(ctx, "Leads")).toEqual([
      { id: "Last_Name", label: "Last Name", type: "text", required: true, maxLength: 80 },
      {
        id: "Lead_Source",
        label: "Lead Source",
        type: "picklist",
        required: false,
        options: [{ value: "Web", label: "Web" }],
      },
    ]);
  });

  test("creates a record and reports a rejected one", async () => {
    mockTool.mockResolvedValueOnce({ data: [{ status: "success", message: "", details: { id: "77" } }] });
    const values = [{ field: field("When", "datetime"), value: "2026-12-16T10:00:00.000Z" }];
    expect(await zohoAdapter.createRecord(ctx, object("Leads"), values)).toBe("77");
    expect(mockTool).toHaveBeenCalledWith(ctx, "ZOHO_CREATE_ZOHO_RECORD", {
      module_api_name: "Leads",
      data: [{ When: "2026-12-16T10:00:00+00:00" }],
    });

    mockTool.mockResolvedValueOnce({ data: [{ status: "error", message: "required field not found" }] });
    await expect(zohoAdapter.createRecord(ctx, object("Leads"), values)).rejects.toThrow(
      "required field not found"
    );
  });
});

describe("google sheets", () => {
  const container = { id: "sheet1", label: "Leads" };

  test.each([
    [0, "A"],
    [25, "Z"],
    [26, "AA"],
    [701, "ZZ"],
    [702, "AAA"],
  ])("column %i is %s", (index, letter) => {
    expect(toColumnLetter(index)).toBe(letter);
  });

  test("opens a spreadsheet by link only", async () => {
    mockTool.mockResolvedValue({ properties: { title: "Leads" }, sheets: [] });
    const link = "https://docs.google.com/spreadsheets/d/abc-123_X/edit#gid=0";
    expect(await googleSheetsAdapter.resolveContainer?.(ctx, link)).toEqual({
      id: "abc-123_X",
      label: "Leads",
    });
    await expect(googleSheetsAdapter.resolveContainer?.(ctx, "https://evil.test/d/abc")).rejects.toThrow();
  });

  test("puts values under the right heading, wherever the columns are", async () => {
    mockTool
      .mockResolvedValueOnce({ values: [["Date", "Email", "", "Name"]] })
      .mockResolvedValueOnce({ updates: { updatedRange: "'It''s'!A2:D2" } });
    const result = await googleSheetsAdapter.createRecord(ctx, { ...object("It's"), container }, [
      { field: field("Name", "any"), value: "Ama" },
      { field: field("Email", "any"), value: "=HYPERLINK()" },
    ]);
    expect(result).toBe("'It''s'!A2:D2");
    expect(mockTool).toHaveBeenLastCalledWith(
      ctx,
      "GOOGLESHEETS_SPREADSHEETS_VALUES_APPEND",
      expect.objectContaining({
        range: "'It''s'!A1",
        valueInputOption: "RAW",
        values: [[null, "=HYPERLINK()", null, "Ama"]],
      })
    );
  });

  test("fails instead of writing to the wrong column when a heading is gone", async () => {
    mockTool.mockResolvedValueOnce({ values: [["Date"]] });
    await expect(
      googleSheetsAdapter.createRecord(ctx, { ...object("Tab"), container }, [
        { field: field("Name", "any"), value: "Ama" },
      ])
    ).rejects.toThrow('The column "Name" no longer exists');
    expect(mockTool).toHaveBeenCalledTimes(1);
  });

  test("only adds headings that don't exist yet", async () => {
    mockTool.mockResolvedValueOnce({ values: [["Name"]] }).mockResolvedValueOnce({});
    const fields = await googleSheetsAdapter.createFields?.(ctx, "Tab", ["Name", "Email", "Phone"], "sheet1");
    expect(fields?.map(({ id }) => id)).toEqual(["Name", "Email", "Phone"]);
    expect(mockTool).toHaveBeenLastCalledWith(
      ctx,
      "GOOGLESHEETS_VALUES_UPDATE",
      expect.objectContaining({ range: "'Tab'!B1:C1", values: [["Email", "Phone"]] })
    );
  });
});
