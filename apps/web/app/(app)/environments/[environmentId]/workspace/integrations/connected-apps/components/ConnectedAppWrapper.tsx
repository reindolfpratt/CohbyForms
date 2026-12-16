"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import {
  TConnectedAppDelivery,
  TConnectedAppMapping,
  TConnectedAppType,
} from "@formbricks/types/integration/connected-app";
import { TSurvey } from "@formbricks/types/surveys/types";
import { TUserLocale } from "@formbricks/types/user";
import { getFormattedErrorMessage } from "@/lib/utils/helper";
import { ConnectIntegration } from "@/modules/ui/components/connect-integration";
import { startConnectionAction } from "../actions";
import { connectedApps } from "../lib/apps";
import { ManageConnectedApp } from "./ManageConnectedApp";
import { MappingDialog } from "./MappingDialog";

interface ConnectedAppWrapperProps {
  app: TConnectedAppType;
  environmentId: string;
  isEnabled: boolean;
  /** null if the app isn't connected */
  mappings: TConnectedAppMapping[] | null;
  deliveries: TConnectedAppDelivery[];
  surveys: TSurvey[];
  locale: TUserLocale;
}

export const ConnectedAppWrapper = ({
  app,
  environmentId,
  isEnabled,
  mappings,
  deliveries,
  surveys,
  locale,
}: ConnectedAppWrapperProps) => {
  const [dialog, setDialog] = useState<{ mapping: TConnectedAppMapping | null } | null>(null);

  const handleConnect = async () => {
    const result = await startConnectionAction({ environmentId, app });
    if (result?.data) {
      globalThis.location.assign(result.data);
    } else {
      toast.error(getFormattedErrorMessage(result));
    }
  };

  if (!mappings) {
    return (
      <ConnectIntegration
        isEnabled={isEnabled}
        integrationType={app}
        handleAuthorization={handleConnect}
        integrationLogoSrc={connectedApps[app].logo}
      />
    );
  }

  return (
    <>
      <ManageConnectedApp
        app={app}
        environmentId={environmentId}
        mappings={mappings}
        deliveries={deliveries}
        locale={locale}
        onReconnect={handleConnect}
        onOpenMapping={(mapping) => setDialog({ mapping })}
      />
      {dialog && (
        <MappingDialog
          app={app}
          environmentId={environmentId}
          surveys={surveys}
          mapping={dialog.mapping}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
};
