import { google } from "googleapis";
import { getServerSession } from "next-auth";
import { responses } from "@/app/lib/api/response";
import { checkConnectedAppAccess } from "@/lib/connected-apps/access";
import {
  GOOGLE_SHEETS_CLIENT_ID,
  GOOGLE_SHEETS_CLIENT_SECRET,
  GOOGLE_SHEETS_REDIRECT_URL,
  WEBAPP_URL,
} from "@/lib/constants";
import { verifyGoogleSheetsState } from "@/lib/googleSheet/state";
import { createOrUpdateIntegration } from "@/lib/integration/service";
import { authOptions } from "@/modules/auth/lib/authOptions";

export const GET = async (req: Request) => {
  const url = req.url;
  const queryParams = new URLSearchParams(url.split("?")[1]); // Split the URL and get the query parameters
  const code = queryParams.get("code");

  const session = await getServerSession(authOptions);
  if (!session) {
    return responses.notAuthenticatedResponse();
  }

  const environmentId = verifyGoogleSheetsState(queryParams.get("state") ?? "", session.user.id);
  if (!environmentId) {
    return responses.badRequestResponse("This link is invalid or has expired. Please connect again.");
  }

  // The user may have lost access since starting the connection
  try {
    await checkConnectedAppAccess(session.user.id, environmentId);
  } catch {
    return responses.unauthorizedResponse();
  }

  const pageUrl = `${WEBAPP_URL}/environments/${environmentId}/workspace/integrations/google-sheets`;

  // There is no code if the user declined at Google. Saving that would erase an existing connection.
  if (!code) {
    return Response.redirect(`${pageUrl}?error=connection_failed`);
  }

  const client_id = GOOGLE_SHEETS_CLIENT_ID;
  const client_secret = GOOGLE_SHEETS_CLIENT_SECRET;
  const redirect_uri = GOOGLE_SHEETS_REDIRECT_URL;
  if (!client_id) return responses.internalServerErrorResponse("Google client id is missing");
  if (!client_secret) return responses.internalServerErrorResponse("Google client secret is missing");
  if (!redirect_uri) return responses.internalServerErrorResponse("Google redirect url is missing");
  const oAuth2Client = new google.auth.OAuth2(client_id, client_secret, redirect_uri);

  const token = await oAuth2Client.getToken(code);
  const key = token.res?.data;

  // Set credentials using the provided token
  oAuth2Client.setCredentials({
    access_token: key.access_token,
  });

  // Fetch user's email
  const oauth2 = google.oauth2({
    auth: oAuth2Client,
    version: "v2",
  });
  const userInfo = await oauth2.userinfo.get();
  const userEmail = userInfo.data.email;
  if (!userEmail) {
    return Response.redirect(`${pageUrl}?error=connection_failed`);
  }

  const googleSheetIntegration = {
    type: "googleSheets" as "googleSheets",
    environment: environmentId,
    config: {
      key,
      data: [],
      email: userEmail,
    },
  };

  const result = await createOrUpdateIntegration(environmentId, googleSheetIntegration);
  if (result) {
    return Response.redirect(pageUrl);
  }

  return responses.internalServerErrorResponse("Failed to create or update Google Sheets integration");
};
