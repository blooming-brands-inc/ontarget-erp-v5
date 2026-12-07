import Link from "next/link";
import { Building2, Compass, MapPin, Users } from "lucide-react";

import { FinalCta } from "@/components/stitch/final-cta";
import {
  PageHero,
  PageShell,
  SectionHeading,
} from "@/components/stitch/page-shell";

export const metadata = {
  title: "About · OnTarget ERP",
  description:
    "OnTarget ERP is a multi-company ERP built by Blooming Brands Inc in Lowell, Massachusetts, with an immutable audit ledger powered by Hedera Consensus Service.",
};

const WHAT = [
  {
    title: "Operational software, not a dashboard",
    body: "OnTarget ERP is where the actual work is recorded: shifts, quotes, projects, stock movements, subscriptions and storefront orders. Reporting is a view over that record, not a separate system that drifts from it.",
  },
  {
    title: "Multi-company from the first row",
    body: "Every record is scoped to a company. Groups run subsidiaries, each with their own branding, staff, pricing and storefront, under one deployment and one set of access rules.",
  },
  {
    title: "Verifiable by default",
    body: "Significant events are hashed and written to a Hedera consensus topic, so a third party can confirm that a record existed at a point in time without being handed your customer list.",
  },
];

const WHO = [
  {
    title: "Founder-led",
    body: "Blooming Brands Inc is an independent software and web agency. OnTarget ERP began as the internal system for our own client work and grew into a product because the same problems kept appearing: several entities, shared staff, and no clean way to prove what happened.",
  },
  {
    title: "Small team, long memory",
    body: "The people who build it also run it. Support requests reach engineers, and a feature only ships when it survives real operational use inside the business.",
  },
];

const WHERE = [
  {
    label: "Headquarters",
    value: "Lowell, Massachusetts",
    note: "Serving clients across New England and remotely beyond it.",
  },
  {
    label: "Company",
    value: "Blooming Brands Inc",
    note: "Also operating as Nodes Unlimited Inc.",
  },
  {
    label: "Built since",
    value: "2021",
    note: "Agency work first, product platforms since.",
  },
];

const PRINCIPLES = [
  {
    title: "The record is the product",
    body: "If an event matters commercially, it belongs in the system with an author and a timestamp — not in an email thread.",
  },
  {
    title: "Trust is earned in daylight",
    body: "Anything we claim should be checkable by the person paying for it. That goes for our own ledger events and our own marketing.",
  },
  {
    title: "Boring where it counts",
    body: "Authentication, billing and permissions use proven patterns. Novelty belongs in the parts that create an advantage, not the parts that hold the money.",
  },
];

export default function AboutPage() {
  return (
    <PageShell>
      <PageHero
        eyebrow="ABOUT"
        title="We built the ERP we needed to prove our own work."
        intro="OnTarget ERP is a multi-company business platform from Blooming Brands Inc, built in Lowell, Massachusetts. It exists because the alternative — spreadsheets, disconnected tools and unverifiable exports — kept failing at exactly the moment credibility mattered."
      />

      <section
        aria-labelledby="what-heading"
        className="border-b border-ot-line bg-ot-surface py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
          <SectionHeading
            id="what-heading"
            eyebrow="WHAT WE DO"
            title="One operational record, provably unchanged"
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {WHAT.map((item) => (
              <article
                key={item.title}
                className="flex h-full flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
              >
                <h3 className="font-ot-display text-ot-title text-ot-fg">
                  {item.title}
                </h3>
                <p className="font-ot-body text-ot-body text-ot-fg-muted">
                  {item.body}
                </p>
              </article>
            ))}
          </div>
          <Link
            href="/platform"
            className="inline-flex w-fit items-center justify-center gap-2 rounded-ot-sm border border-ot-line-strong bg-ot-surface-1 px-5 py-2.5 font-ot-display text-ot-label text-ot-fg transition-colors duration-[120ms] hover:bg-ot-surface-2"
          >
            See the platform in detail
          </Link>
        </div>
      </section>

      <section
        aria-labelledby="who-heading"
        className="border-b border-ot-line bg-ot-surface-2 py-16 md:py-24"
      >
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-6 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-5">
            <p className="font-ot-display text-ot-label-sm text-ot-accent">
              WHO WE ARE
            </p>
            <h2
              id="who-heading"
              className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
            >
              An agency that got tired of rebuilding the same back office
            </h2>
            <p className="max-w-prose font-ot-body text-ot-body text-ot-fg-muted">
              We build websites, stores and internal systems for other
              businesses. OnTarget ERP is the platform underneath that work, and
              the first customer is our own operation.
            </p>
          </div>
          <div className="flex flex-col gap-4 lg:col-span-7">
            {WHO.map((item) => (
              <article
                key={item.title}
                className="flex flex-col gap-2 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
              >
                <h3 className="font-ot-display text-ot-title text-ot-fg">
                  {item.title}
                </h3>
                <p className="font-ot-body text-ot-body text-ot-fg-muted">
                  {item.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="where-heading"
        className="border-b border-ot-line bg-ot-surface py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
          <SectionHeading
            id="where-heading"
            eyebrow="WHERE WE ARE"
            title="Lowell, Massachusetts — and wherever the client is"
          />
          <dl className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {WHERE.map((item) => (
              <div
                key={item.label}
                className="flex h-full flex-col gap-2 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
              >
                <dt className="font-ot-display text-ot-label-sm text-ot-fg-muted">
                  {item.label.toUpperCase()}
                </dt>
                <dd className="font-ot-display text-ot-title text-ot-fg">
                  {item.value}
                </dd>
                <p className="font-ot-body text-ot-body text-ot-fg-muted">
                  {item.note}
                </p>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap items-center gap-6">
            <span className="inline-flex items-center gap-2 font-ot-body text-ot-body text-ot-fg-muted">
              <MapPin aria-hidden="true" className="h-4 w-4 text-ot-accent" />
              Lowell, Massachusetts
            </span>
            <span className="inline-flex items-center gap-2 font-ot-body text-ot-body text-ot-fg-muted">
              <Building2 aria-hidden="true" className="h-4 w-4 text-ot-accent" />
              Blooming Brands Inc
            </span>
            <span className="inline-flex items-center gap-2 font-ot-body text-ot-body text-ot-fg-muted">
              <Users aria-hidden="true" className="h-4 w-4 text-ot-accent" />
              <Link href="/careers" className="underline-offset-4 hover:underline">
                We are hiring
              </Link>
            </span>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="how-heading"
        className="border-b border-ot-line bg-ot-surface-2 py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
          <SectionHeading
            id="how-heading"
            eyebrow="HOW WE WORK"
            title="Three rules that decide what ships"
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {PRINCIPLES.map((item, index) => (
              <article
                key={item.title}
                className="flex h-full flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
              >
                <span className="font-ot-mono text-ot-label-sm tabular-nums text-ot-accent">
                  {`0${index + 1}`}
                </span>
                <h3 className="font-ot-display text-ot-title text-ot-fg">
                  {item.title}
                </h3>
                <p className="font-ot-body text-ot-body text-ot-fg-muted">
                  {item.body}
                </p>
              </article>
            ))}
          </div>
          <div className="flex items-center gap-2 rounded-ot-md border border-ot-line bg-ot-surface-1 p-4">
            <Compass
              aria-hidden="true"
              className="h-5 w-5 shrink-0 text-ot-accent"
            />
            <p className="font-ot-body text-ot-body text-ot-fg-muted">
              Press and partnership enquiries:{" "}
              <a
                href="mailto:hello@blooming-brands.com"
                className="text-ot-accent underline-offset-4 hover:underline"
              >
                hello@blooming-brands.com
              </a>
              {" · "}
              <a
                href="tel:+18888988008"
                className="text-ot-accent underline-offset-4 hover:underline"
              >
                1 888 898 8008
              </a>
            </p>
          </div>
        </div>
      </section>

      <FinalCta />
    </PageShell>
  );
}
