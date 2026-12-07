import Link from "next/link";

const PRIMARY_LINK =
  "inline-flex items-center justify-center gap-2 rounded-ot-sm bg-ot-accent px-5 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-inverse hover:text-ot-on-inverse";

const SECONDARY_LINK =
  "inline-flex items-center justify-center gap-2 rounded-ot-sm border border-ot-line-strong bg-ot-surface-1 px-5 py-2.5 font-ot-display text-ot-label text-ot-fg transition-colors duration-[120ms] hover:bg-ot-surface-2";

/**
 * Every figure here is enforced by code, not copied from a design: the 30-day
 * trial is `trialDays = 30` in `app/api/auth/register/route.ts`, signup runs
 * without a payment method, and $999 is ESSENTIAL's monthly price in
 * `lib/plan-prices.ts` (the same constant the Stripe charge is validated
 * against).
 */
const HERO_STATS = [
  { label: "TRIAL", value: "30 days" },
  { label: "CARD TO START", value: "None" },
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
              MULTI-ENTITY ERP · BUILT FOR OWNER-LED COMPANIES
            </span>
          </p>

          <h1
            id="hero-heading"
            className="font-ot-display text-ot-display-sm text-balance text-ot-fg md:text-ot-display"
          >
            Run payroll, projects, books and your storefront from one system.
          </h1>

          <p className="max-w-prose text-pretty font-ot-body text-ot-body-lg text-ot-fg-muted">
            OnTarget ERP is one database for a company that has outgrown
            spreadsheets: HR and payroll, project and time tracking, a ledger with
            invoices and Stripe payments, CRM, document storage, an online store
            and an AI site builder. Each company keeps its own books under one
            login. Optionally, a company can anchor a record&apos;s hash to Hedera
            so an outsider can confirm the record has not changed since it was
            written — without ever seeing what is in it.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <Link href="/register" className={PRIMARY_LINK}>
              Start 30-day trial
            </Link>
            <a href="#capabilities" className={SECONDARY_LINK}>
              See what&apos;s included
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
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ot-line pb-4">
              <div>
                <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
                  HEDERA ANCHORING · OPT-IN PER COMPANY
                </p>
                <h2 className="text-balance font-ot-display text-ot-title text-ot-fg">
                  What an anchor publishes
                </h2>
              </div>
            </header>

            <div className="flex flex-col gap-2 rounded-ot-md border border-ot-line bg-ot-surface-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-balance font-ot-display text-ot-title text-ot-fg">
                  Stays in your database
                </h3>
                <span className="inline-flex shrink-0 items-center rounded-full bg-ot-surface-1 px-2.5 py-0.5 font-ot-display text-ot-label-sm text-ot-fg-muted">
                  PRIVATE
                </span>
              </div>
              <p className="font-ot-body text-ot-body text-ot-fg-muted">
                Invoice totals, line items, customer names, supplier rates, staff
                pay and every attached document. None of it is sent anywhere.
              </p>
            </div>

            <div className="flex flex-col gap-2 rounded-ot-md bg-ot-inverse p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-balance font-ot-display text-ot-title text-ot-on-inverse">
                  Published to Hedera
                </h3>
                <span className="inline-flex shrink-0 items-center rounded-full bg-ot-accent-soft px-2.5 py-0.5 font-ot-display text-ot-label-sm text-ot-accent-soft-fg">
                  VERIFIABLE
                </span>
              </div>
              <p className="font-ot-body text-ot-body text-ot-on-inverse-muted">
                A SHA-256 digest of one record plus its consensus timestamp. Anyone
                can look it up on Hedera&apos;s public explorer and hash the record
                they were given to check it still matches.
              </p>
            </div>

            <p className="font-ot-body text-ot-label-sm text-ot-fg-muted">
              Anchoring is a per-company setting, off until you enable it. It proves
              a record existed and has not changed — it is not a credit score, an
              audit opinion or a regulatory filing.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
