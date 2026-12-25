import { TOrganizationBillingPeriod, TOrganizationBillingPlan } from "@formbricks/types/organizations";

export type TPaidPlan = Exclude<TOrganizationBillingPlan, "free">;

export type TPlanPrice = {
  lookupKey: string;
  plan: TPaidPlan;
  period: TOrganizationBillingPeriod;
  /** In the smallest unit of the currency (pence) */
  unitAmount: number;
};

export const PLAN_PRICE_CURRENCY = "gbp";

/**
 * What every plan costs. The pricing page shows these amounts and the checkout charges them, so the two
 * cannot drift apart. The lookup keys match STRIPE_PRICE_LOOKUP_KEYS.
 */
export const PLAN_PRICES: readonly TPlanPrice[] = [
  { lookupKey: "STARTUP_MAY25_MONTHLY", plan: "startup", period: "monthly", unitAmount: 2500 },
  { lookupKey: "STARTUP_MAY25_YEARLY", plan: "startup", period: "yearly", unitAmount: 25000 },
  { lookupKey: "ENTERPRISE_MAY25_MONTHLY", plan: "enterprise", period: "monthly", unitAmount: 8999 },
  { lookupKey: "ENTERPRISE_MAY25_YEARLY", plan: "enterprise", period: "yearly", unitAmount: 89999 },
];

/** Formats the price of a plan for display, e.g. £25 or £89.99 */
export const getDisplayPrice = (
  plan: TOrganizationBillingPlan,
  period: TOrganizationBillingPeriod
): string => {
  const price = PLAN_PRICES.find((entry) => entry.plan === plan && entry.period === period);
  const amount = (price?.unitAmount ?? 0) / 100;
  return `£${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
};
