import Stripe from "stripe";
import { logger } from "@formbricks/logger";
import { getOrganization } from "@/lib/organization/service";
import { getStripeClient } from "./stripe-client";
import { syncOrganizationWithSubscription } from "./sync-subscription";

export const handleCheckoutSessionCompleted = async (event: Stripe.Event) => {
  const checkoutSession = event.data.object as Stripe.Checkout.Session;
  const organizationId = checkoutSession.metadata?.organizationId;

  if (!organizationId || !checkoutSession.subscription) {
    // Bought outside of the app, for example through a payment link. Retrying would not help.
    logger.error(
      { checkoutSessionId: checkoutSession.id, organizationId },
      "Checkout does not belong to an organization, the plan has to be set by hand"
    );
    return;
  }

  const stripe = getStripeClient();
  const subscription = await stripe.subscriptions.retrieve(checkoutSession.subscription as string, {
    expand: ["items.data.price"],
  });

  await syncOrganizationWithSubscription(organizationId, subscription);

  const organization = await getOrganization(organizationId);
  const stripeCustomer = await stripe.customers.retrieve(checkoutSession.customer as string);
  if (organization && !stripeCustomer.deleted) {
    await stripe.customers.update(stripeCustomer.id, {
      name: organization.name,
      metadata: { organizationId: organization.id },
    });
  }
};
