"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { Badge } from "@/modules/ui/components/badge";
import { Button } from "@/modules/ui/components/button";
import { retryDeliveryAction } from "../actions";

interface DeliveryListProps {
  app: TConnectedAppType;
  environmentId: string;
  deliveries: TConnectedAppDelivery[];
  mappings: TConnectedAppMapping[];
  locale: TUserLocale;
}

export const DeliveryList = ({ app, environmentId, deliveries, mappings, locale }: DeliveryListProps) => {
  const { t } = useTranslation();
  const router = useRouter();
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const badges = {
    pending: <Badge size="tiny" type="gray" text={t("environments.integrations.connected_apps.pending")} />,
    success: <Badge size="tiny" type="success" text={t("environments.integrations.connected_apps.sent")} />,
    failed: <Badge size="tiny" type="error" text={t("environments.integrations.connected_apps.failed")} />,
  };

  const handleRetry = async (deliveryId: string) => {
    setRetryingId(deliveryId);
    const result = await retryDeliveryAction({ environmentId, app, deliveryId });
    if (!result?.data) {
      toast.error(getFormattedErrorMessage(result));
    } else if (result.data.status === "success") {
      toast.success(t("environments.integrations.connected_apps.response_sent"));
    } else {
      toast.error(result.data.message ?? t("environments.integrations.connected_apps.failed"));
    }
    router.refresh();
    setRetryingId(null);
  };

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-slate-900">
        {t("environments.integrations.connected_apps.recent_responses")}
      </h2>
      <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white text-sm">
        {deliveries.map((delivery) => {
          const mapping = mappings.find(({ id }) => id === delivery.mappingId);
          return (
            <li key={delivery.id} className="flex items-center gap-4 px-4 py-3">
              <div className="w-20 shrink-0">{badges[delivery.status]}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-slate-900">{mapping?.surveyName ?? delivery.responseId}</p>
                {delivery.message && <p className="break-words text-slate-500">{delivery.message}</p>}
              </div>
              <div className="shrink-0 text-slate-500">
                {timeSince(delivery.updatedAt.toString(), locale)}
              </div>
              {delivery.status !== "success" && mapping && (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={retryingId === delivery.id}
                  disabled={retryingId !== null}
                  onClick={() => handleRetry(delivery.id)}>
                  {t("environments.integrations.connected_apps.send_again")}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
