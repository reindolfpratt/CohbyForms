"use client";

import Image from "next/image";
import Link from "next/link";
import { HeroFormCard } from "@/app/(landing)/components/HeroFormCard";
import { CohbyMark, CohbyWordmark } from "@/modules/ui/components/logo";

interface FormWrapperProps {
  children: React.ReactNode;
}

export const FormWrapper = ({ children }: FormWrapperProps) => {
  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-[#141414]">
      {/* Twilight Atmospheric Sky Backdrop */}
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
              "linear-gradient(to bottom, rgba(22, 27, 46, 0.32) 0%, rgba(20, 20, 20, 0.65) 75%, #141414 100%)",
          }}
        />
      </div>

      {/* 50/50 Editorial Split Container */}
      <div className="relative z-10 mx-auto grid min-h-dvh max-w-[1352px] grid-cols-1 items-center gap-10 px-6 py-10 lg:grid-cols-2 lg:gap-14 lg:px-10">
        {/* Left: Live Form Showcase Frame (Desktop) */}
        <div className="relative hidden h-[min(86dvh,740px)] flex-col items-center justify-center overflow-hidden rounded-[20px] border border-white/[0.12] bg-[#1e1f24] px-10 py-20 lg:flex">
          <Image
            src="/images/hark/sky-peach.jpg"
            alt=""
            fill
            priority
            sizes="50vw"
            className="object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/30 via-black/5 to-black/15"
          />
          <Link
            href="/"
            aria-label="Back to CohbyForm home"
            className="absolute left-6 top-6 z-10 flex h-10 w-10 items-center justify-center text-white transition-opacity hover:opacity-80">
            <CohbyMark className="h-7 w-7" />
          </Link>

          <div className="relative z-10 flex w-full justify-center">
            <HeroFormCard />
          </div>

          <div className="absolute bottom-6 left-6 z-10">
            <Link
              href="/"
              className="hark-pill-light inline-flex h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-5 text-xs font-medium shadow-sm">
              Back to home
            </Link>
          </div>
        </div>

        {/* Right: Editorial Wordmark + Frosted Porcelain Auth Card */}
        <div className="mx-auto flex w-full max-w-[430px] flex-col items-center">
          <Link
            href="/"
            className="mb-7 inline-flex items-center gap-2.5 text-[32px] leading-none transition-opacity hover:opacity-90">
            <CohbyWordmark tone="light" suffix="forms" />
          </Link>

          <div className="w-full rounded-[22px] border border-white/25 bg-white/[0.96] p-7 text-[#141414] backdrop-blur-xl sm:p-9">
            {children}

            <div className="mt-7 border-t border-black/[0.06] pt-4 text-center text-xs text-[#647084]">
              Secured by <span className="font-serif font-semibold text-[#141414]">cohby</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
