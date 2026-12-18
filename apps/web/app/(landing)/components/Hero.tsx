"use client";

import { ArrowRight, Mail, Sparkles } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CohbyMark, CohbyWordmark } from "@/modules/ui/components/logo";

export const Hero = () => {
  return (
    <section className="relative min-h-[100dvh] w-full overflow-hidden bg-[#141414]">
      {/* Full-Bleed Twilight Atmospheric Sky Backdrop fading into #141414 */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <Image
          src="/images/hark/sky-twilight.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-top opacity-75"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, rgba(22, 27, 46, 0.35) 0%, rgba(20, 20, 20, 0.48) 58%, #141414 96%)",
          }}
        />
      </div>

      {/* 50/50 Split Hero Container */}
      <div className="relative z-10 mx-auto grid min-h-[100dvh] max-w-[1352px] grid-cols-1 items-center gap-8 px-6 pb-12 pt-24 lg:grid-cols-2 lg:gap-14 lg:px-10 lg:py-8">
        {/* Left: Framed Editorial Lifestyle Visual Card */}
        <div className="relative aspect-[4/5] w-full max-w-[620px] justify-self-center overflow-hidden rounded-[20px] border border-white/[0.12] bg-[#1e1f24] lg:aspect-auto lg:h-[min(86dvh,740px)] lg:max-w-none">
          <Image
            src="/images/hark/hero-editorial.jpg"
            alt="Sunlit oak studio desk with a laptop and ceramic espresso cup beside sheer linen curtains"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15"
          />

          {/* Top-Left Brand Mark */}
          <div className="absolute left-6 top-6 flex h-10 w-10 items-center justify-center text-white drop-shadow-sm">
            <CohbyMark className="h-7 w-7" />
          </div>

          {/* Bottom-Left Solid White Pill Action */}
          <div className="absolute bottom-6 left-6">
            <Link
              href="#features"
              className="hark-pill-light inline-flex h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-6 text-sm font-medium shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              Learn more
            </Link>
          </div>
        </div>

        {/* Right: Calm Editorial Stack & Entry Card */}
        <div className="mx-auto flex w-full max-w-[440px] flex-col items-center text-center">
          {/* Frosted Feature Banner Pill */}
          <div className="mb-10 flex w-full items-center justify-between gap-3 rounded-2xl border border-white/[0.12] bg-[#141414]/45 p-2.5 pl-4 text-left backdrop-blur-md">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-[#1e1f24] text-white">
                <Sparkles className="h-4 w-4 text-[#a6b4fa]" strokeWidth={1.75} />
              </span>
              <p className="text-[13px] leading-[1.35] text-white/90">
                New: AI Form Builder &amp; live sync for Salesforce, HubSpot, and Zoho.
              </p>
            </div>
            <Link
              href="#integrations"
              className="hark-pill-light inline-flex h-9 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-4 text-xs font-medium">
              Explore
            </Link>
          </div>

          {/* Main Editorial Wordmark / Headline */}
          <h1 className="pb-1 font-serif text-[clamp(3.15rem,5.2vw,4.5rem)] leading-[1.1] tracking-[-0.025em] text-white [text-wrap:balance]">
            <CohbyWordmark tone="light" suffix="forms" />
          </h1>

          {/* Calm Subtext (<= 20 words) */}
          <p className="mt-4 max-w-[38ch] text-[17px] leading-[1.45] text-white/85">
            A calmer way to collect answers, automate follow-ups, and sync every response to your stack.
          </p>

          {/* Hark-Style Stacked Pill Entry Actions */}
          <div className="mt-9 w-full space-y-3">
            <Link
              href="/auth/signup"
              className="hark-pill-light flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 whitespace-nowrap rounded-full px-5 text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <span>Get started</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>

            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/auth/login"
                className="flex h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/[0.1] bg-[#1e1f24]/85 px-4 text-[15px] font-medium text-white backdrop-blur-sm transition-[background-color,color,border-color,transform] duration-200 hover:border-white hover:bg-white hover:text-[#141414] active:scale-[0.97]">
                <Mail className="h-4 w-4" strokeWidth={1.75} />
                <span>Sign in</span>
              </Link>
              <Link
                href="#pricing"
                className="flex h-12 cursor-pointer items-center justify-center whitespace-nowrap rounded-full border border-white/[0.1] bg-[#1e1f24]/85 px-4 text-[15px] font-medium text-white backdrop-blur-sm transition-[background-color,color,border-color,transform] duration-200 hover:border-white hover:bg-white hover:text-[#141414] active:scale-[0.97]">
                View pricing
              </Link>
            </div>
          </div>

          {/* Hairline Divider + Outlined Secondary Pill */}
          <div className="my-6 flex w-full items-center gap-4">
            <div className="h-px flex-1 bg-white/[0.1]" />
            <span className="text-xs text-white/55">Try it live first</span>
            <div className="h-px flex-1 bg-white/[0.1]" />
          </div>

          <Link
            href="#interactive-demo"
            className="flex h-12 w-full cursor-pointer items-center justify-center whitespace-nowrap rounded-full border border-white/[0.18] bg-transparent px-5 text-[15px] font-normal text-white/90 transition-[background-color,color,border-color,transform] duration-200 hover:border-white/40 hover:bg-white/[0.06] active:scale-[0.97]">
            Preview an interactive form
          </Link>

          {/* Quiet Legal Microcopy */}
          <p className="mt-8 max-w-[36ch] text-xs leading-relaxed text-[#b1bcd2]/70">
            By continuing, you agree to our{" "}
            <Link href="/terms" className="text-white/85 underline underline-offset-2 hover:text-white">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-white/85 underline underline-offset-2 hover:text-white">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>
    </section>
  );
};
