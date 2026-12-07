import Link from "next/link";

const PRIMARY_LINK =
  "inline-flex items-center justify-center gap-2 rounded-ot-sm bg-ot-accent px-5 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-inverse hover:text-ot-on-inverse";

const SECONDARY_LINK =
  "inline-flex items-center justify-center gap-2 rounded-ot-sm border border-ot-line-strong bg-ot-surface-1 px-5 py-2.5 font-ot-display text-ot-label text-ot-fg transition-colors duration-[120ms] hover:bg-ot-surface-2";

/**
 * Plain-language hero. Every number is enforced elsewhere: 30-day trial
 * (app/api/auth/register/route.ts), no payment method at signup, $999 entry
 * price (lib/plan-prices.ts).
 */
const HERO_STATS = [
  { label: "FREE FOR", value: "30 days" },
  { label: "CARD NEEDED", value: "None" },
  { label: "PLANS FROM", value: "$999/mo" },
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
              ONE SYSTEM TO RUN A WHOLE COMPANY
            </span>
          </p>

          <h1
            id="hero-heading"
            className="font-ot-display text-ot-display-sm text-balance text-ot-fg md:text-ot-display"
          >
            Run your whole company in one place.
          </h1>

          <p className="max-w-prose text-pretty font-ot-body text-ot-body-lg text-ot-fg-muted">
            Pay your staff. Track your projects. Send invoices. Run your online
            shop. Keep your files. It is all one system, with one login. If you own
            more than one company, each one keeps its own books. And if you ever
            need to prove a record has not been changed, you can.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <Link href="/register" className={PRIMARY_LINK}>
              Try it free for 30 days
            </Link>
            <a href="#capabilities" className={SECONDARY_LINK}>
              See what is inside
            </a>
          </div>

          <dl className="grid max-w-xl grid-cols-3 gap-4 border-t border-ot-line pt-4">
            {HERO_STATS.map((stat) => (
              <div key={stat.label}>
                <dt className="font-ot-display text-ot-label-sm text-ot-fg-muted">
                  {stat.label}
                </dt>
                <dd className="font-ot-display text-ot-title tabular-nums text-ot-fg">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="lg:col-span-5">
          <article className="flex flex-col gap-6 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6">
            <header className="border-b border-ot-line pb-4">
              <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
                HOW THE PROOF WORKS
              </p>
              <h2 className="text-balance font-ot-display text-ot-title text-ot-fg">
                A fingerprint, not a copy
              </h2>
            </header>

            <div className="flex flex-col gap-2 rounded-ot-md border border-ot-line bg-ot-surface-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-balance font-ot-display text-ot-title text-ot-fg">
                  Stays with you
                </h3>
                <span className="inline-flex shrink-0 items-center rounded-full bg-ot-surface-1 px-2.5 py-0.5 font-ot-display text-ot-label-sm text-ot-fg-muted">
                  PRIVATE
                </span>
              </div>
              <p className="font-ot-body text-ot-body text-ot-fg-muted">
                The invoice, the pay run, the customer names, the amounts, the
                files. None of it is sent anywhere.
              </p>
            </div>

            <div className="flex flex-col gap-2 rounded-ot-md bg-ot-inverse p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-balance font-ot-display text-ot-title text-ot-on-inverse">
                  Goes on the ledger
                </h3>
                <span className="inline-flex shrink-0 items-center rounded-full bg-ot-accent-soft px-2.5 py-0.5 font-ot-display text-ot-label-sm text-ot-accent-soft-fg">
                  PUBLIC
                </span>
              </div>
              <p className="font-ot-body text-ot-body text-ot-on-inverse-muted">
                A long code built from the record, plus the exact time. Change one
                number in the record and the code changes. Anyone can check that,
                and nobody learns what was in the record.
              </p>
            </div>

            <p className="font-ot-body text-ot-label-sm text-ot-fg-muted">
              This is off until you turn it on. It proves a record existed and has
              not been edited. It is not a credit score and it is not an audit.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
