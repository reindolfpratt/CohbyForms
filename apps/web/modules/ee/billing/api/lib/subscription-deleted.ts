import Stripe from "stripe";
import { logger } from "@formbricks/logger";
import { ResourceNotFoundError } from "@formbricks/types/errors";
import { getPlanLimits } from "@/lib/billing/plans";
import { PROJECT_FEATURE_KEYS } from "@/lib/constants";
import { getOrganization, updateOrganization } from "@/lib/organization/service";
import { getStripeClient } from "./stripe-client";
import { isLiveSubscription, syncOrganizationWithSubscription } from "./sync-subscription";

export const handleSubscriptionDeleted = async (event: Stripe.Event) => {
  const deletedSubscription = event.data.object as Stripe.Subscription;
  const organizationId = deletedSubscription.metadata?.organizationId;
  if (!organizationId) {
    logger.error({ subscriptionId: deletedSubscription.id }, "No organizationId found in subscription");
    return;
  }

  // A customer who still pays for another subscription of this organization keeps that plan
  const { data: subscriptions } = await getStripeClient().subscriptions.list({
    customer: deletedSubscription.customer as string,
  });
  const remaining = subscriptions.find(
    (subscription) =>
      subscription.id !== deletedSubscription.id &&
      subscription.metadata?.organizationId === organizationId &&
      isLiveSubscription(subscription)
  );
  if (remaining) {
    await syncOrganizationWithSubscription(organizationId, remaining);
    return;
  }

  const organization = await getOrganization(organizationId);
  if (!organization) throw new ResourceNotFoundError("Organization", organizationId);

  await updateOrganization(organizationId, {
    billing: {
      ...organization.billing,
      plan: PROJECT_FEATURE_KEYS.FREE,
      limits: getPlanLimits(PROJECT_FEATURE_KEYS.FREE),
      periodStart: new Date(),
      period: "monthly",
    },
  });

  logger.info(
    { organizationId, subscriptionId: deletedSubscription.id },
    "Subscription cancelled - downgraded to FREE plan"
  );
};
