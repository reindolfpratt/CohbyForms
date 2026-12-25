import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Toaster } from "react-hot-toast";
import { getIsFreshInstance } from "@/lib/instance/service";
import { getCanCreateOrganizations } from "@/lib/organization/access";
import { authOptions } from "@/modules/auth/lib/authOptions";

export const AuthLayout = async ({ children }: { children: React.ReactNode }) => {
  const [session, isFreshInstance, isMultiOrgEnabled] = await Promise.all([
    getServerSession(authOptions),
    getIsFreshInstance(),
    getCanCreateOrganizations(),
  ]);

  if (session) {
    redirect(`/`);
  }

  if (isFreshInstance && !isMultiOrgEnabled) {
    redirect("/setup/intro");
  }
  return (
    <>
      <Toaster />
      <div className="min-h-dvh bg-[#141414] text-white">
        <div className="isolate">
          <div className="flex min-h-dvh">{children}</div>
        </div>
      </div>
    </>
  );
};
