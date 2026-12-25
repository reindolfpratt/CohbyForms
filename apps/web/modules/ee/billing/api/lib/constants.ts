import { TFunction } from "i18next";
import { getDisplayPrice } from "./prices";

export type TPricingPlan = {
  id: string;
  name: string;
  featured: boolean;
  CTA?: string;
  description: string;
  price: {
    monthly: string;
    yearly: string;
  };
  mainFeatures: string[];
};

export const getCloudPricingData = (t: TFunction): { plans: TPricingPlan[] } => {
  const freePlan: TPricingPlan = {
    id: "free",
    name: t("environments.settings.billing.free"),
    featured: false,
    description: t("environments.settings.billing.free_description"),
    price: { monthly: getDisplayPrice("free", "monthly"), yearly: getDisplayPrice("free", "yearly") },
    mainFeatures: [
      t("environments.settings.billing.unlimited_surveys"),
      "700 monthly responses",
      "200 contacts (MIU)",
      "1 workspace",
      "CohbyForm branding included",
      "No AI features",
      "No integrations",
      "No follow-up emails",
      t("environments.settings.billing.unlimited_team_members"),
      t("environments.settings.billing.logic_jumps_hidden_fields_recurring_surveys"),
    ],
  };

  const startupPlan: TPricingPlan = {
    id: "startup",
    name: t("environments.settings.billing.startup"),
    featured: true,
    CTA: "Start free trial",
    description: t("environments.settings.billing.startup_description"),
    price: { monthly: getDisplayPrice("startup", "monthly"), yearly: getDisplayPrice("startup", "yearly") },
    mainFeatures: [
      t("environments.settings.billing.everything_in_free"),
      "5,000 monthly responses",
      "7,500 contacts",
      "3 workspaces",
      "Remove CohbyForm branding",
      "All integrations",
      "Follow-up emails",
      "Logo upload",
      "AI Form Builder",
      t("environments.settings.billing.team_access_roles"),
      t("environments.workspace.languages.multi_language_surveys"),
    ],
  };

  const enterprisePlan: TPricingPlan = {
    id: "enterprise",
    name: "Enterprise",
    featured: false,
    CTA: "Start free trial",
    description: t("environments.settings.billing.enterprise_description"),
    price: {
      monthly: getDisplayPrice("enterprise", "monthly"),
      yearly: getDisplayPrice("enterprise", "yearly"),
    },
    mainFeatures: [
      t("environments.settings.billing.everything_in_startup"),
      "AI response analysis",
      "Unlimited responses",
      "Unlimited contacts",
      "Unlimited workspaces",
      "Custom branding & white-label",
      "Priority onboarding & dedicated support",
      t("environments.settings.billing.uptime_sla_99"),
      t("environments.settings.billing.premium_support_with_slas"),
      "Custom data retention",
      "SSO / SAML ready",
    ],
  };

  return {
    plans: [freePlan, startupPlan, enterprisePlan],
  };
};
