import Stripe from "stripe";
import { logger } from "@formbricks/logger";
import { getStripeClient } from "./stripe-client";
import { handleSubscriptionDeleted } from "./subscription-deleted";
import { syncOrganizationWithSubscription } from "./sync-subscription";

/** Covers plan changes made outside of the app, for example in the Stripe customer portal */
export const handleSubscriptionUpdated = async (event: Stripe.Event) => {
  const { id: subscriptionId } = event.data.object as Stripe.Subscription;

  // The event has the format of the API version chosen for the webhook in Stripe, and may arrive late.
  // Reading the subscription again gives its current state in the format this code is written for.
  const subscription = await getStripeClient().subscriptions.retrieve(subscriptionId, {
    expand: ["items.data.price"],
  });
  const organizationId = subscription.metadata?.organizationId;

  if (!organizationId) {
    logger.warn({ subscriptionId }, "No organizationId found in subscription");
    return;
  }

  // Stripe gave up collecting the payment, but keeps the subscription. It becomes active again once paid.
  if (subscription.status === "unpaid") {
    await handleSubscriptionDeleted(event);
    return;
  }

  await syncOrganizationWithSubscription(organizationId, subscription);
};
