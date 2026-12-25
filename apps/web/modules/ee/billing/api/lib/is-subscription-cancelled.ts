import { logger } from "@formbricks/logger";
import { getOrganization } from "@/lib/organization/service";
import { getStripeClient } from "./stripe-client";

export const isSubscriptionCancelled = async (
  organizationId: string
): Promise<{
  cancelled: boolean;
  date: Date | null;
}> => {
  try {
    const organization = await getOrganization(organizationId);
    if (!organization) throw new Error("Team not found.");
    if (!organization.billing.stripeCustomerId) {
      return {
        cancelled: false,
        date: null,
      };
    }

    const subscriptions = await getStripeClient().subscriptions.list({
      customer: organization.billing.stripeCustomerId,
    });

    for (const subscription of subscriptions.data) {
      if (subscription.cancel_at_period_end) {
        return {
          cancelled: true,
          date: new Date(subscription.current_period_end * 1000),
        };
      }
    }
    return {
      cancelled: false,
      date: null,
    };
  } catch (err) {
    logger.error(err, "Error checking if subscription is cancelled");
    return {
      cancelled: false,
      date: null,
    };
  }
};
