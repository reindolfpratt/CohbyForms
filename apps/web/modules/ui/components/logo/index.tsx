import React from "react";
import { cn } from "@/lib/cn";

interface CohbyMarkProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
}

/** Minimal geometric Cohby emblem inspired by clean editorial monograms. */
export const CohbyMark = ({ className, ...props }: CohbyMarkProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 28 28"
    fill="none"
    aria-hidden="true"
    className={cn("h-6 w-6", className)}
    {...props}>
    <path
      d="M19.8 6.4A9.2 9.2 0 1 0 19.8 21.6"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <circle cx="19.5" cy="14" r="2.6" fill="currentColor" />
  </svg>
);

interface CohbyWordmarkProps {
  className?: string;
  showSuffix?: boolean;
  suffix?: string;
  tone?: "light" | "dark";
}

export const CohbyWordmark = ({
  className,
  showSuffix = true,
  suffix = "forms",
  tone = "light",
}: CohbyWordmarkProps) => (
  <span
    className={cn(
      "inline-flex select-none items-baseline gap-[0.2em] font-serif tracking-[-0.02em]",
      tone === "light" ? "text-white" : "text-[#141414]",
      className
    )}>
    <span className="font-semibold">cohby</span>
    {showSuffix && (
      <span
        className={cn("font-normal italic", tone === "light" ? "text-[#f5f5f7]/55" : "text-[#141414]/45")}>
        {suffix}
      </span>
    )}
  </span>
);

export const Logo = ({ className }: { className?: string }) => {
  return (
    <span className={cn("inline-flex items-center justify-center gap-2 text-2xl", className)}>
      <CohbyMark className="h-6 w-6" />
      <CohbyWordmark tone="dark" />
    </span>
  );
};
