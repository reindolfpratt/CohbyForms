import Link from "next/link";

export const Stats = () => {
  return (
    <section className="bg-[#141414] px-6 py-28 text-center sm:px-10 lg:py-40">
      <div className="mx-auto max-w-[820px]">
        <h2 className="font-serif text-[clamp(2.4rem,4.6vw,4rem)] font-normal leading-[1.12] tracking-[-0.02em] text-white [text-wrap:balance]">
          Enterprise capability. Complete ownership.
        </h2>
        <p className="mx-auto mt-6 max-w-[54ch] text-[17px] leading-[1.55] text-[#b1bcd2] [text-wrap:pretty]">
          Strict multi-tenant isolation, signed OAuth state verification, server-side rate limiting, and
          proxied file storage keep every workspace private from first form to millions of responses.
        </p>
        <div className="mt-10 flex justify-center">
          <Link
            href="/privacy"
            className="hark-pill-dark inline-flex h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-6 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
            Security &amp; privacy at CohbyForm
          </Link>
        </div>
      </div>
    </section>
  );
};
