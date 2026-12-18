"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CohbyWordmark } from "@/modules/ui/components/logo";

export const LandingNavbar = () => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 28);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header className="fixed left-0 right-0 top-0 z-50">
      {/* Hark-style progressive multi-layer edge blur */}
      <div
        aria-hidden="true"
        className={`hark-edge-blur transition-opacity duration-300 ${scrolled ? "opacity-100" : "opacity-0"}`}>
        <div className="hark-edge-blur-1" />
        <div className="hark-edge-blur-2" />
        <div className="hark-edge-blur-3" />
        <div className="hark-edge-blur-4" />
        <div className="hark-edge-blur-5" />
        <div className="hark-edge-blur-tint" />
      </div>

      <nav
        aria-label="Primary"
        className="mx-auto flex h-[76px] max-w-[1352px] items-center justify-between px-6 sm:px-10">
        {/* Editorial Serif Wordmark */}
        <Link
          href="/"
          className="rounded-full py-1 text-[26px] leading-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
          <CohbyWordmark tone="light" showSuffix={false} />
        </Link>

        {/* Quiet Single-Line Navigation */}
        <div className="hidden items-center gap-8 md:flex">
          <Link
            href="/#features"
            className="text-sm font-normal text-white/70 transition-colors duration-200 hover:text-white">
            Features
          </Link>
          <Link
            href="/#integrations"
            className="text-sm font-normal text-white/70 transition-colors duration-200 hover:text-white">
            Integrations
          </Link>
          <Link
            href="/#pricing"
            className="text-sm font-normal text-white/70 transition-colors duration-200 hover:text-white">
            Pricing
          </Link>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-4">
          <Link
            href="/auth/login"
            className="hidden text-sm font-normal text-white/75 transition-colors duration-200 hover:text-white sm:inline-flex">
            Sign in
          </Link>
          <Link
            href="/auth/signup"
            className="hark-pill-dark inline-flex h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-6 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50">
            Get started
          </Link>
        </div>
      </nav>
    </header>
  );
};
