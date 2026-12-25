import "server-only";
import Stripe from "stripe";
import { logger } from "@formbricks/logger";
import { ResourceNotFoundError } from "@formbricks/types/errors";
import { getPlanLimits } from "@/lib/billing/plans";
import { getOrganization, updateOrganization } from "@/lib/organization/service";
import { getPlanFromStripePrice } from "./plan-price";

/** Statuses in which a customer has access. "past_due" keeps it while Stripe retries the payment. */
const LIVE_STATUSES: Stripe.Subscription.Status[] = ["active", "trialing", "past_due"];

export const isLiveSubscription = (subscription: Stripe.Subscription): boolean =>
  LIVE_STATUSES.includes(subscription.status);

const getCustomerId = (customer: Stripe.Subscription["customer"]): string =>
  typeof customer === "string" ? customer : customer.id;

/**
 * Gives an organization the plan, period and limits of its Stripe subscription.
 *
 * Every webhook goes through here and writes the same complete state. Stripe sends several events for one
 * purchase at the same moment, and handlers that each wrote a part could overwrite one another.
 */
export const syncOrganizationWithSubscription = async (
  organizationId: string,
  subscription: Stripe.Subscription
): Promise<boolean> => {
  if (!isLiveSubscription(subscription)) {
    logger.info(
      { organizationId, subscriptionId: subscription.id, status: subscription.status },
      "Subscription is not active, leaving the plan as it is"
    );
    return false;
  }

  const organization = await getOrganization(organizationId);
  if (!organization) throw new ResourceNotFoundError("Organization", organizationId);

  const price = subscription.items.data[0]?.price;
  const purchased = price ? getPlanFromStripePrice(price) : null;
  if (!purchased) {
    // Throwing makes the webhook fail visibly in Stripe instead of leaving a paying customer on the free plan
    throw new Error(`Subscription ${subscription.id} has a price that belongs to no plan: ${price?.id}`);
  }

  await updateOrganization(organizationId, {
    billing: {
      ...organization.billing,
      stripeCustomerId: getCustomerId(subscription.customer),
      plan: purchased.plan,
      period: purchased.period,
      limits: getPlanLimits(purchased.plan),
      periodStart: new Date(subscription.current_period_start * 1000),
    },
  });

  logger.info(
    { organizationId, subscriptionId: subscription.id, ...purchased },
    "Organization synced with its subscription"
  );
  return true;
};
