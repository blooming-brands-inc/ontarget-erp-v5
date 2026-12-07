import { CalendarClock, Landmark, Store } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Pillar = {
  title: string;
  kicker: string;
  body: string;
  icon: LucideIcon;
};

/**
 * Each pillar maps to modules that exist in `prisma/schema.prisma`:
 *   workforce -> CompanyStaff, TimeEntry, PayrollEntry, PayrollJurisdiction
 *   finance   -> Ledger, LedgerInvoice, AccountingEntry, Invoice, Payment
 *   commerce  -> Product, Service, Cart, StorefrontOrder, V4Website, FileRecord
 */
const PILLARS: Pillar[] = [
  {
    title: "Workforce & payroll",
    kicker: "HR, TIME & PAY",
    body: "Staff records with job titles, pay rates and employment documents; clock-in and time entries; payroll runs grouped by jurisdiction so each entity pays the right rates.",
    icon: CalendarClock,
  },
  {
    title: "Books, invoices & payments",
    kicker: "LEDGER & CASH",
    body: "A company ledger with orders, invoices, expenses and accounting entries, plus Stripe payments and per-company gateways — so revenue, payroll and expenses post to the same place you report from.",
    icon: Landmark,
  },
  {
    title: "Storefront & publishing",
    kicker: "SELL & PUBLISH",
    body: "Products, services, carts and orders alongside a business blog and an AI-assisted site builder. Customer files live in the same system, with encrypted object storage and a cold archive for what you stop touching.",
    icon: Store,
  },
];

/**
 * The customer the plan limits actually fit: ESSENTIAL is one company and ten
 * seats, GROWTH is three companies and fifty, so the entry point is a company
 * with real payroll and real books - not a solo operator and not a 500-person
 * enterprise.
 */
const FIT = [
  "Ten to fifty people on payroll, across one or a few legal entities",
  "Revenue, payroll and expenses living in spreadsheets, QuickBooks and a separate invoicing tool",
  "A storefront or website you publish yourself, with products or services to sell",
  "An owner or operations lead who wants the work and the books in one place, not another dashboard",
];

export function Pillars() {
  return (
    <section
      id="capabilities"
      aria-labelledby="capabilities-heading"
      className="scroll-mt-24 border-b border-ot-line bg-ot-surface py-16 md:py-24"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
        <div className="flex max-w-2xl flex-col gap-2">
          <p className="font-ot-display text-ot-label-sm text-ot-accent">
            WHAT YOU ACTUALLY GET
          </p>
          <h2
            id="capabilities-heading"
            className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
          >
            The work that used to need five subscriptions
          </h2>
          <p className="text-pretty font-ot-body text-ot-body text-ot-fg-muted">
            One login, one database, one set of permissions. Every company you add
            keeps its own books, staff and customers while you keep a single view of
            all of them.
          </p>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.title}
                className="flex h-full flex-col gap-4 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
              >
                <header className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-ot-display text-ot-title text-ot-fg">
                      {pillar.title}
                    </h3>
                    <p className="font-ot-display text-ot-label-sm text-ot-accent">
                      {pillar.kicker}
                    </p>
                  </div>
                  <Icon
                    aria-hidden="true"
                    className="h-6 w-6 shrink-0 text-ot-accent"
                  />
                </header>
                <p className="font-ot-body text-ot-body text-ot-fg-muted">
                  {pillar.body}
                </p>
              </article>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6 md:grid-cols-2">
          <div>
            <p className="font-ot-display text-ot-label-sm text-ot-accent">
              WHO IT IS FOR
            </p>
            <h3 className="text-balance font-ot-display text-ot-title text-ot-fg">
              If this is your company, the trial will tell you in a week
            </h3>
          </div>
          <ul className="flex flex-col gap-2">
            {FIT.map((line) => (
              <li
                key={line}
                className="flex gap-2 font-ot-body text-ot-body text-ot-fg-muted"
              >
                <span aria-hidden="true" className="text-ot-accent">
                  —
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
