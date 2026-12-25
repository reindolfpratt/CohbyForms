import Stripe from "stripe";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { getOrganization, updateOrganization } from "@/lib/organization/service";
import { createSubscription } from "./create-subscription";
import { getStripeClient } from "./stripe-client";

vi.mock("./stripe-client", () => ({ getStripeClient: vi.fn() }));
vi.mock("@/lib/constants", () => ({
  WEBAPP_URL: "https://app.example.com",
  IS_FORMBRICKS_CLOUD: true,
  STRIPE_PROJECT_NAMES: { STARTUP: "Startup", ENTERPRISE: "Enterprise" },
  PROJECT_FEATURE_KEYS: { FREE: "free", STARTUP: "startup", ENTERPRISE: "enterprise" },
  BILLING_LIMITS: {
    FREE: { PROJECTS: 1, RESPONSES: 700, MIU: 200 },
    STARTUP: { PROJECTS: 3, RESPONSES: 5000, MIU: 7500 },
    ENTERPRISE: { PROJECTS: null, RESPONSES: null, MIU: null },
  },
}));
vi.mock("@/modules/ee/license-check/lib/utils", () => ({ getOrganizationProjectsLimit: vi.fn() }));
vi.mock("@/lib/organization/service", () => ({
  getOrganization: vi.fn(),
  getOrganizationByEnvironmentId: vi.fn(),
  updateOrganization: vi.fn(),
}));

const MONTHLY_STARTUP = {
  id: "price_startup",
  lookup_key: "STARTUP_MAY25_MONTHLY",
  currency: "gbp",
  unit_amount: 2500,
  recurring: { interval: "month", interval_count: 1 },
};

const stripe = {
  prices: { list: vi.fn(), create: vi.fn() },
  subscriptions: { list: vi.fn(), update: vi.fn() },
  checkout: { sessions: { create: vi.fn() } },
  tax: { settings: { retrieve: vi.fn() } },
};

const setCustomer = (stripeCustomerId: string | null) =>
  vi
    .mocked(getOrganization)
    .mockResolvedValue({ id: "org_1", billing: { plan: "free", stripeCustomerId } } as any);

const buyStartup = () => createSubscription("org_1", "env_1", "STARTUP_MAY25_MONTHLY" as any);

describe("createSubscription", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getStripeClient).mockReturnValue(stripe as unknown as Stripe);
    stripe.prices.list.mockResolvedValue({ data: [MONTHLY_STARTUP] });
    stripe.prices.create.mockResolvedValue({ id: "price_new" });
    stripe.subscriptions.list.mockResolvedValue({ data: [] });
    stripe.checkout.sessions.create.mockResolvedValue({ url: "https://checkout.stripe.com/1" });
    stripe.tax.settings.retrieve.mockResolvedValue({ status: "pending" });
    setCustomer(null);
  });

  test("opens a checkout that is tied to the organization", async () => {
    expect(await buyStartup()).toMatchObject({ status: 200, url: "https://checkout.stripe.com/1" });

    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        line_items: [{ price: "price_startup", quantity: 1 }],
        metadata: { organizationId: "org_1" },
        subscription_data: expect.objectContaining({ metadata: { organizationId: "org_1" } }),
        // Stripe refuses the checkout when tax is not set up
        automatic_tax: { enabled: false },
      })
    );
  });

  test("never charges a price that differs from the pricing page", async () => {
    stripe.prices.list.mockResolvedValue({ data: [{ ...MONTHLY_STARTUP, unit_amount: 4900 }] });

    await buyStartup();

    expect(stripe.prices.create).toHaveBeenCalledWith(
      expect.objectContaining({ currency: "gbp", unit_amount: 2500, transfer_lookup_key: true })
    );
    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({ line_items: [{ price: "price_new", quantity: 1 }] })
    );
  });

  test("moves a paying customer to the new plan instead of billing twice", async () => {
    setCustomer("cus_1");
    const subscription = {
      id: "sub_1",
      status: "active",
      customer: "cus_1",
      metadata: { organizationId: "org_1" },
      current_period_start: 1_790_000_000,
      items: { data: [{ id: "si_1", price: MONTHLY_STARTUP }] },
    };
    stripe.subscriptions.list.mockResolvedValue({ data: [subscription] });
    stripe.subscriptions.update.mockResolvedValue(subscription);

    expect(await buyStartup()).toMatchObject({ status: 200, newPlan: false });

    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
    expect(stripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_1",
      expect.objectContaining({ items: [{ id: "si_1", price: "price_startup" }] })
    );
    expect(updateOrganization).toHaveBeenCalledWith("org_1", {
      billing: expect.objectContaining({ plan: "startup" }),
    });
  });

  test("keeps the plan when the card is declined", async () => {
    setCustomer("cus_1");
    stripe.subscriptions.list.mockResolvedValue({
      data: [{ id: "sub_1", status: "active", metadata: {}, items: { data: [{ id: "si_1" }] } }],
    });
    stripe.subscriptions.update.mockRejectedValue(new Error("card_declined"));

    expect(await buyStartup()).toMatchObject({ status: 500 });
    expect(updateOrganization).not.toHaveBeenCalled();
  });
});
