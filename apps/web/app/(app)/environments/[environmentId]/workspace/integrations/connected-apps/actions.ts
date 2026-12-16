"use server";

import { z } from "zod";
import { ZId } from "@formbricks/types/common";
import { OperationNotAllowedError, ResourceNotFoundError, UnknownError } from "@formbricks/types/errors";
import { TConnectedAppType, ZConnectedAppType } from "@formbricks/types/integration/connected-app";
import { ComposioError } from "@/lib/composio/client";
import { checkConnectedAppAccess } from "@/lib/connected-apps/access";
import { retryDelivery } from "@/lib/connected-apps/delivery";
import { getReadableError } from "@/lib/connected-apps/errors";
import {
  deleteMapping,
  disconnect,
  getFields,
  getObjects,
  resolveContainer,
  saveMapping,
  startConnection,
} from "@/lib/connected-apps/service";
import { getOrganization } from "@/lib/organization/service";
import { getSurvey } from "@/lib/survey/service";
import { authenticatedActionClient } from "@/lib/utils/action-client";
import { AuthenticatedActionClientCtx } from "@/lib/utils/action-client/types/context";
import { withAuditLogging } from "@/modules/ee/audit-logs/lib/handler";

const ZApp = z.object({ environmentId: ZId, app: ZConnectedAppType });

/** Shows the user why the connected app refused something, instead of a generic error */
const withReadableErrors = async <T>(fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof ComposioError) throw new UnknownError(getReadableError(error));
    throw error;
  }
};

export const startConnectionAction = authenticatedActionClient
  .schema(ZApp)
  .action(async ({ ctx, parsedInput }) => {
    const organizationId = await checkConnectedAppAccess(ctx.user.id, parsedInput.environmentId);

    const organization = await getOrganization(organizationId);
    if (!organization) throw new ResourceNotFoundError("Organization", organizationId);
    if (organization.billing.plan === "free") {
      throw new OperationNotAllowedError("Integrations are not part of the free plan");
    }

    return withReadableErrors(() => startConnection(parsedInput.environmentId, parsedInput.app));
  });

export const resolveContainerAction = authenticatedActionClient
  .schema(ZApp.extend({ input: z.string().min(1).max(2000) }))
  .action(async ({ ctx, parsedInput: { environmentId, app, input } }) => {
    await checkConnectedAppAccess(ctx.user.id, environmentId);
    return withReadableErrors(() => resolveContainer(environmentId, app, input));
  });

export const getObjectsAction = authenticatedActionClient
  .schema(ZApp.extend({ containerId: z.string().optional() }))
  .action(async ({ ctx, parsedInput: { environmentId, app, containerId } }) => {
    await checkConnectedAppAccess(ctx.user.id, environmentId);
    return withReadableErrors(() => getObjects(environmentId, app, containerId));
  });

export const getFieldsAction = authenticatedActionClient
  .schema(ZApp.extend({ objectId: z.string().min(1), containerId: z.string().optional() }))
  .action(async ({ ctx, parsedInput: { environmentId, app, objectId, containerId } }) => {
    await checkConnectedAppAccess(ctx.user.id, environmentId);
    return withReadableErrors(() => getFields(environmentId, app, objectId, containerId));
  });

const ZMappingInput = z.object({
  mappingId: z.string().optional(),
  surveyId: ZId,
  containerId: z.string().optional(),
  containerLabel: z.string().max(500).optional(),
  objectId: z.string().min(1),
  fields: z
    .array(
      z
        .object({
          sourceId: z.string().min(1).max(200),
          sourceLabel: z.string().max(1000),
          fixedValue: z.string().max(5000).optional(),
          fieldId: z.string().min(1).optional(),
          newFieldLabel: z.string().trim().min(1).max(500).optional(),
        })
        .refine(({ fieldId, newFieldLabel }) => Boolean(fieldId) !== Boolean(newFieldLabel), {
          message: "Either fieldId or newFieldLabel is needed",
        })
    )
    .min(1)
    .max(200),
});
export type TSaveMappingInput = z.infer<typeof ZMappingInput>;

export const saveMappingAction = authenticatedActionClient
  .schema(ZApp.extend({ mapping: ZMappingInput }))
  .action(
    withAuditLogging(
      "createdUpdated",
      "integration",
      async ({
        ctx,
        parsedInput,
      }: {
        ctx: AuthenticatedActionClientCtx;
        parsedInput: { environmentId: string; app: TConnectedAppType; mapping: TSaveMappingInput };
      }) => {
        const { environmentId, app, mapping } = parsedInput;
        ctx.auditLoggingCtx.organizationId = await checkConnectedAppAccess(ctx.user.id, environmentId);

        const survey = await getSurvey(mapping.surveyId);
        if (survey?.environmentId !== environmentId) {
          throw new ResourceNotFoundError("Survey", mapping.surveyId);
        }

        const result = await withReadableErrors(() =>
          saveMapping(environmentId, app, { ...mapping, surveyName: survey.name })
        );
        ctx.auditLoggingCtx.integrationId = result.integrationId;
        ctx.auditLoggingCtx.newObject = result.mapping;
        return result.mapping;
      }
    )
  );

export const deleteMappingAction = authenticatedActionClient
  .schema(ZApp.extend({ mappingId: z.string().min(1) }))
  .action(
    withAuditLogging(
      "deleted",
      "integration",
      async ({
        ctx,
        parsedInput: { environmentId, app, mappingId },
      }: {
        ctx: AuthenticatedActionClientCtx;
        parsedInput: { environmentId: string; app: TConnectedAppType; mappingId: string };
      }) => {
        ctx.auditLoggingCtx.organizationId = await checkConnectedAppAccess(ctx.user.id, environmentId);
        ctx.auditLoggingCtx.integrationId = await deleteMapping(environmentId, app, mappingId);
        return true;
      }
    )
  );

export const disconnectAction = authenticatedActionClient.schema(ZApp).action(
  withAuditLogging(
    "deleted",
    "integration",
    async ({
      ctx,
      parsedInput: { environmentId, app },
    }: {
      ctx: AuthenticatedActionClientCtx;
      parsedInput: { environmentId: string; app: TConnectedAppType };
    }) => {
      ctx.auditLoggingCtx.organizationId = await checkConnectedAppAccess(ctx.user.id, environmentId);
      ctx.auditLoggingCtx.integrationId = await withReadableErrors(() => disconnect(environmentId, app));
      return true;
    }
  )
);

export const retryDeliveryAction = authenticatedActionClient
  .schema(ZApp.extend({ deliveryId: ZId }))
  .action(async ({ ctx, parsedInput: { environmentId, app, deliveryId } }) => {
    await checkConnectedAppAccess(ctx.user.id, environmentId);
    return retryDelivery(environmentId, app, deliveryId);
  });
