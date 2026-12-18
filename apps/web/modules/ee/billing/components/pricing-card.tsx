"use client";

import { CheckIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { TOrganization, TOrganizationBillingPeriod } from "@formbricks/types/organizations";
import { cn } from "@/lib/cn";
import { Badge } from "@/modules/ui/components/badge";
import { Button } from "@/modules/ui/components/button";
import { ConfirmationModal } from "@/modules/ui/components/confirmation-modal";
import { TPricingPlan } from "../api/lib/constants";

interface PricingCardProps {
  plan: TPricingPlan;
  planPeriod: TOrganizationBillingPeriod;
  organization: TOrganization;
  onUpgrade: () => Promise<void>;
  onManageSubscription: () => Promise<void>;
  projectFeatureKeys: {
    FREE: string;
    STARTUP: string;
    ENTERPRISE: string;
  };
}

export const PricingCard = ({
  planPeriod,
  plan,
  onUpgrade,
  onManageSubscription,
  organization,
  projectFeatureKeys,
}: PricingCardProps) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);

  const displayPrice = (() => {
    return planPeriod === "monthly" ? plan.price.monthly : plan.price.yearly;
  })();

  const isCurrentPlan = useMemo(() => {
    if (organization.billing.plan === projectFeatureKeys.FREE && plan.id === projectFeatureKeys.FREE) {
      return true;
    }

    if (
      organization.billing.plan === projectFeatureKeys.ENTERPRISE &&
      plan.id === projectFeatureKeys.ENTERPRISE
    ) {
      return true;
    }

    return organization.billing.plan === plan.id && organization.billing.period === planPeriod;
  }, [
    organization.billing.period,
    organization.billing.plan,
    plan.id,
    planPeriod,
    projectFeatureKeys.ENTERPRISE,
    projectFeatureKeys.FREE,
  ]);

  // Pick the correct Stripe checkout URL based on the selected billing period
  const resolvedHref = planPeriod === "yearly" && plan.hrefYearly ? plan.hrefYearly : plan.href;

  const CTAButton = useMemo(() => {
    if (isCurrentPlan) {
      return null;
    }

    // Check if the user is switching period on their current plan
    const isSwitchingPeriodOnCurrentPlan = organization.billing.plan === plan.id;

    if (plan.id === projectFeatureKeys.ENTERPRISE || plan.id === projectFeatureKeys.STARTUP) {
      // If we have a direct Stripe link, always use it
      if (resolvedHref) {
        return (
          <Button
            loading={loading}
            variant="default"
            onClick={async () => {
              window.open(resolvedHref, "_blank", "noopener,noreferrer");
            }}
            className="flex justify-center">
            {isSwitchingPeriodOnCurrentPlan
              ? t("environments.settings.billing.switch_plan")
              : (plan.CTA ?? t("common.start_free_trial"))}
          </Button>
        );
      }

      // If no Stripe link, fall back to the onUpgrade action (only for plan upgrades, not period switches usually)
      if (!isSwitchingPeriodOnCurrentPlan) {
        return (
          <Button
            loading={loading}
            variant="default"
            onClick={async () => {
              setLoading(true);
              await onUpgrade();
              setLoading(false);
            }}
            className="flex justify-center">
            {plan.CTA ?? t("common.start_free_trial")}
          </Button>
        );
      }

      // If switching period but no Stripe link, show the contact modal
      return (
        <Button
          loading={loading}
          onClick={() => {
            setContactModalOpen(true);
          }}
          className="flex justify-center">
          {t("environments.settings.billing.switch_plan")}
        </Button>
      );
    }

    return null;
  }, [
    isCurrentPlan,
    organization.billing.plan,
    plan.id,
    plan.CTA,
    projectFeatureKeys.ENTERPRISE,
    projectFeatureKeys.STARTUP,
    resolvedHref,
    loading,
    t,
    onUpgrade,
  ]);

  return (
    <div
      key={plan.id}
      className={cn(
        plan.featured
          ? "z-10 border border-white/[0.08] bg-[#141414] text-white"
          : "border border-black/[0.08] bg-white text-[#141414]",
        "relative rounded-[20px]"
      )}>
      <div className="p-8 lg:pt-10 xl:p-9">
        <div className="flex items-center gap-x-2">
          <h2
            id={plan.id}
            className={cn(
              plan.featured ? "text-white" : "text-[#141414]",
              "font-serif text-2xl font-normal tracking-[-0.015em]"
            )}>
            {plan.name}
          </h2>
          {isCurrentPlan && (
            <Badge type="success" size="normal" text={t("environments.settings.billing.current_plan")} />
          )}
        </div>
        <div className="flex flex-col items-end gap-6 sm:flex-row sm:justify-between lg:flex-col lg:items-stretch">
          <div className="mt-4 flex items-baseline gap-x-1.5">
            <p
              className={cn(
                plan.featured ? "text-white" : "text-[#141414]",
                "font-serif text-4xl font-normal tabular-nums tracking-[-0.02em]"
              )}>
              {displayPrice}
            </p>
            <div className="flex flex-col text-sm leading-5">
              <p className={plan.featured ? "text-[#b1bcd2]" : "text-[#647084]"}>
                / {planPeriod === "monthly" ? "mo" : "yr"}
              </p>
              {planPeriod === "yearly" && plan.id !== projectFeatureKeys.FREE && (
                <Badge
                  type="success"
                  size="normal"
                  text={t("environments.settings.billing.two_months_free")}
                  className="mt-1 w-fit px-2 py-0 text-[10px]"
                />
              )}
            </div>
          </div>

          <div
            className={
              plan.featured
                ? "[&_button:hover]:bg-white [&_button]:bg-[#f3f5fa] [&_button]:text-[#141414]"
                : ""
            }>
            {CTAButton}
          </div>

          {plan.id !== projectFeatureKeys.FREE && isCurrentPlan && (
            <Button
              loading={loading}
              onClick={async () => {
                setLoading(true);
                await onManageSubscription();
                setLoading(false);
              }}
              className="flex justify-center">
              {t("environments.settings.billing.manage_subscription")}
            </Button>
          )}
        </div>
        <div className="mt-8 flow-root sm:mt-9">
          <ul
            className={cn(
              plan.featured
                ? "divide-white/[0.08] border-white/[0.08] text-[#b1bcd2]"
                : "divide-black/[0.06] border-black/[0.06] text-[#525b6e]",
              "-my-2 divide-y border-t text-sm leading-6 lg:border-t-0"
            )}>
            {plan.mainFeatures.map((mainFeature) => (
              <li key={mainFeature} className="flex gap-x-3 py-2.5">
                <CheckIcon
                  className={cn(plan.featured ? "text-[#a6b4fa]" : "text-[#141414]", "h-5 w-4 flex-none")}
                  aria-hidden="true"
                />
                {mainFeature}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <ConfirmationModal
        title="Please reach out to us"
        open={contactModalOpen}
        setOpen={setContactModalOpen}
        onConfirm={() => setContactModalOpen(false)}
        buttonText="Close"
        buttonVariant="default"
        body="To switch your billing rhythm, please reach out to support@cohbyform.com"
      />
    </div>
  );
};
