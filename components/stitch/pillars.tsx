import { CalendarClock, Landmark, Store } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Pillar = {
  title: string;
  kicker: string;
  body: string;
  icon: LucideIcon;
};

/**
 * Plain-language capabilities. Each one maps to tables that exist in
 * prisma/schema.prisma: staff/time/payroll, ledger/invoices/payments,
 * products/carts/orders/pages/files.
 */
const PILLARS: Pillar[] = [
  {
    title: "Your people and their pay",
    kicker: "STAFF, HOURS, PAYROLL",
    body: "Add your staff and their documents. They clock in and out. Pay runs are grouped by the state or country each person works in, and the cost lands in your books by itself.",
    icon: CalendarClock,
  },
  {
    title: "Your money, in and out",
    kicker: "INVOICES, PAYMENTS, BOOKS",
    body: "Send an invoice, take a card payment, record what you spend. It all goes into one ledger, so the month-end numbers come from one place instead of three.",
    icon: Landmark,
  },
  {
    title: "Your shop and your website",
    kicker: "STORE, BLOG, FILES",
    body: "Sell products or services, publish articles, and build a site with AI help. Customer files sit in the same system, encrypted, with an archive for the ones you stop using.",
    icon: Store,
  },
];

/**
 * The fit test is derived from plan limits (1/3/10 companies, 10/50/100 seats),
 * so it describes the customer those plans are built for.
 */
const FIT = [
  "You have ten to fifty people on payroll.",
  "Your books live in a spreadsheet, in QuickBooks, and in a separate invoicing tool.",
  "You sell something: products, services, or both.",
  "You want the work and the money in one place, not one more dashboard.",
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
            WHAT YOU GET
          </p>
          <h2
            id="capabilities-heading"
            className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
          >
            Three jobs, one login
          </h2>
          <p className="text-pretty font-ot-body text-ot-body text-ot-fg-muted">
            Most companies buy a tool for each job. Then the tools stop agreeing
            with each other. Here they share one database and one set of
            permissions, so a pay run and an invoice are counted the same way.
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
              Four sentences: if they are true, try it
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
