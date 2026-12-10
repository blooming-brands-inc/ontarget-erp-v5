import type { Metadata } from "next";
import Link from "next/link";

import { SiteHeader } from "@/components/stitch/site-header";
import { SiteFooter } from "@/components/stitch/site-footer";

const REPO_URL = "https://github.com/blooming-brands-inc/ontarget-erp-v5";
const ISSUES_URL = `${REPO_URL}/issues`;

export const metadata: Metadata = {
  title: "Open source ERP — OnTarget ERP",
  description:
    "OnTarget ERP is MIT licensed. Read the code, run it on your own server, and change it to fit your company. Next.js, PostgreSQL and Prisma.",
};

const PRIMARY_LINK =
  "inline-flex items-center justify-center gap-2 rounded-ot-sm bg-ot-accent px-5 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-inverse hover:text-ot-on-inverse";

const SECONDARY_LINK =
  "inline-flex items-center justify-center gap-2 rounded-ot-sm border border-ot-line-strong bg-ot-surface-1 px-5 py-2.5 font-ot-display text-ot-label text-ot-fg transition-colors duration-[120ms] hover:bg-ot-surface-2";

const FACTS = [
  { label: "LICENSE", value: "MIT" },
  { label: "RUNTIME", value: "Node.js 22+" },
  { label: "DATABASE", value: "PostgreSQL" },
  { label: "DEPLOY", value: "Docker or Coolify" },
];

const STEPS = [
  {
    title: "Clone the repo",
    note: "Public, no account needed.",
    code: "git clone https://github.com/blooming-brands-inc/ontarget-erp-v5.git\ncd ontarget-erp-v5",
  },
  {
    title: "Install",
    note: "Installs dependencies and generates the database client.",
    code: "npm install",
  },
  {
    title: "Point it at a database",
    note: "Copy the sample file, then set DATABASE_URL, ENCRYPTION_KEY and SESSION_SECRET. Make a secret with: openssl rand -hex 32",
    code: "cp .env.example .env.local",
  },
  {
    title: "Create the schema and start",
    note: "The setup wizard opens on the first visit.",
    code: "npx prisma migrate deploy\nnpm run dev",
  },
];

const INSIDE = [
  {
    title: "Multi-company books",
    body: "One login, many companies. Each company keeps its own customers, invoices and ledger.",
  },
  {
    title: "Workforce and payroll",
    body: "Staff records, time tracking, timesheets and pay runs with the rates you set.",
  },
  {
    title: "Projects and work orders",
    body: "Plans, tasks and field jobs, with the hours and materials that go with them.",
  },
  {
    title: "Invoices and payments",
    body: "Quotes, invoices, receipts and payment records in one place.",
  },
  {
    title: "Online storefront",
    body: "A public shop that reads from the same catalog, orders and stock.",
  },
  {
    title: "Tamper proof records",
    body: "Optional: a fingerprint of each important record goes to a public ledger. Off by default.",
  },
];

const STACK = [
  { name: "Next.js 16", why: "Server rendering and API routes in one app." },
  { name: "React 19", why: "The interface." },
  { name: "PostgreSQL", why: "Your data stays in your own database." },
  { name: "Prisma 6", why: "Typed queries and checked-in migrations." },
  { name: "Tailwind CSS 4", why: "One design system for app and marketing pages." },
  { name: "Hedera", why: "Optional public proof for audit records." },
];

const WAYS = [
  {
    title: "Self-host it",
    body: "Clone, run, own it. No licence fee, no seat count, no vendor lock-in. MIT lets you change anything.",
    cta: { label: "Read the install guide", href: `${REPO_URL}#getting-started` },
  },
  {
    title: "Use the hosted demo",
    body: "Open a full tenant with example data. No signup, no card. See the whole system before you install it.",
    cta: { label: "Open the demo", href: "/demo" },
  },
  {
    title: "Contribute",
    body: "Found a bug or want a fix? Open an issue or send a pull request. Small, focused changes are easiest to review.",
    cta: { label: "Issues on GitHub", href: ISSUES_URL },
  },
];

export default function OpenSourcePage() {
  return (
    <div className="ot-root min-h-screen">
      <SiteHeader />
      <main>
        {/* Hero */}
        <section className="border-b border-ot-line bg-ot-surface py-16 md:py-24">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-6 lg:grid-cols-12">
            <div className="flex flex-col gap-6 lg:col-span-7">
              <p className="inline-flex items-center gap-2 self-start rounded-full bg-ot-accent-soft px-3 py-1 text-ot-accent-soft-fg">
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-full bg-ot-accent"
                />
                <span className="font-ot-display text-ot-label-sm">
                  OPEN SOURCE · MIT LICENSE
                </span>
              </p>

              <h1 className="text-balance font-ot-display text-ot-display-sm text-ot-fg md:text-ot-display">
                The company system you can read, run and change.
              </h1>

              <p className="max-w-prose text-pretty font-ot-body text-ot-body-lg text-ot-fg-muted">
                OnTarget ERP is the source code for a complete business system:
                staff, projects, invoices, stock and an online shop, on one
                login. It is public. You can put it on your own server, keep your
                data in your own database, and change any part of it.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={PRIMARY_LINK}
                >
                  Get the source
                </a>
                <a
                  href={`${REPO_URL}#getting-started`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={SECONDARY_LINK}
                >
                  Install guide
                </a>
              </div>

              <dl className="grid max-w-xl grid-cols-2 gap-4 border-t border-ot-line pt-4 sm:grid-cols-4">
                {FACTS.map((fact) => (
                  <div key={fact.label}>
                    <dt className="font-ot-display text-ot-label-sm text-ot-fg-muted">
                      {fact.label}
                    </dt>
                    <dd className="font-ot-display text-ot-title text-ot-fg">
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="lg:col-span-5">
              <article className="flex flex-col gap-4 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6">
                <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
                  WHY IT IS PUBLIC
                </p>
                <h2 className="text-balance font-ot-display text-ot-title text-ot-fg">
                  You should not have to trust a screenshot.
                </h2>
                <p className="font-ot-body text-ot-body text-ot-fg-muted">
                  A business system holds your money records, your staff files
                  and your customer list. When you can read the code, you can
                  check what it does with them. You can also fix it yourself
                  instead of waiting for a vendor.
                </p>
                <p className="font-ot-body text-ot-body text-ot-fg-muted">
                  The licence is MIT. Use it, change it, sell a service on top of
                  it. Keep the copyright notice in the licence file.
                </p>
                <p className="font-ot-body text-ot-label-sm text-ot-fg-muted">
                  Building it: Blooming Brands Inc. The company also runs a
                  hosted version, and one install can serve many customers, each
                  with its own logo and its own books.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Install */}
        <section
          id="install"
          aria-labelledby="install-heading"
          className="scroll-mt-24 border-b border-ot-line bg-ot-surface-1 py-16 md:py-24"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-10 px-6">
            <header className="flex max-w-3xl flex-col gap-3">
              <p className="font-ot-display text-ot-label text-ot-accent">
                QUICK START
              </p>
              <h2
                id="install-heading"
                className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
              >
                Four steps to a running system
              </h2>
              <p className="font-ot-body text-ot-body-lg text-ot-fg-muted">
                You need Node.js 22 or newer and a PostgreSQL database. For a
                server install, the repo has a Dockerfile and a step by step
                Coolify guide.
              </p>
            </header>

            <ol className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {STEPS.map((step, index) => (
                <li
                  key={step.title}
                  className="flex flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-2 p-5"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ot-accent font-ot-display text-ot-label-sm text-ot-on-accent">
                      {index + 1}
                    </span>
                    <h3 className="font-ot-display text-ot-title text-ot-fg">
                      {step.title}
                    </h3>
                  </div>
                  <p className="font-ot-body text-ot-body text-ot-fg-muted">
                    {step.note}
                  </p>
                  <pre className="overflow-x-auto rounded-ot-sm bg-ot-inverse p-3">
                    <code className="font-ot-mono text-ot-label-sm text-ot-on-inverse">
                      {step.code}
                    </code>
                  </pre>
                </li>
              ))}
            </ol>

            <div className="flex flex-wrap items-center gap-4">
              <a
                href={`${REPO_URL}/blob/main/docs/deploy/coolify.md`}
                target="_blank"
                rel="noopener noreferrer"
                className={SECONDARY_LINK}
              >
                Server install guide
              </a>
              <Link href="/demo" className={SECONDARY_LINK}>
                See it running first
              </Link>
            </div>
          </div>
        </section>

        {/* What is inside */}
        <section
          id="inside"
          aria-labelledby="inside-heading"
          className="scroll-mt-24 border-b border-ot-line bg-ot-surface py-16 md:py-24"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-10 px-6">
            <header className="flex max-w-3xl flex-col gap-3">
              <p className="font-ot-display text-ot-label text-ot-accent">
                WHAT IS IN THE BOX
              </p>
              <h2
                id="inside-heading"
                className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
              >
                One code base, the whole company
              </h2>
            </header>

            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {INSIDE.map((item) => (
                <li
                  key={item.title}
                  className="flex flex-col gap-2 rounded-ot-md border border-ot-line bg-ot-surface-1 p-5"
                >
                  <h3 className="font-ot-display text-ot-title text-ot-fg">
                    {item.title}
                  </h3>
                  <p className="font-ot-body text-ot-body text-ot-fg-muted">
                    {item.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Stack */}
        <section
          id="stack"
          aria-labelledby="stack-heading"
          className="scroll-mt-24 border-b border-ot-line bg-ot-surface-1 py-16 md:py-24"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-6 lg:grid-cols-12">
            <header className="flex flex-col gap-3 lg:col-span-4">
              <p className="font-ot-display text-ot-label text-ot-accent">
                WHAT IT IS BUILT ON
              </p>
              <h2
                id="stack-heading"
                className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
              >
                Common tools, no surprises
              </h2>
              <p className="font-ot-body text-ot-body text-ot-fg-muted">
                Nothing here is exotic. A developer who knows Next.js and
                PostgreSQL can read this code base on day one.
              </p>
            </header>

            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
              {STACK.map((item) => (
                <div
                  key={item.name}
                  className="flex flex-col gap-1 rounded-ot-md border border-ot-line bg-ot-surface-2 p-4"
                >
                  <dt className="font-ot-display text-ot-title text-ot-fg">
                    {item.name}
                  </dt>
                  <dd className="font-ot-body text-ot-body text-ot-fg-muted">
                    {item.why}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Ways to use it */}
        <section
          id="ways"
          aria-labelledby="ways-heading"
          className="scroll-mt-24 bg-ot-surface py-16 md:py-24"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-10 px-6">
            <header className="flex max-w-3xl flex-col gap-3">
              <p className="font-ot-display text-ot-label text-ot-accent">
                PICK YOUR PATH
              </p>
              <h2
                id="ways-heading"
                className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
              >
                Run it yourself, or look first
              </h2>
            </header>

            <ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {WAYS.map((way) => (
                <li
                  key={way.title}
                  className="flex flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
                >
                  <h3 className="font-ot-display text-ot-title text-ot-fg">
                    {way.title}
                  </h3>
                  <p className="flex-1 font-ot-body text-ot-body text-ot-fg-muted">
                    {way.body}
                  </p>
                  {way.cta.href.startsWith("/") ? (
                    <Link
                      href={way.cta.href}
                      className="font-ot-display text-ot-label text-ot-accent"
                    >
                      {way.cta.label}
                    </Link>
                  ) : (
                    <a
                      href={way.cta.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-ot-display text-ot-label text-ot-accent"
                    >
                      {way.cta.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
