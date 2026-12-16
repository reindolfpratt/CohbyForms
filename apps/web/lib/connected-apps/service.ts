import "server-only";
import { createId } from "@paralleldrive/cuid2";
import { createCacheKey } from "@formbricks/cache";
import { prisma } from "@formbricks/database";
import { logger } from "@formbricks/logger";
import { InvalidInputError, ResourceNotFoundError } from "@formbricks/types/errors";
import { TIntegration } from "@formbricks/types/integration";
import {
  TConnectedAppConfig,
  TConnectedAppContainer,
  TConnectedAppField,
  TConnectedAppFieldMapping,
  TConnectedAppIntegration,
  TConnectedAppMapping,
  TConnectedAppObject,
  TConnectedAppType,
  ZConnectedAppConfig,
  ZConnectedAppType,
} from "@formbricks/types/integration/connected-app";
import { cache } from "@/lib/cache";
import {
  ToolContext,
  createConnectLink,
  deleteConnectedAccount,
  getOrCreateAuthConfig,
  isActiveAccountOfUser,
} from "@/lib/composio/client";
import { WEBAPP_URL } from "@/lib/constants";
import { deleteIntegration, getIntegrationByType } from "@/lib/integration/service";
import { connectedAppAdapters } from "./registry";

const OBJECTS_CACHE_TTL_MS = 10 * 60 * 1000;

/** Each environment is its own user at Composio, so connections can't leak from one client to another. */
const getComposioUserId = (environmentId: string) => `cohbyforms-env-${environmentId}`;

export const isConnectedAppIntegration = (
  integration: TIntegration | null | undefined
): integration is TConnectedAppIntegration =>
  ZConnectedAppType.safeParse(integration?.type).success &&
  ZConnectedAppConfig.shape.key.safeParse(integration?.config.key).success;

export const getConnectedApp = async (
  environmentId: string,
  type: TConnectedAppType
): Promise<TConnectedAppIntegration> => {
  const integration = await getIntegrationByType(environmentId, type);
  if (!isConnectedAppIntegration(integration)) {
    throw new ResourceNotFoundError("Integration", type);
  }
  return integration;
};

export const getToolContext = (integration: TConnectedAppIntegration, timeoutMs?: number): ToolContext => ({
  userId: getComposioUserId(integration.environmentId),
  connectedAccountId: integration.config.key.connectedAccountId,
  timeoutMs,
});

const saveConfig = async (environmentId: string, type: TConnectedAppType, config: TConnectedAppConfig) => {
  await prisma.integration.upsert({
    where: { type_environmentId: { environmentId, type } },
    update: { config },
    create: { type, config, environment: { connect: { id: environmentId } } },
  });
};

/** Returns the URL at which the user signs in to the app. */
export const startConnection = async (environmentId: string, type: TConnectedAppType): Promise<string> => {
  const existing = await getIntegrationByType(environmentId, type);
  if (type === "googleSheets" && existing && !isConnectedAppIntegration(existing)) {
    throw new InvalidInputError("Remove the existing Google Sheets connection first");
  }

  const adapter = connectedAppAdapters[type];
  const authConfigId = await getOrCreateAuthConfig(adapter.toolkit, adapter.scopes);
  const callbackParams = new URLSearchParams({ environmentId, app: type });

  return createConnectLink({
    authConfigId,
    userId: getComposioUserId(environmentId),
    callbackUrl: `${WEBAPP_URL}/api/connected-apps/callback?${callbackParams.toString()}`,
  });
};

/** Stores the connection after the user signed in. Existing mappings are kept when reconnecting. */
export const completeConnection = async (
  environmentId: string,
  type: TConnectedAppType,
  connectedAccountId: string
): Promise<void> => {
  // The id comes from the URL, so make sure that it's an account of this very environment
  const isValid = await isActiveAccountOfUser({
    connectedAccountId,
    userId: getComposioUserId(environmentId),
    toolkit: connectedAppAdapters[type].toolkit,
  });
  if (!isValid) {
    throw new InvalidInputError("The connection is not active");
  }

  const existing = await getIntegrationByType(environmentId, type);
  const previous = isConnectedAppIntegration(existing) ? existing : null;

  await saveConfig(environmentId, type, {
    key: { provider: "composio", connectedAccountId, connectedAt: new Date().toISOString() },
    data: previous?.config.data ?? [],
  });

  const previousAccountId = previous?.config.key.connectedAccountId;
  if (previousAccountId && previousAccountId !== connectedAccountId) {
    // Not fatal, the old connection just isn't used anymore. It isn't revoked at the app, because apps such as
    // Google would then revoke the new connection of the same user as well.
    await deleteConnectedAccount(previousAccountId, { revoke: false }).catch((error: unknown) => {
      logger.warn({ error, environmentId, type }, "Could not delete the previous connected account");
    });
  }
};

/** Returns the id of the deleted integration. */
export const disconnect = async (environmentId: string, type: TConnectedAppType): Promise<string> => {
  const integration = await getConnectedApp(environmentId, type);
  await deleteConnectedAccount(integration.config.key.connectedAccountId, { revoke: true });
  await deleteIntegration(integration.id);
  return integration.id;
};

export const resolveContainer = async (
  environmentId: string,
  type: TConnectedAppType,
  input: string
): Promise<TConnectedAppContainer> => {
  const adapter = connectedAppAdapters[type];
  if (!adapter.resolveContainer) {
    throw new InvalidInputError(`${type} has no containers`);
  }
  return adapter.resolveContainer(getToolContext(await getConnectedApp(environmentId, type)), input);
};

export const getObjects = async (
  environmentId: string,
  type: TConnectedAppType,
  containerId?: string
): Promise<TConnectedAppObject[]> => {
  const integration = await getConnectedApp(environmentId, type);
  const load = () => connectedAppAdapters[type].listObjects(getToolContext(integration), containerId);

  // Tabs of a spreadsheet change often and are cheap to load, the objects of a CRM are neither
  if (containerId) return load();
  return cache.withCache(
    load,
    createCacheKey.custom("connected_app", integration.config.key.connectedAccountId, "objects"),
    OBJECTS_CACHE_TTL_MS
  );
};

export const getFields = async (
  environmentId: string,
  type: TConnectedAppType,
  objectId: string,
  containerId?: string
): Promise<TConnectedAppField[]> => {
  const integration = await getConnectedApp(environmentId, type);
  return connectedAppAdapters[type].listFields(getToolContext(integration), objectId, containerId);
};

export interface TMappingInput {
  mappingId?: string;
  surveyId: string;
  surveyName: string;
  containerId?: string;
  containerLabel?: string;
  objectId: string;
  fields: {
    sourceId: string;
    sourceLabel: string;
    fixedValue?: string;
    /** Either the id of an existing field or the label of a field to create */
    fieldId?: string;
    newFieldLabel?: string;
  }[];
}

const resolveFields = async (
  integration: TConnectedAppIntegration,
  input: TMappingInput
): Promise<TConnectedAppFieldMapping[]> => {
  const adapter = connectedAppAdapters[integration.type];
  const ctx = getToolContext(integration);

  // Read the fields again instead of trusting the types and options sent by the client
  const existingFields = await adapter.listFields(ctx, input.objectId, input.containerId);

  const newLabels = input.fields
    .map(({ newFieldLabel }) => newFieldLabel?.trim())
    .filter(Boolean) as string[];
  if (newLabels.length > 0 && !adapter.createFields) {
    throw new InvalidInputError("Fields can't be created in this app");
  }

  const mappedIds = input.fields.map(({ fieldId, newFieldLabel }) => fieldId ?? newFieldLabel?.trim());
  if (new Set(mappedIds).size !== mappedIds.length) {
    throw new InvalidInputError("Each field can only be mapped once");
  }

  const missingField = existingFields.find(({ id, required }) => required && !mappedIds.includes(id));
  if (missingField) {
    throw new InvalidInputError(`"${missingField.label}" is required and needs to be mapped`);
  }
  if (input.fields.some(({ fieldId }) => fieldId && !existingFields.some(({ id }) => id === fieldId))) {
    throw new InvalidInputError("One of the fields no longer exists");
  }

  const newFields =
    newLabels.length > 0 && adapter.createFields
      ? await adapter.createFields(ctx, input.objectId, newLabels, input.containerId)
      : [];
  const fieldsById = new Map([...existingFields, ...newFields].map((field) => [field.id, field]));

  return input.fields.map(({ sourceId, sourceLabel, fixedValue }, idx) => {
    const field = fieldsById.get(mappedIds[idx] ?? "");
    if (!field) throw new InvalidInputError("Every row needs a field");
    return { sourceId, sourceLabel, ...(fixedValue !== undefined && { fixedValue }), field };
  });
};

export const saveMapping = async (
  environmentId: string,
  type: TConnectedAppType,
  input: TMappingInput
): Promise<{ integrationId: string; mapping: TConnectedAppMapping }> => {
  const integration = await getConnectedApp(environmentId, type);
  const objects = await getObjects(environmentId, type, input.containerId);
  const object = objects.find(({ id }) => id === input.objectId);
  if (!object) throw new InvalidInputError("The selected object no longer exists");

  const existing = integration.config.data.find(({ id }) => id === input.mappingId);
  if (input.mappingId && !existing) throw new ResourceNotFoundError("Mapping", input.mappingId);

  const mapping: TConnectedAppMapping = {
    id: existing?.id ?? createId(),
    createdAt: new Date(),
    surveyId: input.surveyId,
    surveyName: input.surveyName,
    ...(input.containerId && {
      container: { id: input.containerId, label: input.containerLabel ?? input.containerId },
    }),
    object,
    fields: await resolveFields(integration, input),
  };

  await saveConfig(environmentId, type, {
    ...integration.config,
    data: existing
      ? integration.config.data.map((item) => (item.id === mapping.id ? mapping : item))
      : [...integration.config.data, mapping],
  });
  return { integrationId: integration.id, mapping };
};

/** Returns the id of the integration the mapping belonged to. */
export const deleteMapping = async (
  environmentId: string,
  type: TConnectedAppType,
  mappingId: string
): Promise<string> => {
  const integration = await getConnectedApp(environmentId, type);
  await saveConfig(environmentId, type, {
    ...integration.config,
    data: integration.config.data.filter(({ id }) => id !== mappingId),
  });
  return integration.id;
};
