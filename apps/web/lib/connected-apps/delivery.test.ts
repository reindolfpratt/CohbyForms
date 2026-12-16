import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { prisma } from "@formbricks/database";
import { TConnectedAppField, TConnectedAppIntegration } from "@formbricks/types/integration/connected-app";
import { TResponse } from "@formbricks/types/responses";
import { TSurvey } from "@formbricks/types/surveys/types";
import { getResponse } from "@/lib/response/service";
import { getSurvey } from "@/lib/survey/service";
import { buildValues, deliverToConnectedApps, retryDelivery } from "./delivery";
import { connectedAppAdapters } from "./registry";
import { getConnectedApp } from "./service";

vi.mock("@formbricks/database", () => ({
  prisma: {
    integrationDelivery: {
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
  },
}));
vi.mock("@/lib/response/service", () => ({ getResponse: vi.fn() }));
vi.mock("@/lib/survey/service", () => ({ getSurvey: vi.fn() }));
vi.mock("./service", () => ({
  getConnectedApp: vi.fn(),
  getToolContext: () => ({ userId: "u", connectedAccountId: "ca" }),
  isConnectedAppIntegration: (integration: any) => integration.config.key.provider === "composio",
}));
vi.mock("./registry", () => ({ connectedAppAdapters: { salesforce: { createRecord: vi.fn() } } }));

const field = (id: string, extra: Partial<TConnectedAppField> = {}): TConnectedAppField => ({
  id,
  label: id,
  type: "text",
  required: false,
  ...extra,
});
const mapping = {
  id: "m1",
  createdAt: new Date(),
  surveyId: "s1",
  surveyName: "Survey",
  object: { id: "Lead", label: "Lead", group: "common" as const },
  fields: [
    { sourceId: "hidden:name", sourceLabel: "Name", field: field("LastName", { required: true }) },
    { sourceId: "hidden:budget", sourceLabel: "Budget", field: field("Budget", { type: "number" }) },
    { sourceId: "fixed", sourceLabel: "Fixed", fixedValue: "Website", field: field("Company") },
  ],
};
const integration: TConnectedAppIntegration = {
  id: "i1",
  environmentId: "env1",
  type: "salesforce",
  config: { key: { provider: "composio", connectedAccountId: "ca", connectedAt: "" }, data: [mapping] },
};
const survey = {
  id: "s1",
  name: "Survey",
  blocks: [],
  variables: [],
  hiddenFields: {},
} as unknown as TSurvey;
const getTestResponse = (data: TResponse["data"]) =>
  ({ id: "r1", data, variables: {}, meta: {}, createdAt: new Date() }) as unknown as TResponse;
const response = getTestResponse({ name: "Mensah", budget: "500" });

const db = vi.mocked(prisma.integrationDelivery);
const createRecord = vi.mocked(connectedAppAdapters.salesforce.createRecord);

beforeEach(() => {
  vi.resetAllMocks();
  db.create.mockResolvedValue({ id: "d1" } as never);
  createRecord.mockResolvedValue("00Q1");
});

describe("buildValues", () => {
  test("leaves out what doesn't fit and says so", () => {
    const result = buildValues(mapping, survey, getTestResponse({ name: "Mensah", budget: "a lot" }));
    expect(result.values.map(({ field: { id }, value }) => [id, value])).toEqual([
      ["LastName", "Mensah"],
      ["Company", "Website"],
    ]);
    expect(result.warnings).toEqual([expect.stringContaining("Budget")]);
  });

  test("fails without a required value", () => {
    expect(() => buildValues(mapping, survey, getTestResponse({ budget: "5" }))).toThrow(
      '"LastName" is required'
    );
  });
});

describe("deliverToConnectedApps", () => {
  test("creates the record and stores the result", async () => {
    await deliverToConnectedApps([integration], response, survey);
    expect(createRecord).toHaveBeenCalledWith(expect.anything(), mapping, [
      expect.objectContaining({ value: "Mensah" }),
      expect.objectContaining({ value: 500 }),
      expect.objectContaining({ value: "Website" }),
    ]);
    expect(db.update).toHaveBeenCalledWith({
      where: { id: "d1" },
      data: { status: "success", recordId: "00Q1", message: null },
    });
  });

  test("ignores other surveys and integrations that don't use Composio", async () => {
    const other = { ...integration, config: { key: { access_token: "x" }, data: [mapping] } };
    await deliverToConnectedApps([integration], response, { ...survey, id: "s2" });
    await deliverToConnectedApps([other as never], response, survey);
    expect(db.create).not.toHaveBeenCalled();
  });

  test("never sends the same response twice", async () => {
    db.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("duplicate", { code: "P2002", clientVersion: "6" })
    );
    await deliverToConnectedApps([integration], response, survey);
    expect(createRecord).not.toHaveBeenCalled();
  });

  test("stores why a delivery failed and doesn't throw", async () => {
    createRecord.mockRejectedValue(new Error('[{"message":"Session expired"}]'));
    await deliverToConnectedApps([integration], response, survey);
    expect(db.update).toHaveBeenCalledWith({
      where: { id: "d1" },
      data: { status: "failed", message: "Session expired" },
    });

    db.create.mockRejectedValue(new Error("database down"));
    await expect(deliverToConnectedApps([integration], response, survey)).resolves.toBeUndefined();
  });
});

describe("retryDelivery", () => {
  beforeEach(() => {
    vi.mocked(getConnectedApp).mockResolvedValue(integration);
    vi.mocked(getSurvey).mockResolvedValue(survey);
    vi.mocked(getResponse).mockResolvedValue(response);
    db.findFirst.mockResolvedValue({ id: "d1", mappingId: "m1", surveyId: "s1", responseId: "r1" } as never);
    db.updateMany.mockResolvedValue({ count: 1 });
  });

  test("sends the response again, looking only at deliveries of this integration", async () => {
    await retryDelivery("env1", "salesforce", "d1");
    expect(db.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "d1", integrationId: "i1" } })
    );
    expect(createRecord).toHaveBeenCalledTimes(1);
  });

  test("does nothing if it was already sent or another request is at it", async () => {
    db.updateMany.mockResolvedValue({ count: 0 });
    await expect(retryDelivery("env1", "salesforce", "d1")).rejects.toThrow("already sent");
    expect(createRecord).not.toHaveBeenCalled();
  });

  test("fails for a delivery of another environment or a deleted mapping", async () => {
    db.findFirst.mockResolvedValueOnce(null);
    await expect(retryDelivery("env1", "salesforce", "d2")).rejects.toThrow();
    db.findFirst.mockResolvedValueOnce({ id: "d1", mappingId: "gone" } as never);
    await expect(retryDelivery("env1", "salesforce", "d1")).rejects.toThrow("mapping");
    expect(createRecord).not.toHaveBeenCalled();
  });
});
