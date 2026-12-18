"use client";

import {
  ChevronRightIcon,
  Cog,
  LogOutIcon,
  MessageCircle,
  ShieldCheck,
  UserCircleIcon,
  UserIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { TEnvironment } from "@formbricks/types/environment";
import { TOrganizationRole } from "@formbricks/types/memberships";
import { TOrganization } from "@formbricks/types/organizations";
import { TUser } from "@formbricks/types/user";
import { ProjectAndOrgSwitch } from "@/app/(app)/environments/[environmentId]/components/project-and-org-switch";
import { cn } from "@/lib/cn";
import { getAccessFlags } from "@/lib/membership/utils";
import { useSignOut } from "@/modules/auth/hooks/use-sign-out";
import { ProfileAvatar } from "@/modules/ui/components/avatars";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/modules/ui/components/dropdown-menu";
import { CohbyMark, CohbyWordmark } from "@/modules/ui/components/logo";

interface JotformHeaderProps {
  environment: TEnvironment;
  user: TUser;
  organization: TOrganization;
  project: { id: string; name: string };
  environments: TEnvironment[];
  isFormbricksCloud: boolean;
  membershipRole?: TOrganizationRole;
  publicDomain: string;
  isMultiOrgEnabled: boolean;
  organizationProjectsLimit: number;
  isLicenseActive: boolean;
  isAccessControlAllowed: boolean;
}

export const JotformHeader = ({
  environment,
  organization,
  user,
  project,
  environments,
  isFormbricksCloud,
  membershipRole,
  publicDomain,
  isMultiOrgEnabled,
  organizationProjectsLimit,
  isLicenseActive,
  isAccessControlAllowed,
}: JotformHeaderProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useTranslation();
  const { signOut: signOutWithAudit } = useSignOut({ id: user.id, email: user.email });

  const { isMember, isBilling, isManager, isOwner } = getAccessFlags(membershipRole);
  const isOwnerOrManager = isOwner || isManager;

  const mainNavigation = useMemo(
    () => [
      {
        name: t("common.surveys"),
        href: `/environments/${environment.id}/surveys`,
        icon: MessageCircle,
        isActive: pathname?.includes("/surveys"),
        isHidden: false,
      },
      {
        href: `/environments/${environment.id}/contacts`,
        name: t("common.contacts"),
        icon: UserIcon,
        isActive: pathname?.includes("/contacts") || pathname?.includes("/segments"),
      },
      {
        name: t("common.configuration"),
        href: `/environments/${environment.id}/workspace/general`,
        icon: Cog,
        isActive: pathname?.includes("/project"),
      },
    ],
    [t, environment.id, pathname]
  );

  const isSuperAdmin = user.email === "reindolfpratt@gmail.com" || user.role === "super_admin";

  if (isSuperAdmin) {
    mainNavigation.push({
      name: "Super Admin",
      href: "/admin",
      icon: ShieldCheck,
      isActive: pathname?.includes("/admin"),
      isHidden: false,
    });
  }

  const dropdownNavigation: { label: string; href: string; icon: React.ElementType; target?: string }[] = [
    {
      label: t("common.account"),
      href: `/environments/${environment.id}/settings/profile`,
      icon: UserCircleIcon,
    },
    ...(isSuperAdmin
      ? [
          {
            label: "Super Admin",
            href: "/admin",
            icon: ShieldCheck,
          },
        ]
      : []),
  ];

  const mainNavigationLink = `/environments/${environment.id}/${isBilling ? "settings/billing/" : "surveys/"}`;

  return (
    <header className="flex h-[64px] w-full shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#141414] px-5 text-white">
      {/* Left Side: Editorial Wordmark + Pill Navigation */}
      <div className="flex items-center gap-7">
        {/* Logo */}
        <Link
          href={mainNavigationLink}
          className="flex items-center gap-2 rounded-full py-1 text-[21px] leading-none transition-opacity hover:opacity-90">
          <CohbyMark className="h-5 w-5 text-white" />
          <CohbyWordmark tone="light" suffix="forms" />
        </Link>

        {/* Navigation Links */}
        {!isBilling && (
          <nav className="hidden items-center gap-1.5 md:flex">
            {mainNavigation.map(
              (item) =>
                !item.isHidden && (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] font-medium transition-[background-color,color,transform] duration-200 active:scale-[0.97]",
                      item.isActive
                        ? "bg-white text-[#141414]"
                        : "text-[#b1bcd2] hover:bg-white/[0.08] hover:text-white"
                    )}>
                    <item.icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {item.name}
                  </Link>
                )
            )}
          </nav>
        )}
      </div>

      {/* Right Side: Project Switcher + User Profile */}
      <div className="flex items-center gap-3.5">
        {/* Project Switcher - Styled for Hark Charcoal Header */}
        <div className="hidden md:block [&_.text-slate-500]:text-[#b1bcd2] [&_a:hover]:text-white [&_button:hover]:text-white">
          <ProjectAndOrgSwitch
            currentEnvironmentId={environment.id}
            environments={environments}
            currentOrganizationId={organization.id}
            currentProjectId={project.id}
            isMultiOrgEnabled={isMultiOrgEnabled}
            organizationProjectsLimit={organizationProjectsLimit}
            isFormbricksCloud={isFormbricksCloud}
            isLicenseActive={isLicenseActive}
            isOwnerOrManager={isOwnerOrManager}
            isMember={isMember}
            isAccessControlAllowed={isAccessControlAllowed}
          />
        </div>

        {/* User Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild className="focus:outline-none">
            <div className="flex cursor-pointer items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#1e1f24] p-1 pr-2.5 transition-[background-color,border-color] duration-200 hover:border-white/20 hover:bg-[#2a2b34]">
              <ProfileAvatar userId={user.id} />
              <ChevronRightIcon className="h-3.5 w-3.5 text-[#b1bcd2]" />
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <div className="mb-1 flex items-center gap-2.5 border-b border-black/[0.06] px-2.5 py-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f3f5fa]">
                <UserIcon className="h-4 w-4 text-[#525b6e]" />
              </div>
              <div className="flex flex-col overflow-hidden">
                <span className="truncate text-sm font-medium text-[#141414]">{user.name}</span>
                <span className="truncate text-xs text-[#647084]">{user.email}</span>
              </div>
            </div>
            {dropdownNavigation.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                target={link.target ?? undefined}
                rel={link.target === "_blank" ? "noopener noreferrer" : undefined}>
                <DropdownMenuItem>
                  <link.icon className="mr-2 h-4 w-4" />
                  {link.label}
                </DropdownMenuItem>
              </Link>
            ))}
            <DropdownMenuItem
              onClick={async () => {
                const homeUrl = `${publicDomain}/`;
                await signOutWithAudit({
                  reason: "user_initiated",
                  redirectUrl: homeUrl,
                  organizationId: organization.id,
                  redirect: false,
                  callbackUrl: homeUrl,
                  clearEnvironmentId: true,
                });
                router.push(homeUrl);
              }}
              className="text-red-600 focus:bg-red-50 focus:text-red-600">
              <LogOutIcon className="mr-2 h-4 w-4" />
              {t("common.logout")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};
