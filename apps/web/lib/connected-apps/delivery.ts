import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@formbricks/database";
import { logger } from "@formbricks/logger";
import { InvalidInputError, ResourceNotFoundError } from "@formbricks/types/errors";
import { TIntegration } from "@formbricks/types/integration";
import {
  TConnectedAppDelivery,
  TConnectedAppIntegration,
  TConnectedAppMapping,
  TConnectedAppType,
} from "@formbricks/types/integration/connected-app";
import { TResponse } from "@formbricks/types/responses";
import { TSurvey } from "@formbricks/types/surveys/types";
import { getResponse } from "@/lib/response/service";
import { getSurvey } from "@/lib/survey/service";
import { convertValue } from "./convert";
import { getReadableError } from "./errors";
import { connectedAppAdapters } from "./registry";
import { getConnectedApp, getToolContext, isConnectedAppIntegration } from "./service";
import { getSourceValue } from "./sources";
import { TFieldAndValue } from "./types";

const DELIVERY_TIMEOUT_MS = 20_000;
// A delivery that is pending for longer than this was interrupted, e.g. by a restart
const STALE_AFTER_MS = 2 * 60 * 1000;
const DELIVERIES_SHOWN = 20;

const deliverySelect = {
  id: true,
  updatedAt: true,
  mappingId: true,
  surveyId: true,
  responseId: true,
  status: true,
  message: true,
  recordId: true,
  attempts: true,
} satisfies Prisma.IntegrationDeliverySelect;

export const buildValues = (
  mapping: TConnectedAppMapping,
  survey: TSurvey,
  response: TResponse
): { values: TFieldAndValue[]; warnings: string[] } => {
  const values: TFieldAndValue[] = [];
  const warnings: string[] = [];

  for (const { field, ...source } of mapping.fields) {
    const conversion = convertValue(getSourceValue(source, survey, response), field);
    if (conversion.value !== null) {
      values.push({ field, value: conversion.value });
      continue;
    }

    const warning = "warning" in conversion ? conversion.warning : undefined;
    if (field.required) {
      throw new Error(warning ?? `"${field.label}" is required, but the response has no answer for it.`);
    }
    if (warning) warnings.push(warning);
  }

  if (values.length === 0) {
    throw new Error("None of the mapped questions were answered.");
  }
  return { values, warnings };
};

const runDelivery = async (
  deliveryId: string,
  integration: TConnectedAppIntegration,
  mapping: TConnectedAppMapping,
  survey: TSurvey,
  response: TResponse
): Promise<void> => {
  try {
    const { values, warnings } = buildValues(mapping, survey, response);
    const recordId = await connectedAppAdapters[integration.type].createRecord(
      getToolContext(integration, DELIVERY_TIMEOUT_MS),
      mapping,
      values
    );
    await prisma.integrationDelivery.update({
      where: { id: deliveryId },
      data: { status: "success", recordId, message: warnings.length > 0 ? warnings.join(" ") : null },
    });
  } catch (error) {
    logger.error(
      { error, integrationId: integration.id, mappingId: mapping.id, responseId: response.id },
      `Error in ${integration.type} integration`
    );
    await prisma.integrationDelivery.update({
      where: { id: deliveryId },
      data: { status: "failed", message: getReadableError(error) },
    });
  }
};

/** Returns null if this response was already sent (or is being sent) for this mapping. */
const claimDelivery = async (
  integration: TConnectedAppIntegration,
  mapping: TConnectedAppMapping,
  response: TResponse
): Promise<string | null> => {
  try {
    const { id } = await prisma.integrationDelivery.create({
      data: {
        integrationId: integration.id,
        mappingId: mapping.id,
        surveyId: mapping.surveyId,
        responseId: response.id,
      },
      select: { id: true },
    });
    return id;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return null;
    throw error;
  }
};

/** Sends a finished response to every connected app that has a mapping for its survey. Never throws. */
export const deliverToConnectedApps = async (
  integrations: TIntegration[],
  response: TResponse,
  survey: TSurvey
): Promise<void> => {
  const deliveries = integrations.filter(isConnectedAppIntegration).flatMap((integration) =>
    integration.config.data
      .filter((mapping) => mapping.surveyId === survey.id)
      .map(async (mapping) => {
        const deliveryId = await claimDelivery(integration, mapping, response);
        if (deliveryId) await runDelivery(deliveryId, integration, mapping, survey, response);
      })
  );

  const results = await Promise.allSettled(deliveries);
  for (const result of results) {
    if (result.status === "rejected") {
      logger.error({ error: result.reason, responseId: response.id }, "Could not record a delivery");
    }
  }
};

export const getRecentDeliveries = async (integrationId: string): Promise<TConnectedAppDelivery[]> =>
  prisma.integrationDelivery.findMany({
    where: { integrationId },
    orderBy: { updatedAt: "desc" },
    take: DELIVERIES_SHOWN,
    select: deliverySelect,
  });

/** Sends a failed response again, using the mapping as it is now. */
export const retryDelivery = async (
  environmentId: string,
  type: TConnectedAppType,
  deliveryId: string
): Promise<TConnectedAppDelivery> => {
  const integration = await getConnectedApp(environmentId, type);
  const delivery = await prisma.integrationDelivery.findFirst({
    where: { id: deliveryId, integrationId: integration.id },
    select: deliverySelect,
  });
  if (!delivery) throw new ResourceNotFoundError("IntegrationDelivery", deliveryId);

  const mapping = integration.config.data.find(({ id }) => id === delivery.mappingId);
  if (!mapping) throw new InvalidInputError("The mapping of this response was deleted");

  const [survey, response] = await Promise.all([
    getSurvey(delivery.surveyId),
    getResponse(delivery.responseId),
  ]);
  if (!survey) throw new ResourceNotFoundError("Survey", delivery.surveyId);
  if (!response) throw new ResourceNotFoundError("Response", delivery.responseId);

  // Only one request can claim the retry, so clicking twice doesn't create two records
  const claimed = await prisma.integrationDelivery.updateMany({
    where: {
      id: delivery.id,
      OR: [
        { status: "failed" },
        { status: "pending", updatedAt: { lt: new Date(Date.now() - STALE_AFTER_MS) } },
      ],
    },
    data: { status: "pending", message: null, attempts: { increment: 1 } },
  });
  if (claimed.count === 0) throw new InvalidInputError("This response was already sent");

  await runDelivery(delivery.id, integration, mapping, survey, response);
  return prisma.integrationDelivery.findUniqueOrThrow({ where: { id: delivery.id }, select: deliverySelect });
};
