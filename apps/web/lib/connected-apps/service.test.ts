import { beforeEach, describe, expect, test, vi } from "vitest";
import { prisma } from "@formbricks/database";
import { TConnectedAppIntegration } from "@formbricks/types/integration/connected-app";
import {
  createConnectLink,
  deleteConnectedAccount,
  getOrCreateAuthConfig,
  isActiveAccountOfUser,
} from "@/lib/composio/client";
import { deleteIntegration, getIntegrationByType } from "@/lib/integration/service";
import { connectedAppAdapters } from "./registry";
import {
  completeConnection,
  deleteMapping,
  disconnect,
  isConnectedAppIntegration,
  saveMapping,
  startConnection,
} from "./service";

vi.mock("@formbricks/database", () => ({ prisma: { integration: { upsert: vi.fn() } } }));
vi.mock("@/lib/constants", () => ({ WEBAPP_URL: "https://forms.test", GOOGLE_SHEET_MESSAGE_LIMIT: 49995 }));
vi.mock("@/lib/cache", () => ({ cache: { withCache: (fn: () => unknown) => fn() } }));
vi.mock("@/lib/integration/service", () => ({ getIntegrationByType: vi.fn(), deleteIntegration: vi.fn() }));
vi.mock("@/lib/composio/client", () => ({
  createConnectLink: vi.fn(),
  deleteConnectedAccount: vi.fn(),
  getOrCreateAuthConfig: vi.fn(),
  isActiveAccountOfUser: vi.fn(),
}));
vi.mock("./registry", () => ({
  connectedAppAdapters: {
    salesforce: { toolkit: "salesforce", listObjects: vi.fn(), listFields: vi.fn() },
    googleSheets: {
      toolkit: "googlesheets",
      scopes: ["sheets"],
      listObjects: vi.fn(),
      listFields: vi.fn(),
      createFields: vi.fn(),
    },
  },
}));

const field = (id: string, required = false) => ({ id, label: id, type: "text" as const, required });
const lead = { id: "Lead", label: "Lead", group: "common" as const };
const savedMapping = {
  id: "m1",
  createdAt: new Date(),
  surveyId: "s1",
  surveyName: "Survey",
  object: lead,
  fields: [{ sourceId: "element:q1", sourceLabel: "Q1", field: field("LastName", true) }],
};
const integration: TConnectedAppIntegration = {
  id: "i1",
  environmentId: "env1",
  type: "salesforce",
  config: {
    key: { provider: "composio", connectedAccountId: "ca_old", connectedAt: "2026-12-16" },
    data: [savedMapping],
  },
};
const native = { ...integration, config: { key: { access_token: "x", refresh_token: "y" }, data: [] } };

const getSavedConfig = () => vi.mocked(prisma.integration.upsert).mock.calls[0][0].update.config as any;
const mockIntegration = (value: unknown) => vi.mocked(getIntegrationByType).mockResolvedValue(value as never);

beforeEach(() => {
  vi.resetAllMocks();
  mockIntegration(integration);
  vi.mocked(deleteConnectedAccount).mockResolvedValue(undefined);
  vi.mocked(connectedAppAdapters.salesforce.listObjects).mockResolvedValue([lead]);
  vi.mocked(connectedAppAdapters.salesforce.listFields).mockResolvedValue([
    field("LastName", true),
    field("Email"),
  ]);
});

test("isConnectedAppIntegration tells connections through Composio from older ones", () => {
  expect(isConnectedAppIntegration(integration)).toBe(true);
  expect(isConnectedAppIntegration(native as never)).toBe(false);
  expect(isConnectedAppIntegration({ ...integration, type: "slack" } as never)).toBe(false);
  expect(isConnectedAppIntegration(null)).toBe(false);
});

describe("connecting", () => {
  test("creates a link for the environment's own user", async () => {
    vi.mocked(getOrCreateAuthConfig).mockResolvedValue("ac_1");
    vi.mocked(createConnectLink).mockResolvedValue("https://connect.test");
    expect(await startConnection("env1", "salesforce")).toBe("https://connect.test");
    expect(createConnectLink).toHaveBeenCalledWith({
      authConfigId: "ac_1",
      userId: "cohbyforms-env-env1",
      callbackUrl: "https://forms.test/api/connected-apps/callback?environmentId=env1&app=salesforce",
    });
  });

  test("never replaces a Google Sheets connection made with our own Google app", async () => {
    mockIntegration({ ...native, type: "googleSheets" });
    await expect(startConnection("env1", "googleSheets")).rejects.toThrow("Remove the existing");
  });

  test("refuses an account that doesn't belong to the environment", async () => {
    vi.mocked(isActiveAccountOfUser).mockResolvedValue(false);
    await expect(completeConnection("env1", "salesforce", "ca_other")).rejects.toThrow("not active");
    expect(prisma.integration.upsert).not.toHaveBeenCalled();
  });

  test("reconnecting keeps the mappings and drops the old account without revoking the new one", async () => {
    vi.mocked(isActiveAccountOfUser).mockResolvedValue(true);
    await completeConnection("env1", "salesforce", "ca_new");
    expect(getSavedConfig().key.connectedAccountId).toBe("ca_new");
    expect(getSavedConfig().data).toEqual([savedMapping]);
    expect(deleteConnectedAccount).toHaveBeenCalledWith("ca_old", { revoke: false });
  });

  test("an unfinished connection of the previous Salesforce integration is replaced", async () => {
    mockIntegration(native);
    vi.mocked(isActiveAccountOfUser).mockResolvedValue(true);
    await completeConnection("env1", "salesforce", "ca_new");
    expect(getSavedConfig().data).toEqual([]);
    expect(deleteConnectedAccount).not.toHaveBeenCalled();
  });

  test("disconnecting revokes the access before forgetting the connection", async () => {
    expect(await disconnect("env1", "salesforce")).toBe("i1");
    expect(deleteConnectedAccount).toHaveBeenCalledWith("ca_old", { revoke: true });
    expect(deleteIntegration).toHaveBeenCalledWith("i1");

    vi.mocked(deleteIntegration).mockClear();
    vi.mocked(deleteConnectedAccount).mockRejectedValue(new Error("down"));
    await expect(disconnect("env1", "salesforce")).rejects.toThrow("down");
    expect(deleteIntegration).not.toHaveBeenCalled();
  });
});

describe("saveMapping", () => {
  const input = {
    surveyId: "s2",
    surveyName: "Other",
    objectId: "Lead",
    fields: [{ sourceId: "element:q1", sourceLabel: "Q1", fieldId: "LastName" }],
  };

  test("adds a mapping with the field definitions of the app", async () => {
    const { mapping } = await saveMapping("env1", "salesforce", input);
    expect(mapping).toMatchObject({ surveyId: "s2", object: lead });
    expect(mapping.fields[0].field).toEqual(field("LastName", true));
    expect(getSavedConfig().data).toHaveLength(2);
  });

  test("updates a mapping in place", async () => {
    const { mapping } = await saveMapping("env1", "salesforce", { ...input, mappingId: "m1" });
    expect(mapping.id).toBe("m1");
    expect(getSavedConfig().data).toEqual([mapping]);
  });

  test.each([
    ["an unknown object", { objectId: "Nope" }],
    ["an unknown mapping", { mappingId: "nope" }],
    ["a missing required field", { fields: [{ ...input.fields[0], fieldId: "Email" }] }],
    ["a field that is used twice", { fields: [input.fields[0], input.fields[0]] }],
    ["an unknown field", { fields: [...input.fields, { ...input.fields[0], fieldId: "Nope" }] }],
    [
      "new fields in an app that can't create them",
      { fields: [...input.fields, { sourceId: "x", sourceLabel: "x", newFieldLabel: "New" }] },
    ],
  ])("refuses %s", async (_, change) => {
    await expect(saveMapping("env1", "salesforce", { ...input, ...change })).rejects.toThrow();
    expect(prisma.integration.upsert).not.toHaveBeenCalled();
  });

  test("creates missing columns", async () => {
    mockIntegration({ ...integration, type: "googleSheets", config: { ...integration.config, data: [] } });
    const adapter = connectedAppAdapters.googleSheets;
    vi.mocked(adapter.listObjects).mockResolvedValue([{ id: "Tab", label: "Tab", group: "common" }]);
    vi.mocked(adapter.listFields).mockResolvedValue([field("Name")]);
    vi.mocked(adapter.createFields!).mockResolvedValue([field("Email")]);

    const { mapping } = await saveMapping("env1", "googleSheets", {
      ...input,
      objectId: "Tab",
      containerId: "sheet1",
      containerLabel: "Leads",
      fields: [
        { sourceId: "a", sourceLabel: "A", fieldId: "Name" },
        { sourceId: "b", sourceLabel: "B", newFieldLabel: " Email " },
      ],
    });
    expect(adapter.createFields).toHaveBeenCalledWith(expect.anything(), "Tab", ["Email"], "sheet1");
    expect(mapping.fields.map((item) => item.field.id)).toEqual(["Name", "Email"]);
    expect(mapping.container).toEqual({ id: "sheet1", label: "Leads" });
  });
});

test("deleteMapping only removes that mapping", async () => {
  await deleteMapping("env1", "salesforce", "m1");
  expect(getSavedConfig().data).toEqual([]);
});
