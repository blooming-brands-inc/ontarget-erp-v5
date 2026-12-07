import Link from "next/link";

export function FinalCta() {
  return (
    <section
      aria-labelledby="trial-cta-heading"
      className="bg-ot-inverse py-16 text-ot-on-inverse md:py-24"
    >
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 px-6 text-center">
        <h2
          id="trial-cta-heading"
          className="text-balance font-ot-display text-ot-headline-sm md:text-ot-headline"
        >
          Turn operational compliance into your strongest competitive advantage.
        </h2>
        <p className="max-w-prose text-pretty font-ot-body text-ot-body-lg text-ot-on-inverse-muted">
          Launch your 30-day free trial with live Hedera Consensus notarization in
          under five minutes.
        </p>
        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <Link
            href="/register"
            className="inline-flex items-center justify-center gap-2 rounded-ot-sm bg-ot-accent px-5 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-surface-1 hover:text-ot-fg"
          >
            Start Free Trial
          </Link>
          <Link
            href="/demo"
            className="inline-flex items-center justify-center gap-2 rounded-ot-sm border border-ot-on-inverse-muted px-5 py-2.5 font-ot-display text-ot-label text-ot-on-inverse transition-colors duration-[120ms] hover:border-ot-accent hover:text-ot-accent"
          >
            Explore the live demo
          </Link>
        </div>
        <p className="font-ot-body text-ot-body text-ot-on-inverse-muted">
          No signup — a fully populated tenant you can click through as an
          admin, a manager or a field technician.
        </p>
      </div>
    </section>
  );
}
