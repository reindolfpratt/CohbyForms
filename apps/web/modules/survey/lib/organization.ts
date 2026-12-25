import { Organization, Prisma } from "@prisma/client";
import { cache as reactCache } from "react";
import { prisma } from "@formbricks/database";
import { DatabaseError, ResourceNotFoundError } from "@formbricks/types/errors";
import { isPaidPlan } from "@/lib/billing/plans";

export const getOrganizationIdFromEnvironmentId = reactCache(
  async (environmentId: string): Promise<string> => {
    const organization = await prisma.organization.findFirst({
      where: {
        projects: {
          some: {
            environments: {
              some: { id: environmentId },
            },
          },
        },
      },
      select: {
        id: true,
      },
    });

    if (!organization) {
      throw new ResourceNotFoundError("Organization", null);
    }

    return organization.id;
  }
);

/**
 * The AI settings of an organization. `isAIEnabled` is only true on a paid plan with the switch turned on.
 * The keys in `aiConfig` are encrypted. Never pass `aiConfig` to a client component.
 */
export const getOrganizationAIKeys = reactCache(
  async (
    organizationId: string
  ): Promise<Pick<Organization, "isAIEnabled" | "billing" | "aiConfig"> | null> => {
    try {
      const organization = await prisma.organization.findUnique({
        where: {
          id: organizationId,
        },
        select: {
          isAIEnabled: true,
          billing: true,
          aiConfig: true,
        },
      });

      if (!organization) return null;

      return {
        ...organization,
        isAIEnabled: organization.isAIEnabled && isPaidPlan(organization.billing.plan),
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        throw new DatabaseError(error.message);
      }

      throw error;
    }
  }
);

/** Whether "Build with AI" can be offered: paid plan, switched on and at least one key saved */
export const getIsAIBuilderAvailable = async (organizationId: string): Promise<boolean> => {
  const organization = await getOrganizationAIKeys(organizationId);
  return Boolean(organization?.isAIEnabled && organization.aiConfig?.providers?.length);
};
