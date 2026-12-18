import Image from "next/image";
import Link from "next/link";

export const CTASection = () => {
  return (
    <section className="relative overflow-hidden bg-[#141414] px-6 py-32 text-center sm:px-10 lg:py-44">
      {/* Subtle Twilight Horizon Wash rising softly from bottom */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <Image
          src="/images/hark/sky-twilight.jpg"
          alt=""
          fill
          sizes="100vw"
          className="object-cover object-bottom opacity-35"
        />
        <div
          className="absolute inset-0"
          style={{
            background: "linear-gradient(to bottom, #141414 0%, rgba(20,20,20,0.55) 55%, #141414 100%)",
          }}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-[680px]">
        <h2 className="font-serif text-[clamp(2.4rem,4.8vw,4.1rem)] font-normal leading-[1.12] tracking-[-0.02em] text-white [text-wrap:balance]">
          Sign up for CohbyForm
        </h2>
        <p className="mx-auto mt-5 max-w-[44ch] text-[17px] leading-[1.5] text-[#b1bcd2]">
          Create your first conversational form in minutes. No credit card required.
        </p>

        <div className="mx-auto mt-10 flex max-w-[360px] flex-col gap-3">
          <Link
            href="/auth/signup"
            className="hark-pill-light flex h-12 w-full cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-6 text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            Get started
          </Link>
          <Link
            href="/auth/login"
            className="hark-pill-dark flex h-12 w-full cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-6 text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
            Sign in
          </Link>
        </div>

        <p className="mt-7 text-xs text-[#7b8499]">
          By continuing, you agree to our{" "}
          <Link href="/terms" className="text-[#b1bcd2] underline underline-offset-2 hover:text-white">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-[#b1bcd2] underline underline-offset-2 hover:text-white">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </section>
  );
};
