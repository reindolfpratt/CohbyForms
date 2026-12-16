"use client";

import { PlusIcon, RefreshCcwIcon, Trash2Icon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  TConnectedAppDelivery,
  TConnectedAppMapping,
  TConnectedAppType,
} from "@formbricks/types/integration/connected-app";
import { TUserLocale } from "@formbricks/types/user";
import { timeSince } from "@/lib/time";
import { getFormattedErrorMessage } from "@/lib/utils/helper";
import { Button } from "@/modules/ui/components/button";
import { DeleteDialog } from "@/modules/ui/components/delete-dialog";
import { EmptyState } from "@/modules/ui/components/empty-state";
import { disconnectAction } from "../actions";
import { connectedApps } from "../lib/apps";
import { DeliveryList } from "./DeliveryList";

interface ManageConnectedAppProps {
  app: TConnectedAppType;
  environmentId: string;
  mappings: TConnectedAppMapping[];
  deliveries: TConnectedAppDelivery[];
  locale: TUserLocale;
  onReconnect: () => Promise<void>;
  onOpenMapping: (mapping: TConnectedAppMapping | null) => void;
}

export const ManageConnectedApp = ({
  app,
  environmentId,
  mappings,
  deliveries,
  locale,
  onReconnect,
  onOpenMapping,
}: ManageConnectedAppProps) => {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [isDisconnectOpen, setIsDisconnectOpen] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const { name } = connectedApps[app];

  useEffect(() => {
    if (searchParams?.get("error")) {
      toast.error(t("environments.integrations.connecting_integration_failed_please_try_again"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only show the error once
  }, []);

  const handleReconnect = async () => {
    setIsReconnecting(true);
    await onReconnect();
    setIsReconnecting(false);
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    const result = await disconnectAction({ environmentId, app });
    if (result?.data) {
      toast.success(t("environments.integrations.integration_removed_successfully"));
      setIsDisconnectOpen(false);
      router.refresh();
    } else {
      toast.error(getFormattedErrorMessage(result));
    }
    setIsDisconnecting(false);
  };

  return (
    <div className="mt-6 space-y-8">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <div className="mr-4 flex items-center">
          <span className="mr-2 h-4 w-4 rounded-full bg-green-600" />
          <span className="text-slate-500">
            {t("environments.integrations.connected_apps.connected_to", { app: name })}
          </span>
        </div>
        <Button variant="outline" onClick={handleReconnect} loading={isReconnecting}>
          <RefreshCcwIcon />
          {t("environments.integrations.connected_apps.reconnect")}
        </Button>
        <Button onClick={() => onOpenMapping(null)}>
          <PlusIcon />
          {t("environments.integrations.connected_apps.link_survey")}
        </Button>
      </div>

      {mappings.length === 0 ? (
        <EmptyState text={t("environments.integrations.connected_apps.no_mappings_yet")} />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white text-sm">
          <div className="grid grid-cols-4 gap-4 bg-slate-100 px-4 py-3 font-semibold text-slate-900">
            <div>{t("common.survey")}</div>
            <div>{t("environments.integrations.connected_apps.sent_to")}</div>
            <div>{t("environments.integrations.connected_apps.mapped_fields")}</div>
            <div>{t("common.updated_at")}</div>
          </div>
          {mappings.map((mapping) => (
            <button
              key={mapping.id}
              type="button"
              className="grid w-full grid-cols-4 gap-4 px-4 py-4 text-left hover:bg-slate-50"
              onClick={() => onOpenMapping(mapping)}>
              <div className="truncate">{mapping.surveyName}</div>
              <div className="truncate">
                {[mapping.container?.label, mapping.object.label].filter(Boolean).join(" / ")}
              </div>
              <div>{mapping.fields.length}</div>
              <div>{timeSince(mapping.createdAt.toString(), locale)}</div>
            </button>
          ))}
        </div>
      )}

      {deliveries.length > 0 && (
        <DeliveryList
          app={app}
          environmentId={environmentId}
          deliveries={deliveries}
          mappings={mappings}
          locale={locale}
        />
      )}

      <Button variant="ghost" onClick={() => setIsDisconnectOpen(true)}>
        <Trash2Icon />
        {t("environments.integrations.delete_integration")}
      </Button>
      <DeleteDialog
        open={isDisconnectOpen}
        setOpen={setIsDisconnectOpen}
        deleteWhat={t("environments.integrations.connected_apps.page_title", { app: name })}
        onDelete={handleDisconnect}
        text={t("environments.integrations.delete_integration_confirmation")}
        isDeleting={isDisconnecting}
      />
    </div>
  );
};
