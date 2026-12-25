import Stripe from "stripe";
import { logger } from "@formbricks/logger";
import { getStripeClient } from "./stripe-client";
import { syncOrganizationWithSubscription } from "./sync-subscription";

/** Newer Stripe API versions moved the subscription, and the webhook's version is chosen in Stripe */
type TInvoice = Stripe.Invoice & {
  parent?: { subscription_details?: { subscription?: string | Stripe.Subscription | null } | null } | null;
};

/** Runs at the start of every billing period and moves the period start along */
export const handleInvoiceFinalized = async (event: Stripe.Event) => {
  const invoice = event.data.object as TInvoice;
  const invoiceSubscription = invoice.subscription ?? invoice.parent?.subscription_details?.subscription;

  if (!invoiceSubscription) {
    logger.warn({ invoiceId: invoice.id }, "Invoice finalized without subscription ID");
    return;
  }

  const subscriptionId =
    typeof invoiceSubscription === "string" ? invoiceSubscription : invoiceSubscription.id;
  const subscription = await getStripeClient().subscriptions.retrieve(subscriptionId, {
    expand: ["items.data.price"],
  });
  const organizationId = subscription.metadata?.organizationId;

  if (!organizationId) {
    logger.warn(
      { subscriptionId, invoiceId: invoice.id },
      "No organizationId found in subscription metadata"
    );
    return;
  }

  await syncOrganizationWithSubscription(organizationId, subscription);
};
