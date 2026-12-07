import type { Metadata } from "next";
import Link from "next/link";
import { DemoAccessButton } from "@/components/demo-access";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, DEMO_ROLES } from "@/lib/demo";

export const metadata: Metadata = {
  title: "Live ERP Demo — OnTarget ERP",
  description:
    "Open a fully populated OnTarget ERP tenant as an admin, a manager or a field technician. No signup, read-only demo.",
};

export default function DemoPage() {
  return (
    <main className="ot-root min-h-screen text-ot-fg">
      <section className="mx-auto max-w-5xl px-6 pt-16 md:pt-24">
        <p className="font-ot-display text-ot-label uppercase tracking-[0.14em] text-ot-accent">
          Live product demo
        </p>
        <h1 className="mt-3 text-balance font-ot-display text-ot-headline-sm md:text-ot-headline">
          Step inside a running ERP tenant.
        </h1>
        <p className="mt-4 max-w-prose text-pretty font-ot-body text-ot-body-lg text-ot-fg-muted">
          This is Ironbridge Mechanical, a commercial HVAC contractor in Lowell,
          Massachusetts with a twelve-person crew. Pick a seat and click around —
          the catalog, orders, invoices, projects, timesheets and payroll are all
          real records in a real tenant. Nothing you do is saved: the demo is
          read-only.
        </p>
      </section>

      <section className="mx-auto grid max-w-5xl gap-4 px-6 pt-10 md:grid-cols-3">
        {DEMO_ROLES.map((role) => {
          const account = DEMO_ACCOUNTS[role];
          return (
            <div
              key={role}
              className="flex flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-5"
            >
              <div>
                <h2 className="font-ot-display text-ot-title text-ot-fg">
                  {account.title}
                </h2>
                <p className="mt-1 font-ot-body text-ot-body text-ot-fg-muted">
                  {account.summary}
                </p>
              </div>
              <DemoAccessButton role={role} />
              <p className="mt-auto font-ot-body text-ot-label-sm text-ot-fg-muted">
                {account.email}
              </p>
            </div>
          );
        })}
      </section>

      <section className="mx-auto max-w-5xl px-6 py-12">
        <div className="rounded-ot-md border border-ot-line p-5">
          <h2 className="font-ot-display text-ot-title">What is seeded</h2>
          <ul className="mt-3 grid gap-2 font-ot-body text-ot-body text-ot-fg-muted md:grid-cols-2">
            <li>12 employees with job titles, pay rates and hire dates</li>
            <li>8 catalog products and 6 billable services</li>
            <li>12 invoices across paid, sent, overdue and draft</li>
            <li>10 storefront orders with line items and fulfillment status</li>
            <li>6 active projects with tasks, teams and budgets</li>
            <li>Two weeks of timesheet entries ready for payroll</li>
            <li>Customer testimonials and inbound leads</li>
            <li>Two company locations with live addresses</li>
          </ul>
          <p className="mt-4 font-ot-body text-ot-label-sm text-ot-fg-muted">
            Prefer the normal login form? Sign in with any address above and the
            password <code className="font-ot-mono">{DEMO_PASSWORD}</code>.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-20">
        <div className="flex flex-col items-start gap-3 rounded-ot-md bg-ot-inverse p-6 text-ot-on-inverse md:flex-row md:items-center md:justify-between">
          <p className="font-ot-body text-ot-body-lg">
            Want this running on your own numbers?
          </p>
          <Link
            href="/register"
            className="inline-flex items-center justify-center rounded-ot-sm bg-ot-accent px-5 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-surface-1 hover:text-ot-fg"
          >
            Start a 30-day free trial
          </Link>
        </div>
      </section>
    </main>
  );
}
