import * as React from "react";
import { cn } from "@/lib/cn";

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "crossOrigin" | "dangerouslySetInnerHTML"> {
  crossOrigin?: "" | "anonymous" | "use-credentials" | undefined;
  dangerouslySetInnerHTML?: {
    __html: string;
  };
  isInvalid?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, isInvalid, ...props }, ref) => {
  return (
    <input
      className={cn(
        "flex h-10 w-full rounded-xl border border-black/[0.12] bg-white px-3.5 py-2 text-sm text-[#141414] transition-colors duration-150 placeholder:text-[#647084] focus:border-[#141414] focus:outline-none focus:ring-2 focus:ring-[#141414]/10 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.14] dark:bg-[#1e1f24] dark:text-white",
        className,
        isInvalid && "border-[#df4f41] focus:border-[#df4f41] focus:ring-[#df4f41]/15"
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
