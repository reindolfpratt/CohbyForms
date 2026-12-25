import { z } from "zod";

export const ZOrganizationBillingPlan = z.enum(["free", "startup", "enterprise"]);
export type TOrganizationBillingPlan = z.infer<typeof ZOrganizationBillingPlan>;

export const ZOrganizationBillingPeriod = z.enum(["monthly", "yearly"]);
export type TOrganizationBillingPeriod = z.infer<typeof ZOrganizationBillingPeriod>;

// responses and miu can be null to support the unlimited plan
export const ZOrganizationBillingPlanLimits = z.object({
  projects: z.number().nullable(),
  monthly: z.object({
    responses: z.number().nullable(),
    miu: z.number().nullable(),
  }),
});

export type TOrganizationBillingPlanLimits = z.infer<typeof ZOrganizationBillingPlanLimits>;

export const ZOrganizationBilling = z.object({
  stripeCustomerId: z.string().nullable(),
  plan: ZOrganizationBillingPlan.default("free"),
  period: ZOrganizationBillingPeriod.default("monthly"),
  limits: ZOrganizationBillingPlanLimits.default({
    projects: 1,
    monthly: {
      responses: 700,
      miu: 200,
    },
  }),
  periodStart: z.date(),
});

export type TOrganizationBilling = z.infer<typeof ZOrganizationBilling>;

export const ZOrganizationWhitelabel = z.object({
  logoUrl: z.string().nullable(),
  faviconUrl: z.string().url().nullish(),
});

export type TOrganizationWhitelabel = z.infer<typeof ZOrganizationWhitelabel>;

export const ZOrganizationAIConfigProvider = z.object({
  id: z.enum(["openai", "anthropic", "google"]),
  apiKey: z.string(),
});

export type TOrganizationAIProviderId = z.infer<typeof ZOrganizationAIConfigProvider>["id"];

export type TOrganizationAIConfigProvider = z.infer<typeof ZOrganizationAIConfigProvider>;

export const ZOrganizationAIConfig = z.object({
  providers: z.array(ZOrganizationAIConfigProvider).default([]),
});

export type TOrganizationAIConfig = z.infer<typeof ZOrganizationAIConfig>;

export const ZOrganization = z.object({
  id: z.string().cuid2(),
  createdAt: z.date(),
  updatedAt: z.date(),
  name: z.string({ message: "Organization name is required" }).trim().min(1, {
    message: "Organization name must be at least 1 character long",
  }),
  whitelabel: ZOrganizationWhitelabel.optional(),
  billing: ZOrganizationBilling,
  isAIEnabled: z.boolean().optional().default(false),
});

export const ZOrganizationCreateInput = z.object({
  id: z.string().cuid2().optional(),
  name: z.string(),
});

export type TOrganizationCreateInput = z.infer<typeof ZOrganizationCreateInput>;

export const ZOrganizationUpdateInput = z.object({
  name: z.string(),
  whitelabel: ZOrganizationWhitelabel.optional(),
  billing: ZOrganizationBilling.optional(),
});

export type TOrganizationUpdateInput = z.infer<typeof ZOrganizationUpdateInput>;

export type TOrganization = z.infer<typeof ZOrganization>;
