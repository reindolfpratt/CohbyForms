import Stripe from "stripe";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { getOrganization, updateOrganization } from "@/lib/organization/service";
import { getStripeClient } from "./stripe-client";
import { webhookHandler } from "./stripe-webhook";

vi.mock("@/lib/env", () => ({ env: { STRIPE_SECRET_KEY: "sk_test", STRIPE_WEBHOOK_SECRET: "whsec_test" } }));
vi.mock("./stripe-client", () => ({ getStripeClient: vi.fn() }));
vi.mock("@/lib/organization/service", () => ({
  getOrganization: vi.fn(),
  getOrganizationByEnvironmentId: vi.fn(),
  updateOrganization: vi.fn(),
}));

const FREE_BILLING = {
  plan: "free",
  period: "monthly",
  stripeCustomerId: null,
  periodStart: new Date("2026-01-01"),
  limits: { projects: 1, monthly: { responses: 700, miu: 200 } },
};

const PERIOD_START = 1_790_000_000;

const createSubscription = (changes: Record<string, unknown> = {}) => ({
  id: "sub_1",
  status: "trialing",
  customer: "cus_1",
  metadata: { organizationId: "org_1" },
  current_period_start: PERIOD_START,
  items: {
    data: [{ id: "si_1", price: { id: "price_1", lookup_key: "STARTUP_MAY25_YEARLY", metadata: {} } }],
  },
  ...changes,
});

const stripe = {
  // The real check of the signature, it needs no network
  webhooks: new Stripe("sk_test").webhooks,
  subscriptions: { retrieve: vi.fn(), list: vi.fn() },
  customers: { retrieve: vi.fn(), update: vi.fn() },
};

const send = (type: string, object: Record<string, unknown>, secret = "whsec_test") => {
  const payload = JSON.stringify({ id: "evt_1", object: "event", type, data: { object } });
  return webhookHandler(payload, stripe.webhooks.generateTestHeaderString({ payload, secret }));
};

const getSavedBilling = () => vi.mocked(updateOrganization).mock.calls.at(-1)?.[1].billing;

describe("webhookHandler", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getStripeClient).mockReturnValue(stripe as unknown as Stripe);
    vi.mocked(getOrganization).mockResolvedValue({ id: "org_1", name: "Org", billing: FREE_BILLING } as any);
    stripe.subscriptions.retrieve.mockResolvedValue(createSubscription());
    stripe.subscriptions.list.mockResolvedValue({ data: [] });
    stripe.customers.retrieve.mockResolvedValue({ id: "cus_1" });
  });

  test("rejects events that were not signed by Stripe", async () => {
    const result = await send("customer.subscription.updated", createSubscription(), "whsec_wrong");

    expect(result.status).toBe(400);
    expect(updateOrganization).not.toHaveBeenCalled();
  });

  test("gives a buyer the plan, period and limits they paid for", async () => {
    await send("checkout.session.completed", {
      id: "cs_1",
      customer: "cus_1",
      subscription: "sub_1",
      metadata: { organizationId: "org_1" },
    });

    expect(getSavedBilling()).toEqual({
      plan: "startup",
      period: "yearly",
      stripeCustomerId: "cus_1",
      periodStart: new Date(PERIOD_START * 1000),
      limits: { projects: 3, monthly: { responses: 5000, miu: 7500 } },
    });
  });

  test("ignores checkouts that belong to no organization", async () => {
    const result = await send("checkout.session.completed", {
      id: "cs_1",
      subscription: "sub_1",
      metadata: {},
    });

    expect(result.status).toBe(200);
    expect(updateOrganization).not.toHaveBeenCalled();
  });

  test("works with events in Stripe's newer format, which lacks current_period_start", async () => {
    const { current_period_start: _, ...newFormat } = createSubscription({ status: "active" });

    await send("customer.subscription.updated", newFormat);

    expect(getSavedBilling()?.periodStart).toEqual(new Date(PERIOD_START * 1000));
  });

  test.each([
    ["old", { subscription: "sub_1" }],
    ["new", { parent: { subscription_details: { subscription: "sub_1" } } }],
  ])("finds the subscription of an invoice in the %s format", async (_, invoice) => {
    await send("invoice.finalized", { id: "in_1", ...invoice });

    expect(stripe.subscriptions.retrieve).toHaveBeenCalledWith("sub_1", expect.anything());
    expect(getSavedBilling()?.plan).toBe("startup");
  });

  test("keeps the plan while Stripe retries a payment, and ends it when Stripe gives up", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(createSubscription({ status: "past_due" }));
    await send("customer.subscription.updated", createSubscription());
    expect(getSavedBilling()?.plan).toBe("startup");

    stripe.subscriptions.retrieve.mockResolvedValue(createSubscription({ status: "unpaid" }));
    await send("customer.subscription.updated", createSubscription());
    expect(getSavedBilling()?.plan).toBe("free");
  });

  test("puts the organization back on the free plan after a cancellation", async () => {
    await send("customer.subscription.deleted", createSubscription({ status: "canceled" }));

    expect(getSavedBilling()).toMatchObject({
      plan: "free",
      limits: { projects: 1, monthly: { responses: 700, miu: 200 } },
    });
  });

  test("keeps the plan of another subscription that is still paid", async () => {
    stripe.subscriptions.list.mockResolvedValue({
      data: [
        createSubscription({
          id: "sub_2",
          status: "active",
          items: { data: [{ price: { lookup_key: "ENTERPRISE_MAY25_MONTHLY" } }] },
        }),
      ],
    });

    await send("customer.subscription.deleted", createSubscription({ status: "canceled" }));

    expect(getSavedBilling()?.plan).toBe("enterprise");
  });

  test("fails visibly when a price belongs to no plan", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue(
      createSubscription({ items: { data: [{ price: { id: "price_x", currency: "usd", unit_amount: 1 } }] } })
    );

    await expect(send("customer.subscription.updated", createSubscription())).rejects.toThrow("price_x");
    expect(updateOrganization).not.toHaveBeenCalled();
  });
});
