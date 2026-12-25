import { SparklesIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrganizationSettingsNavbar } from "@/app/(app)/environments/[environmentId]/settings/(organization)/components/OrganizationSettingsNavbar";
import { isPaidPlan } from "@/lib/billing/plans";
import { IS_FORMBRICKS_CLOUD } from "@/lib/constants";
import { getTranslate } from "@/lingodotdev/server";
import { parseAIConfig } from "@/modules/ai/lib/crypto";
import { getEnvironmentAuth } from "@/modules/environments/lib/utils";
import { getOrganizationAIKeys } from "@/modules/survey/lib/organization";
import { Button } from "@/modules/ui/components/button";
import { PageContentWrapper } from "@/modules/ui/components/page-content-wrapper";
import { PageHeader } from "@/modules/ui/components/page-header";
import { AISettingsForm } from "./components/AISettingsForm";

const Page = async (props: { params: Promise<{ environmentId: string }> }) => {
  const params = await props.params;
  const t = await getTranslate();

  const { currentUserMembership, organization, isOwner, isManager } = await getEnvironmentAuth(
    params.environmentId
  );

  if (!isOwner && !isManager) {
    return notFound();
  }

  const isAIAllowed = isPaidPlan(organization.billing.plan);

  // Only which keys are saved goes to the browser, never the keys themselves
  const aiSettings = await getOrganizationAIKeys(organization.id);
  const savedKeys = parseAIConfig(aiSettings?.aiConfig).providers.map((provider) => provider.id);

  return (
    <PageContentWrapper>
      <PageHeader pageTitle={t("environments.settings.general.organization_settings")}>
        <OrganizationSettingsNavbar
          environmentId={params.environmentId}
          isFormbricksCloud={IS_FORMBRICKS_CLOUD}
          membershipRole={currentUserMembership?.role}
          activeId="ai"
        />
      </PageHeader>
      {isAIAllowed ? (
        <AISettingsForm
          organizationId={organization.id}
          initialIsAIEnabled={aiSettings?.isAIEnabled ?? false}
          initialSavedKeys={savedKeys}
        />
      ) : (
        <div className="flex h-[50vh] flex-col items-center justify-center space-y-6 rounded-xl border border-slate-300 bg-white p-12 text-center shadow-sm">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-slate-200 bg-slate-50">
            <SparklesIcon className="h-8 w-8 text-slate-400" />
          </div>
          <div className="max-w-md space-y-2">
            <h2 className="text-2xl font-bold text-slate-800">Unlock AI Capabilities</h2>
            <p className="text-slate-500">
              Generate surveys from prompts and analyze responses automatically with CohbyForm AI. Upgrade to
              our paid plans to unlock these features.
            </p>
          </div>
          <Button size="lg" className="px-8" asChild>
            <Link href={`/environments/${params.environmentId}/settings/billing`}>Upgrade Now</Link>
          </Button>
        </div>
      )}
    </PageContentWrapper>
  );
};

export default Page;
