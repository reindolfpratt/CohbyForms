import Link from "next/link";
import { CohbyMark } from "@/modules/ui/components/logo";

export const Footer = () => {
  return (
    <footer className="bg-[#141414] text-[#b1bcd2]">
      <div className="mx-auto max-w-[1352px] px-6 pb-12 pt-16 sm:px-10">
        {/* Top Row: Minimal Mark Left, 3 Clean Columns Right (Hark Footer Cadence) */}
        <div className="flex flex-col justify-between gap-12 pb-16 md:flex-row">
          <div>
            <Link
              href="/"
              aria-label="CohbyForm home"
              className="inline-flex items-center gap-2.5 text-white transition-opacity hover:opacity-80">
              <CohbyMark className="h-7 w-7" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 md:w-[440px]">
            <div>
              <h3 className="text-xs font-medium text-[#7b8499]">Product</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-white/85">
                <li>
                  <Link href="/#features" className="transition-colors hover:text-white">
                    Features
                  </Link>
                </li>
                <li>
                  <Link href="/#integrations" className="transition-colors hover:text-white">
                    Integrations
                  </Link>
                </li>
                <li>
                  <Link href="/#pricing" className="transition-colors hover:text-white">
                    Pricing
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-medium text-[#7b8499]">Account</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-white/85">
                <li>
                  <Link href="/auth/signup" className="transition-colors hover:text-white">
                    Get started
                  </Link>
                </li>
                <li>
                  <Link href="/auth/login" className="transition-colors hover:text-white">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link href="/auth/forgot-password" className="transition-colors hover:text-white">
                    Reset password
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-medium text-[#7b8499]">Legal</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-white/85">
                <li>
                  <Link href="/terms" className="transition-colors hover:text-white">
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="transition-colors hover:text-white">
                    Privacy Policy
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Hairline Bar */}
        <div className="flex flex-col items-start justify-between gap-6 border-t border-white/[0.08] pt-8 md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/auth/signup"
              className="hark-pill-dark inline-flex h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-5 text-xs font-medium">
              Get started
            </Link>
            <Link
              href="/auth/login"
              className="hark-pill-dark inline-flex h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-5 text-xs font-medium">
              Sign in
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <div className="flex items-center gap-3">
              <span className="text-[#7b8499]">Social</span>
              <Link
                href="https://www.instagram.com/cohby_consulting_services?igsh=dWU5NXZkY210bHZi&utm_source=qr"
                target="_blank"
                rel="noopener noreferrer"
                className="text-white/80 transition-colors hover:text-white">
                Instagram
              </Link>
              <Link
                href="https://x.com/cohbyconsulting?s=21&t=XzWSx2DqfXOZWFoIOEBRYA"
                target="_blank"
                rel="noopener noreferrer"
                className="text-white/80 transition-colors hover:text-white">
                X
              </Link>
              <Link
                href="https://www.linkedin.com/company/cohby-consulting-services/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-white/80 transition-colors hover:text-white">
                LinkedIn
              </Link>
            </div>
            <span className="text-[#7b8499]">CohbyForm © {new Date().getFullYear()}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
