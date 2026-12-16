import "server-only";
import { checkAuthorizationUpdated } from "@/lib/utils/action-client/action-client-middleware";
import { getOrganizationIdFromEnvironmentId, getProjectIdFromEnvironmentId } from "@/lib/utils/helper";

/** Throws unless the user may edit the integrations of the environment. Returns the organization id. */
export const checkConnectedAppAccess = async (userId: string, environmentId: string): Promise<string> => {
  const organizationId = await getOrganizationIdFromEnvironmentId(environmentId);

  await checkAuthorizationUpdated({
    userId,
    organizationId,
    access: [
      { type: "organization", roles: ["owner", "manager"] },
      {
        type: "projectTeam",
        minPermission: "readWrite",
        projectId: await getProjectIdFromEnvironmentId(environmentId),
      },
    ],
  });

  return organizationId;
};
