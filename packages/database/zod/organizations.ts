import type { Organization } from "@prisma/client";
import { z } from "zod";
import { extendZodWithOpenApi } from "zod-openapi";

extendZodWithOpenApi(z);

export const ZOrganizationWhiteLabel = z.object({
  logoUrl: z.string().nullable(),
});

export const ZOrganizationBilling = z.object({
  stripeCustomerId: z.string().nullable(),
  plan: z.enum(["free", "startup", "enterprise"]).default("free"),
  period: z.enum(["monthly", "yearly"]).default("monthly"),
  limits: z
    .object({
      projects: z.number().nullable(),
      monthly: z.object({
        responses: z.number().nullable(),
        miu: z.number().nullable(),
      }),
    })
    .default({
      projects: 1,
      monthly: {
        responses: 700,
        miu: 200,
      },
    }),
  periodStart: z.coerce.date().nullable(),
});

export const ZOrganization = z.object({
  id: z.string().cuid2(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  name: z.string(),
  whitelabel: ZOrganizationWhiteLabel,
  billing: ZOrganizationBilling as z.ZodType<Organization["billing"]>,
  isAIEnabled: z.boolean().default(false) as z.ZodType<Organization["isAIEnabled"]>,
  // aiConfig holds the encrypted AI keys, so it is left out on purpose
}) satisfies z.ZodType<Omit<Organization, "aiConfig">>;
