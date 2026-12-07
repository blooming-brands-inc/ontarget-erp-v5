import Link from "next/link";

const PRIMARY_LINK =
  "inline-flex items-center justify-center gap-2 rounded-ot-sm bg-ot-accent px-5 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-inverse hover:text-ot-on-inverse";

const SECONDARY_LINK =
  "inline-flex items-center justify-center gap-2 rounded-ot-sm border border-ot-line-strong bg-ot-surface-1 px-5 py-2.5 font-ot-display text-ot-label text-ot-fg transition-colors duration-[120ms] hover:bg-ot-surface-2";

const HERO_STATS = [
  { label: "PII EXPOSED", value: "0 Bytes" },
  { label: "CONSENSUS FINALITY", value: "3.2 sec" },
  { label: "AUDIT TRAIL", value: "100%", accent: true },
];

export function Hero() {
  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="scroll-mt-24 border-b border-ot-line bg-ot-surface py-16 md:py-24"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-6 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-7">
          <p className="inline-flex items-center gap-2 self-start rounded-full bg-ot-accent-soft px-3 py-1 text-ot-accent-soft-fg">
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-full bg-ot-accent"
            />
            <span className="font-ot-display text-ot-label-sm">
              POWERED BY HEDERA CONSENSUS SERVICE
            </span>
          </p>

          <h1
            id="hero-heading"
            className="font-ot-display text-ot-display-sm text-balance text-ot-fg md:text-ot-display"
          >
            Prove operational honesty without exposing your books.
          </h1>

          <p className="max-w-prose text-pretty font-ot-body text-ot-body-lg text-ot-fg-muted">
            Built for $2M–$200M businesses handling third-party funds, multi-party
            revenue splits, and strict compliance. Every ledger event is hashed to
            Hedera to build a verifiable Business Trust Score — winning deals,
            credit, and regulatory sign-off without leaking customer PII or
            pricing.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <Link href="/register" className={PRIMARY_LINK}>
              Start Free Trial
            </Link>
            <a href="#ledger-log" className={SECONDARY_LINK}>
              Inspect Sample Ledger
            </a>
          </div>

          <dl className="grid max-w-xl grid-cols-3 gap-4 border-t border-ot-line pt-4">
            {HERO_STATS.map((stat) => (
              <div key={stat.label}>
                <dt className="font-ot-display text-ot-label-sm text-ot-fg-muted">
                  {stat.label}
                </dt>
                <dd
                  className={`font-ot-display text-ot-title tabular-nums ${
                    stat.accent ? "text-ot-accent" : "text-ot-fg"
                  }`}
                >
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="lg:col-span-5">
          <article className="flex flex-col gap-6 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ot-line pb-4">
              <div>
                <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
                  VERIFICATION BENCHMARK
                </p>
                <h2 className="text-balance font-ot-display text-ot-title text-ot-fg">
                  Mid-Market Credibility Gap
                </h2>
              </div>
              <span className="inline-flex shrink-0 items-center rounded-full bg-ot-inverse px-3 py-1 font-ot-display text-ot-label-sm tabular-nums text-ot-on-inverse">
                94.8 / 100
              </span>
            </header>

            <div className="flex flex-col gap-2 rounded-ot-md border border-ot-line bg-ot-surface-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-balance font-ot-display text-ot-title text-ot-fg">
                  Unverified Legacy ERP
                </h3>
                <span className="inline-flex shrink-0 items-center rounded-full bg-ot-danger-soft px-2.5 py-0.5 font-ot-display text-ot-label-sm text-ot-on-danger-soft">
                  MUTABLE
                </span>
              </div>
              <p className="font-ot-body text-ot-body text-ot-fg-muted">
                Manual CSV exports, 6-week third-party audit cycles, and raw invoice
                exposure to prove revenue splits.
              </p>
            </div>

            <div className="flex flex-col gap-2 rounded-ot-md bg-ot-inverse p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-balance font-ot-display text-ot-title text-ot-on-inverse">
                  OnTarget Trust Ledger
                </h3>
                <span className="inline-flex shrink-0 items-center rounded-full bg-ot-accent-soft px-2.5 py-0.5 font-ot-display text-ot-label-sm text-ot-accent-soft-fg">
                  HEDERA VERIFIED
                </span>
              </div>
              <p className="font-ot-body text-ot-body text-ot-on-inverse-muted">
                Cryptographic timestamps on Hedera Topic{" "}
                <span className="font-ot-mono text-ot-label-sm tabular-nums">
                  0.0.4829104
                </span>{" "}
                give lenders and regulators instant proof with zero PII leakage.
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
