import { LockIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/modules/ui/components/button";

interface CardProps {
  connectText?: string;
  connectHref?: string;
  connectNewTab?: boolean;
  docsText?: string;
  docsHref?: string;
  docsNewTab?: boolean;
  label: string;
  description: string;
  icon?: React.ReactNode;
  connected?: boolean;
  statusText?: string;
  disabled?: boolean;
  isLocked?: boolean;
}

export type { CardProps };

export const Card: React.FC<CardProps> = ({
  connectText,
  connectHref,
  connectNewTab,
  docsText,
  docsHref,
  docsNewTab,
  label,
  description,
  icon,
  connected,
  statusText,
  disabled,
  isLocked,
}) => (
  <div className="relative rounded-2xl border border-black/[0.08] bg-white p-5 text-left transition-[border-color,background-color] duration-200 hover:border-black/20">
    {connected != undefined && statusText != undefined && (
      <div className="absolute right-4 top-4 flex items-center rounded-full border border-black/[0.06] bg-[#f3f5fa] px-2.5 py-1 text-xs font-medium text-[#525b6e]">
        {connected === true ? (
          <span className="relative mr-1.5 flex h-2 w-2">
            <span className="animate-ping-slow absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75"></span>
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
          </span>
        ) : (
          <span className="relative mr-1.5 flex h-2 w-2">
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#8994aa]"></span>
          </span>
        )}
        {statusText}
      </div>
    )}

    {icon && <div className="mb-5 h-8 w-8">{icon}</div>}
    <h3 className="font-serif text-xl font-normal tracking-[-0.01em] text-[#141414]">{label}</h3>
    <p className="mt-1 text-xs leading-relaxed text-[#647084]">{description}</p>
    <div className="mt-4 flex space-x-2">
      {connectHref && (
        <Button disabled={disabled} size="sm">
          <Link href={connectHref} target={connectNewTab ? "_blank" : "_self"}>
            <div className="flex items-center gap-2">
              {isLocked && <LockIcon className="h-4 w-4" />}
              {connectText}
            </div>
          </Link>
        </Button>
      )}
      {docsHref && (
        <Button disabled={disabled} size="sm" variant="secondary">
          <Link href={docsHref} target={docsNewTab ? "_blank" : "_self"}>
            {docsText}
          </Link>
        </Button>
      )}
    </div>
  </div>
);
