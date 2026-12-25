import "server-only";
import Stripe from "stripe";
import { logger } from "@formbricks/logger";
import { TOrganizationBillingPeriod } from "@formbricks/types/organizations";
import { STRIPE_PROJECT_NAMES } from "@/lib/constants";
import { PLAN_PRICES, PLAN_PRICE_CURRENCY, TPaidPlan, TPlanPrice } from "./prices";
import { getStripeClient } from "./stripe-client";

const PRODUCT_NAMES: Record<TPaidPlan, string> = {
  startup: STRIPE_PROJECT_NAMES.STARTUP,
  enterprise: STRIPE_PROJECT_NAMES.ENTERPRISE,
};

const getInterval = (period: TOrganizationBillingPeriod) => (period === "yearly" ? "year" : "month");

const matchesPlanPrice = (price: Stripe.Price, planPrice: TPlanPrice): boolean =>
  price.currency === PLAN_PRICE_CURRENCY &&
  price.unit_amount === planPrice.unitAmount &&
  price.recurring?.interval === getInterval(planPrice.period) &&
  price.recurring.interval_count === 1;

export const getPlanPrice = (lookupKey: string): TPlanPrice => {
  const planPrice = PLAN_PRICES.find((entry) => entry.lookupKey === lookupKey);
  if (!planPrice) throw new Error(`Unknown price: ${lookupKey}`);
  return planPrice;
};

/**
 * Returns the Stripe price to charge for a plan. A price that is missing in Stripe, or that no longer
 * matches what the pricing page shows, is replaced, so customers always pay the amount they were shown.
 */
export const getOrCreateStripePriceId = async (planPrice: TPlanPrice): Promise<string> => {
  const stripe = getStripeClient();
  const { data } = await stripe.prices.list({ lookup_keys: [planPrice.lookupKey], active: true });
  const existing = data.find((price) => matchesPlanPrice(price, planPrice));
  if (existing) return existing.id;

  if (data.length > 0) {
    logger.warn(
      { lookupKey: planPrice.lookupKey, priceId: data[0].id },
      "Stripe price differs from the pricing page, creating a matching one"
    );
  }

  const created = await stripe.prices.create({
    currency: PLAN_PRICE_CURRENCY,
    unit_amount: planPrice.unitAmount,
    recurring: { interval: getInterval(planPrice.period) },
    lookup_key: planPrice.lookupKey,
    transfer_lookup_key: true,
    product_data: { name: PRODUCT_NAMES[planPrice.plan] },
    metadata: { plan: planPrice.plan, period: planPrice.period },
  });
  return created.id;
};

/** Works out which plan a Stripe price stands for, also for prices created by hand in Stripe. */
export const getPlanFromStripePrice = (
  price: Stripe.Price
): { plan: TPaidPlan; period: TOrganizationBillingPeriod } | null => {
  const planPrice =
    PLAN_PRICES.find((entry) => entry.lookupKey === price.lookup_key) ??
    PLAN_PRICES.find(
      (entry) => entry.plan === price.metadata?.plan && entry.period === price.metadata?.period
    ) ??
    PLAN_PRICES.find((entry) => matchesPlanPrice(price, entry));

  return planPrice ? { plan: planPrice.plan, period: planPrice.period } : null;
};
