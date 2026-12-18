import { cn } from "@/lib/cn";

interface PageContentWrapperProps {
  children: React.ReactNode;
  className?: string;
}

export const PageContentWrapper = ({ children, className }: PageContentWrapperProps) => {
  return (
    <div className={cn("mx-auto min-h-full w-full max-w-[1352px] space-y-6 p-6 sm:px-8 sm:py-7", className)}>
      {children}
    </div>
  );
};
