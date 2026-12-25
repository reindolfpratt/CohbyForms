import Link from "next/link";
import { redirect } from "next/navigation";
import { getSuperAdmin } from "@/lib/user/super-admin";
import { CohbyMark, CohbyWordmark } from "@/modules/ui/components/logo";
import { ToasterClient } from "@/modules/ui/components/toaster-client";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await getSuperAdmin();

  if (!admin) {
    return redirect("/");
  }

  return (
    <div className="flex h-screen flex-col bg-[#f7f8fb] text-[#141414]">
      <nav className="sticky top-0 z-10 flex h-[64px] items-center justify-between border-b border-white/[0.08] bg-[#141414] px-6 text-white">
        <div className="flex items-center gap-7">
          <Link href="/admin" className="flex items-center gap-2 text-[21px] leading-none">
            <CohbyMark className="h-5 w-5 text-white" />
            <CohbyWordmark tone="light" suffix="admin" />
          </Link>
          <div className="flex gap-1.5">
            <Link
              href="/admin"
              className="rounded-full px-4 py-1.5 text-[13px] font-medium text-[#b1bcd2] transition-colors hover:bg-white/[0.08] hover:text-white">
              Overview
            </Link>
            <Link
              href="/admin/integrations"
              className="rounded-full px-4 py-1.5 text-[13px] font-medium text-[#b1bcd2] transition-colors hover:bg-white/[0.08] hover:text-white">
              Integrations
            </Link>
            <Link
              href="/admin/users"
              className="rounded-full px-4 py-1.5 text-[13px] font-medium text-[#b1bcd2] transition-colors hover:bg-white/[0.08] hover:text-white">
              Users
            </Link>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden text-xs text-[#b1bcd2] sm:inline">{admin.email}</span>
          <Link
            href="/"
            className="hark-pill-dark inline-flex h-9 items-center justify-center rounded-full px-4 text-xs font-medium">
            Exit Admin
          </Link>
        </div>
      </nav>
      <main className="mx-auto w-full max-w-[1352px] flex-1 overflow-auto p-6 sm:p-8">
        <ToasterClient />
        {children}
      </main>
    </div>
  );
}
