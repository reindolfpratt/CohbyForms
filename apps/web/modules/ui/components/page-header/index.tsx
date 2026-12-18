import { cn } from "@/lib/cn";

export interface PageHeaderProps {
  pageTitle: string;
  cta?: React.ReactNode;
  children?: React.ReactNode;
}

export const PageHeader = ({ cta, pageTitle, children }: PageHeaderProps) => {
  return (
    <div className="border-b border-black/[0.08]">
      <div className="flex items-center justify-between space-x-4 pb-5">
        <h1
          className={cn(
            "font-serif text-[30px] font-normal leading-tight tracking-[-0.02em] text-[#141414]"
          )}>
          {pageTitle}
        </h1>
        {cta}
      </div>
      {children}
    </div>
  );
};
