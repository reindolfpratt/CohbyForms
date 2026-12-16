import { redirect } from "next/navigation";
import { TConnectedAppType } from "@formbricks/types/integration/connected-app";
import { getSurveys } from "@/app/(app)/environments/[environmentId]/workspace/integrations/lib/surveys";
import { isComposioConfigured } from "@/lib/composio/client";
import { getRecentDeliveries } from "@/lib/connected-apps/delivery";
import { isConnectedAppIntegration } from "@/lib/connected-apps/service";
import { getIntegrationByType } from "@/lib/integration/service";
import { findMatchingLocale } from "@/lib/utils/locale";
import { getTranslate } from "@/lingodotdev/server";
import { getEnvironmentAuth } from "@/modules/environments/lib/utils";
import { GoBackButton } from "@/modules/ui/components/go-back-button";
import { PageContentWrapper } from "@/modules/ui/components/page-content-wrapper";
import { PageHeader } from "@/modules/ui/components/page-header";
import { connectedApps } from "../lib/apps";
import { ConnectedAppWrapper } from "./ConnectedAppWrapper";

interface ConnectedAppPageProps {
  environmentId: string;
  app: TConnectedAppType;
}

export const ConnectedAppPage = async ({ environmentId, app }: ConnectedAppPageProps) => {
  const t = await getTranslate();
  const { isReadOnly } = await getEnvironmentAuth(environmentId);
  if (isReadOnly) {
    return redirect("./");
  }

  const [surveys, savedIntegration, locale] = await Promise.all([
    getSurveys(environmentId),
    getIntegrationByType(environmentId, app),
    findMatchingLocale(),
  ]);
  const integration = isConnectedAppIntegration(savedIntegration) ? savedIntegration : null;
  const deliveries = integration ? await getRecentDeliveries(integration.id) : [];

  return (
    <PageContentWrapper>
      <GoBackButton url={`/environments/${environmentId}/workspace/integrations`} />
      <PageHeader
        pageTitle={t("environments.integrations.connected_apps.page_title", { app: connectedApps[app].name })}
      />
      <ConnectedAppWrapper
        app={app}
        environmentId={environmentId}
        isEnabled={isComposioConfigured}
        mappings={integration?.config.data ?? null}
        deliveries={deliveries}
        surveys={surveys}
        locale={locale}
      />
    </PageContentWrapper>
  );
};
