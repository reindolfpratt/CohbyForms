import { getStripeClient } from "./stripe-client";

export const createCustomerPortalSession = async (stripeCustomerId: string, returnUrl: string) => {
  const session = await getStripeClient().billingPortal.sessions.create({
    customer: stripeCustomerId,
    return_url: returnUrl,
  });
  return session.url;
};
