import { getServerSession } from "next-auth";
import { NextRequest } from "next/server";
import { logger } from "@formbricks/logger";
import { ZId } from "@formbricks/types/common";
import { ZConnectedAppType } from "@formbricks/types/integration/connected-app";
import { responses } from "@/app/lib/api/response";
import { checkConnectedAppAccess } from "@/lib/connected-apps/access";
import { connectedAppPaths } from "@/lib/connected-apps/paths";
import { completeConnection } from "@/lib/connected-apps/service";
import { WEBAPP_URL } from "@/lib/constants";
import { authOptions } from "@/modules/auth/lib/authOptions";

export const GET = async (req: NextRequest) => {
  const params = req.nextUrl.searchParams;
  const environmentId = ZId.safeParse(params.get("environmentId"));
  const app = ZConnectedAppType.safeParse(params.get("app"));
  if (!environmentId.success || !app.success) {
    return responses.badRequestResponse("Invalid environmentId or app");
  }

  const session = await getServerSession(authOptions);
  if (!session) return responses.notAuthenticatedResponse();

  try {
    await checkConnectedAppAccess(session.user.id, environmentId.data);
  } catch {
    return responses.unauthorizedResponse();
  }

  const pageUrl = `${WEBAPP_URL}/environments/${environmentId.data}/workspace/integrations/${connectedAppPaths[app.data]}`;
  const connectedAccountId = params.get("connected_account_id");
  if (!connectedAccountId || params.get("status") === "failed") {
    return Response.redirect(`${pageUrl}?error=connection_failed`);
  }

  try {
    await completeConnection(environmentId.data, app.data, connectedAccountId);
    return Response.redirect(pageUrl);
  } catch (error) {
    logger.error(
      { error, app: app.data, environmentId: environmentId.data },
      "Could not complete connection"
    );
    return Response.redirect(`${pageUrl}?error=connection_failed`);
  }
};
