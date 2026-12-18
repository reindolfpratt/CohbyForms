"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const PLANS = [
  {
    id: "free",
    suffix: "free",
    badge: null,
    highlighted: false,
    monthly: "£0",
    yearly: "£0",
    periodMonthly: "/ month",
    periodYearly: "/ year",
    summary: "Free to start. Build unlimited forms with logic jumps and hidden fields.",
    features: [
      "Unlimited surveys",
      "700 monthly responses",
      "200 contacts (MIU)",
      "1 workspace",
      "Unlimited team members",
      "Logic jumps & hidden fields",
    ],
    cta: "Get started",
    href: "/auth/signup",
  },
  {
    id: "startup",
    suffix: "startup",
    badge: "Most popular",
    highlighted: true,
    monthly: "£25",
    yearly: "£250",
    periodMonthly: "/ month",
    periodYearly: "/ year",
    summary: "For growing teams ready for AI form generation, live CRM integrations, and clean branding.",
    features: [
      "5,000 monthly responses",
      "7,500 contacts & 3 workspaces",
      "AI Form Builder (BYOK)",
      "Salesforce, HubSpot, Zoho & Sheets",
      "Automated follow-up emails",
      "Remove CohbyForm branding",
    ],
    cta: "Upgrade to Startup",
    href: "/auth/signup",
  },
  {
    id: "enterprise",
    suffix: "enterprise",
    badge: "Unlimited scale",
    highlighted: false,
    monthly: "£89.99",
    yearly: "£899.99",
    periodMonthly: "/ month",
    periodYearly: "/ year",
    summary: "Full white-label control, multi-language surveys, role-based access, and dedicated SLAs.",
    features: [
      "Unlimited responses & workspaces",
      "AI response analysis",
      "Multi-language global surveys",
      "Custom white-label branding",
      "Team access roles & SSO / SAML",
      "99.9% uptime SLA & priority support",
    ],
    cta: "Upgrade to Enterprise",
    href: "/auth/signup",
  },
] as const;

export const HowItWorks = () => {
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");

  return (
    <section id="pricing" className="bg-[#141414] px-6 py-24 sm:px-10 lg:py-32">
      <div className="mx-auto max-w-[1140px]">
        {/* Editorial Pricing Header (mirrors hark.com/pricing) */}
        <div className="text-center">
          <h2 className="font-serif text-[clamp(2.4rem,4.5vw,3.75rem)] font-normal leading-[1.12] tracking-[-0.02em] text-white [text-wrap:balance]">
            Subscribe to CohbyForm
          </h2>
          <p className="mt-3 text-[17px] text-[#7b8499]">
            Predictable pricing without per-response surprises
          </p>

          {/* Subtle Period Switcher Pill */}
          <div className="mt-8 inline-flex items-center rounded-full border border-white/[0.08] bg-[#1e1f24] p-1">
            <button
              type="button"
              onClick={() => setPeriod("monthly")}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition-[background-color,color] duration-200 ${
                period === "monthly" ? "bg-white text-[#141414]" : "text-[#b1bcd2] hover:text-white"
              }`}>
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setPeriod("yearly")}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition-[background-color,color] duration-200 ${
                period === "yearly" ? "bg-white text-[#141414]" : "text-[#b1bcd2] hover:text-white"
              }`}>
              Yearly · 2 months free
            </button>
          </div>
        </div>

        {/* Hark Signature 3-Column Recessed Pricing Tray */}
        <div className="mt-12 grid grid-cols-1 gap-4 rounded-[20px] border border-white/[0.08] bg-[#1e1f24] p-4 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-[16px] p-7 sm:p-8 ${
                plan.highlighted ? "border border-white/[0.08] bg-[#141414]" : "bg-transparent"
              }`}>
              <div>
                {/* Plan Serif Wordmark */}
                <div className="font-serif text-[34px] leading-[1.2] tracking-[-0.02em] text-white">
                  <span className="font-semibold">cohby</span>{" "}
                  <span className="font-normal italic text-[#f5f5f7]/50">{plan.suffix}</span>
                </div>

                {/* Inverted Pill Badge (exact Hark pricing motif) */}
                <div className="mt-4 min-h-[30px]">
                  {plan.badge ? (
                    <span className="inline-flex items-center rounded-full bg-white px-4 py-1 text-xs font-medium text-[#141414]">
                      {plan.badge}
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full border border-white/[0.12] px-4 py-1 text-xs font-medium text-[#b1bcd2]">
                      Always free
                    </span>
                  )}
                </div>

                {/* Editorial Serif Price */}
                <div className="mt-7 flex items-baseline gap-1.5">
                  <span className="font-serif text-[44px] font-normal tabular-nums leading-none tracking-[-0.02em] text-white">
                    {period === "monthly" ? plan.monthly : plan.yearly}
                  </span>
                  <span className="font-serif text-base text-[#7b8499]">
                    {period === "monthly" ? plan.periodMonthly : plan.periodYearly}
                  </span>
                </div>

                <div className="my-6 h-px w-full bg-white/[0.08]" />

                <p className="text-sm leading-[1.55] text-[#b1bcd2]">{plan.summary}</p>

                <ul className="mt-6 space-y-2.5 text-sm text-white/85">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#a6b4fa]" strokeWidth={1.75} />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-9">
                <Link
                  href={plan.href}
                  className={`flex h-11 w-full cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
                    plan.highlighted || plan.id === "enterprise" ? "hark-pill-light" : "hark-pill-dark"
                  }`}>
                  {plan.cta}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
