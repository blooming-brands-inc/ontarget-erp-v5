import Link from "next/link";
import {
  Boxes,
  ClipboardList,
  Fingerprint,
  Layers,
  LineChart,
  Lock,
  Plug,
  Receipt,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { FinalCta } from "@/components/stitch/final-cta";
import {
  PageHero,
  PageShell,
  SectionHeading,
} from "@/components/stitch/page-shell";

export const metadata = {
  title: "Platform · OnTarget ERP",
  description:
    "Multi-company ERP with an immutable audit ledger: workforce, CRM, projects, inventory, subscriptions and storefronts in one system, notarized through Hedera Consensus Service.",
};

type Module = { title: string; label: string; body: string; icon: LucideIcon };

const MODULES: Module[] = [
  {
    title: "Workforce & scheduling",
    label: "PEOPLE",
    body: "Employees, contractors, shifts and time entries with role-based permissions down to the module, so a site supervisor never sees payroll rates.",
    icon: Users,
  },
  {
    title: "CRM & pipelines",
    label: "REVENUE",
    body: "Leads, deals, activities and quote history in one place, with company-scoped visibility for multi-entity groups.",
    icon: LineChart,
  },
  {
    title: "Projects & delivery",
    label: "OPERATIONS",
    body: "Task boards, milestones, budgets and time tracking tied to the same ledger as the invoice that bills them.",
    icon: ClipboardList,
  },
  {
    title: "Inventory & purchasing",
    label: "SUPPLY",
    body: "Products, variants, stock movements and supplier orders, with the cost basis of every movement recorded.",
    icon: Boxes,
  },
  {
    title: "Subscriptions & billing",
    label: "MONEY IN",
    body: "Plan tiers, trials, promo codes and Stripe-backed invoices, reconciled against what was actually delivered.",
    icon: Receipt,
  },
  {
    title: "Storefronts & portals",
    label: "CUSTOMER FACING",
    body: "White-label storefronts and customer portals per company, with their own branding, themes and content.",
    icon: Store,
  },
  {
    title: "Trust ledger",
    label: "PROOF",
    body: "Every significant event is hashed and submitted to a Hedera consensus topic, producing a timestamped, tamper-evident trail.",
    icon: Fingerprint,
  },
  {
    title: "Integrations & webhooks",
    label: "EDGE",
    body: "Outbound webhooks, partner APIs and provider connections for payments, storage, email and identity.",
    icon: Plug,
  },
];

const REPLACES = [
  {
    before: "Six spreadsheets and a shared drive",
    after: "One operational database with real permissions",
  },
  {
    before: "\u201cTrust me, that invoice went out\u201d",
    after: "A timestamped consensus record of the event",
  },
  {
    before: "Six-week audit cycles",
    after: "Verification you can hand over the same day",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Set up your entities",
    body: "Create the root company, add subsidiaries, invite people and assign roles. Branding, currencies and storefront themes are per company.",
  },
  {
    step: "02",
    title: "Run the business",
    body: "Quotes, projects, shifts, stock and subscriptions all move through the same system, so nothing has to be reconciled after the fact.",
  },
  {
    step: "03",
    title: "Notarize what matters",
    body: "Significant events are hashed and submitted to your Hedera topic. The ledger keeps the hash; the business data stays in your database.",
  },
  {
    step: "04",
    title: "Prove it on demand",
    body: "Share a verification trail with a lender, auditor or enterprise buyer without exposing supplier rates or customer identities.",
  },
];

const SECURITY = [
  "Multi-factor authentication and passkey support",
  "Role-based access control with company-scoped queries",
  "Failed-login throttling and per-IP blocking",
  "Session and visitor tracking by IP, city and country",
  "Audit log for administrative and financial actions",
  "Encrypted cold storage on S3-compatible and Azure targets",
];

export default function PlatformPage() {
  return (
    <PageShell>
      <PageHero
        eyebrow="THE PLATFORM"
        title="One system for the work that has to be provable."
        intro="OnTarget ERP runs the operational side of a multi-entity business — people, revenue, delivery, stock and recurring billing — and keeps an independently verifiable record of what happened along the way."
      >
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/register"
            className="inline-flex items-center justify-center gap-2 rounded-ot-sm bg-ot-accent px-5 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-inverse hover:text-ot-on-inverse"
          >
            Start free trial
          </Link>
          <Link
            href="/#ledger-log"
            className="inline-flex items-center justify-center gap-2 rounded-ot-sm border border-ot-line-strong bg-ot-surface-1 px-5 py-2.5 font-ot-display text-ot-label text-ot-fg transition-colors duration-[120ms] hover:bg-ot-surface-2"
          >
            Inspect sample ledger
          </Link>
        </div>
      </PageHero>

      <section
        aria-labelledby="replaces-heading"
        className="border-b border-ot-line bg-ot-surface py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
          <SectionHeading
            id="replaces-heading"
            eyebrow="WHAT IT REPLACES"
            title="The gap between what happened and what you can prove"
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {REPLACES.map((item) => (
              <article
                key={item.before}
                className="flex h-full flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
              >
                <p className="font-ot-body text-ot-body text-ot-fg-muted line-through decoration-ot-danger/60">
                  {item.before}
                </p>
                <p className="font-ot-display text-ot-title text-ot-fg">
                  {item.after}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="modules-heading"
        className="border-b border-ot-line bg-ot-surface-2 py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
          <SectionHeading
            id="modules-heading"
            eyebrow="EVERY MODULE, ONE LEDGER"
            title="What you get on day one"
          />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {MODULES.map((module) => {
              const Icon = module.icon;
              return (
                <article
                  key={module.title}
                  className="flex h-full flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
                >
                  <Icon
                    aria-hidden="true"
                    className="h-6 w-6 text-ot-accent"
                  />
                  <div>
                    <h3 className="font-ot-display text-ot-title text-ot-fg">
                      {module.title}
                    </h3>
                    <p className="font-ot-display text-ot-label-sm text-ot-accent">
                      {module.label}
                    </p>
                  </div>
                  <p className="font-ot-body text-ot-body text-ot-fg-muted">
                    {module.body}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="how-heading"
        className="border-b border-ot-line bg-ot-surface py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
          <SectionHeading
            id="how-heading"
            eyebrow="HOW IT WORKS"
            title="Four steps from first login to a verifiable trail"
          />
          <ol className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <li
                key={step.step}
                className="flex h-full flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
              >
                <span className="font-ot-mono text-ot-label-sm tabular-nums text-ot-accent">
                  {step.step}
                </span>
                <h3 className="font-ot-display text-ot-title text-ot-fg">
                  {step.title}
                </h3>
                <p className="font-ot-body text-ot-body text-ot-fg-muted">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        id="security"
        aria-labelledby="security-heading"
        className="scroll-mt-24 border-b border-ot-line bg-ot-surface-2 py-16 md:py-24"
      >
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-6 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-5">
            <p className="font-ot-display text-ot-label-sm text-ot-accent">
              SECURITY
            </p>
            <h2
              id="security-heading"
              className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
            >
              Proof without exposure
            </h2>
            <p className="max-w-prose font-ot-body text-ot-body text-ot-fg-muted">
              The ledger stores hashes and identifiers, never customer records.
              Financial detail stays in your own database, behind your own
              access rules — the consensus record is what makes it checkable from
              outside.
            </p>
            <div className="flex items-center gap-2 rounded-ot-md border border-ot-line bg-ot-surface-1 p-4">
              <ShieldCheck
                aria-hidden="true"
                className="h-5 w-5 shrink-0 text-ot-accent"
              />
              <p className="font-ot-body text-ot-body text-ot-fg-muted">
                Blockchain anchoring is optional per company, and can be turned
                on without re-entering historical data.
              </p>
            </div>
          </div>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
            {SECURITY.map((item) => (
              <li
                key={item}
                className="flex items-start gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-4"
              >
                <Lock
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-ot-accent"
                />
                <span className="font-ot-body text-ot-body text-ot-fg-muted">
                  {item}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        aria-labelledby="who-heading"
        className="border-b border-ot-line bg-ot-surface py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
          <SectionHeading
            id="who-heading"
            eyebrow="WHO IT'S FOR"
            title="Businesses where the numbers have to survive scrutiny"
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                title: "Multi-entity groups",
                body: "Holdings running several companies under one roof, each with its own branding, staff and books.",
                icon: Layers,
              },
              {
                title: "Third-party funds",
                body: "Marketplaces and agencies holding money that belongs to someone else, where every split has to be explainable.",
                icon: Receipt,
              },
              {
                title: "Regulated operators",
                body: "Teams whose buyers, lenders or inspectors ask for evidence faster than a manual audit can produce it.",
                icon: ShieldCheck,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.title}
                  className="flex h-full flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
                >
                  <Icon aria-hidden="true" className="h-6 w-6 text-ot-accent" />
                  <h3 className="font-ot-display text-ot-title text-ot-fg">
                    {card.title}
                  </h3>
                  <p className="font-ot-body text-ot-body text-ot-fg-muted">
                    {card.body}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <FinalCta />
    </PageShell>
  );
}
