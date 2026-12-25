import Stripe from "stripe";
import { logger } from "@formbricks/logger";
import { STRIPE_PRICE_LOOKUP_KEYS, WEBAPP_URL } from "@/lib/constants";
import { getOrganization } from "@/lib/organization/service";
import { getOrCreateStripePriceId, getPlanPrice } from "./plan-price";
import { getStripeClient } from "./stripe-client";
import { isLiveSubscription, syncOrganizationWithSubscription } from "./sync-subscription";

const findLiveSubscription = async (
  organizationId: string,
  stripeCustomerId: string | null
): Promise<Stripe.Subscription | undefined> => {
  if (!stripeCustomerId) return undefined;
  const { data } = await getStripeClient().subscriptions.list({ customer: stripeCustomerId });
  return data.find(
    (subscription) =>
      isLiveSubscription(subscription) &&
      (!subscription.metadata?.organizationId || subscription.metadata.organizationId === organizationId)
  );
};

/** Stripe refuses a checkout with automatic tax until tax is set up in the Stripe account */
const getIsAutomaticTaxAvailable = async (): Promise<boolean> => {
  try {
    const settings = await getStripeClient().tax.settings.retrieve();
    return settings.status === "active";
  } catch (error) {
    logger.warn({ error }, "Could not read the Stripe tax settings, continuing without automatic tax");
    return false;
  }
};

export const createSubscription = async (
  organizationId: string,
  environmentId: string,
  priceLookupKey: STRIPE_PRICE_LOOKUP_KEYS
) => {
  const billingUrl = `${WEBAPP_URL}/environments/${environmentId}/settings/billing`;

  try {
    const organization = await getOrganization(organizationId);
    if (!organization) throw new Error("Organization not found.");

    const stripe = getStripeClient();
    const planPrice = getPlanPrice(priceLookupKey);
    const price = await getOrCreateStripePriceId(planPrice);
    const metadata = { organizationId };
    const { stripeCustomerId } = organization.billing;

    // Someone who already pays is moved to the new price. A second checkout would bill them twice.
    const liveSubscription = await findLiveSubscription(organizationId, stripeCustomerId);
    if (liveSubscription) {
      const updatedSubscription = await stripe.subscriptions.update(liveSubscription.id, {
        items: [{ id: liveSubscription.items.data[0].id, price }],
        cancel_at_period_end: false,
        proration_behavior: "always_invoice",
        // Leaves the subscription untouched when the card is declined
        payment_behavior: "error_if_incomplete",
        metadata,
        expand: ["items.data.price"],
      });
      await syncOrganizationWithSubscription(organizationId, updatedSubscription);
      return { status: 200, data: "Your Plan has been upgraded!", newPlan: false, url: billingUrl };
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      success_url: `${WEBAPP_URL}/billing-confirmation?environmentId=${environmentId}`,
      cancel_url: billingUrl,
      ...(stripeCustomerId
        ? // Stripe only collects a tax ID from a known customer when it may update their details
          { customer: stripeCustomerId, customer_update: { name: "auto", address: "auto" } }
        : {}),
      allow_promotion_codes: true,
      subscription_data: { metadata, trial_period_days: 15 },
      metadata,
      billing_address_collection: "required",
      automatic_tax: { enabled: await getIsAutomaticTaxAvailable() },
      tax_id_collection: { enabled: true },
      payment_method_data: { allow_redisplay: "always" },
    });

    return { status: 200, data: "Your Plan has been upgraded!", newPlan: true, url: session.url };
  } catch (err) {
    logger.error(err, "Error creating subscription");
    return { status: 500, newPlan: true, url: billingUrl };
  }
};
