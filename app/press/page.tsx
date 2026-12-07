import { Download, Mail, Megaphone } from "lucide-react";

import {
  PageHero,
  PageShell,
  SectionHeading,
} from "@/components/stitch/page-shell";

export const metadata = {
  title: "Press · OnTarget ERP",
  description:
    "Press kit and media information for OnTarget ERP, the multi-company ERP with an immutable audit ledger built by Blooming Brands Inc in Lowell, Massachusetts.",
};

const BOILERPLATE =
  "OnTarget ERP is a multi-company business platform built by Blooming Brands Inc, a software and web agency in Lowell, Massachusetts. It brings workforce, CRM, projects, inventory, subscriptions and white-label storefronts into one operational record, and notarizes significant events through Hedera Consensus Service so that third parties can verify what happened without access to customer data.";

const FACTS = [
  { label: "Product", value: "OnTarget ERP" },
  { label: "Company", value: "Blooming Brands Inc" },
  { label: "Trading as", value: "Nodes Unlimited Inc" },
  { label: "Headquarters", value: "Lowell, Massachusetts" },
  { label: "Platform", value: "Next.js, TypeScript, Prisma, PostgreSQL" },
  { label: "Verification", value: "Hedera Consensus Service (optional per company)" },
];

const ASSETS = [
  {
    name: "Logo — light backgrounds",
    href: "/brand/ontarget-logo-light.png",
    note: "PNG, 834 × 240",
  },
  {
    name: "Logo — dark backgrounds",
    href: "/brand/ontarget-logo-dark.png",
    note: "PNG, 834 × 240",
  },
  {
    name: "Mark — light backgrounds",
    href: "/brand/ontarget-mark-light.png",
    note: "PNG, 512 × 512",
  },
  {
    name: "Mark — dark backgrounds",
    href: "/brand/ontarget-mark-dark.png",
    note: "PNG, 512 × 512",
  },
];

const RULES = [
  "Use the supplied files unchanged — no recolouring, stretching, cropping or added effects.",
  "Keep clear space around the lockup roughly equal to the height of the wordmark.",
  "Write the product name as \u201cOnTarget ERP\u201d in running text.",
  "Do not imply partnership, endorsement or customer status that does not exist.",
];

export default function PressPage() {
  return (
    <PageShell>
      <PageHero
        eyebrow="PRESS"
        title="Media resources for OnTarget ERP."
        intro="Everything below can be quoted directly. For interviews, product demos or comment on verifiable business records, contact us and we will answer within one business day."
      >
        <a
          href="mailto:hello@blooming-brands.com?subject=Press"
          className="inline-flex w-fit items-center gap-2 rounded-ot-sm bg-ot-accent px-5 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-inverse hover:text-ot-on-inverse"
        >
          <Mail aria-hidden="true" className="h-4 w-4" />
          Contact press
        </a>
      </PageHero>

      <section
        aria-labelledby="boilerplate-heading"
        className="border-b border-ot-line bg-ot-surface py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
          <SectionHeading
            id="boilerplate-heading"
            eyebrow="BOILERPLATE"
            title="About the product"
          />
          <div className="flex flex-col gap-4 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6">
            <p className="max-w-prose font-ot-body text-ot-body-lg text-ot-fg-muted">
              {BOILERPLATE}
            </p>
            <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
              Approved for use in articles, directories and listings.
            </p>
          </div>

          <dl className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FACTS.map((fact) => (
              <div
                key={fact.label}
                className="flex flex-col gap-1 rounded-ot-md border border-ot-line bg-ot-surface-1 p-5"
              >
                <dt className="font-ot-display text-ot-label-sm text-ot-fg-muted">
                  {fact.label.toUpperCase()}
                </dt>
                <dd className="font-ot-display text-ot-title text-ot-fg">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section
        aria-labelledby="assets-heading"
        className="border-b border-ot-line bg-ot-surface-2 py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
          <SectionHeading
            id="assets-heading"
            eyebrow="BRAND ASSETS"
            title="Logos and marks"
          />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {ASSETS.map((asset) => (
              <a
                key={asset.href}
                href={asset.href}
                download
                className="flex h-full flex-col gap-2 rounded-ot-md border border-ot-line bg-ot-surface-1 p-5 transition-colors duration-[120ms] hover:bg-ot-surface-2"
              >
                <Download aria-hidden="true" className="h-5 w-5 text-ot-accent" />
                <span className="font-ot-display text-ot-title text-ot-fg">
                  {asset.name}
                </span>
                <span className="font-ot-body text-ot-body text-ot-fg-muted">
                  {asset.note}
                </span>
              </a>
            ))}
          </div>

          <div className="flex flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6">
            <h3 className="inline-flex items-center gap-2 font-ot-display text-ot-title text-ot-fg">
              <Megaphone aria-hidden="true" className="h-5 w-5 text-ot-accent" />
              Usage guidelines
            </h3>
            <ul className="flex flex-col gap-2">
              {RULES.map((rule) => (
                <li
                  key={rule}
                  className="flex items-start gap-3 font-ot-body text-ot-body text-ot-fg-muted"
                >
                  <span
                    aria-hidden="true"
                    className="mt-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-ot-accent"
                  />
                  {rule}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="contact-heading"
        className="border-b border-ot-line bg-ot-surface py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6">
          <SectionHeading
            id="contact-heading"
            eyebrow="MEDIA CONTACT"
            title="Talk to a person"
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-2 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6">
              <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
                EMAIL
              </p>
              <a
                href="mailto:hello@blooming-brands.com?subject=Press"
                className="font-ot-display text-ot-title text-ot-accent underline-offset-4 hover:underline"
              >
                hello@blooming-brands.com
              </a>
              <p className="font-ot-body text-ot-body text-ot-fg-muted">
                Use &ldquo;Press&rdquo; in the subject line for the fastest
                routing.
              </p>
            </div>
            <div className="flex flex-col gap-2 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6">
              <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
                PHONE
              </p>
              <a
                href="tel:+18888988008"
                className="font-ot-display text-ot-title text-ot-accent underline-offset-4 hover:underline"
              >
                1 888 898 8008
              </a>
              <p className="font-ot-body text-ot-body text-ot-fg-muted">
                Toll-free, Monday to Friday, 9am–5pm Eastern.
              </p>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
