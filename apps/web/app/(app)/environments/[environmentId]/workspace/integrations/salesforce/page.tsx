import { ConnectedAppPage } from "@/app/(app)/environments/[environmentId]/workspace/integrations/connected-apps/components/ConnectedAppPage";

const Page = async (props: { params: Promise<{ environmentId: string }> }) => {
  const { environmentId } = await props.params;
  return <ConnectedAppPage environmentId={environmentId} app="salesforce" />;
};

export default Page;
