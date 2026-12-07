import Link from "next/link";
import { Clock, Code2, HeartHandshake, Laptop, MapPin, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import {
  PageHero,
  PageShell,
  SectionHeading,
} from "@/components/stitch/page-shell";

export const metadata = {
  title: "Careers · OnTarget ERP",
  description:
    "Work on OnTarget ERP with Blooming Brands Inc in Lowell, Massachusetts: full-stack engineering, product design and operations roles on a multi-company ERP with a verifiable ledger.",
};

type RoleFamily = {
  title: string;
  body: string;
  stack: string;
  icon: LucideIcon;
};

const ROLE_FAMILIES: RoleFamily[] = [
  {
    title: "Full-stack engineering",
    body: "Next.js App Router, TypeScript, Prisma and Stripe. You would own features end to end — schema, API, interface — and see them used by real operators the same week.",
    stack: "TypeScript · React · Next.js · Prisma · PostgreSQL",
    icon: Code2,
  },
  {
    title: "Product & interface design",
    body: "Dense operational screens that people live in for eight hours. We care about legibility, contrast and keyboard paths far more than decoration.",
    stack: "Design systems · Accessibility · Data-dense UI",
    icon: Sparkles,
  },
  {
    title: "Operations & client success",
    body: "The bridge between the product and the businesses running on it: onboarding, migrations, support triage and the feedback loop that shapes the roadmap.",
    stack: "Onboarding · Migrations · Support engineering",
    icon: HeartHandshake,
  },
];

const BENEFITS = [
  {
    title: "Remote-first, Lowell-rooted",
    body: "The company is in Lowell, Massachusetts. The team works from wherever it does its best work, with overlap hours for collaboration.",
    icon: MapPin,
  },
  {
    title: "Real ownership",
    body: "Small team, short path from idea to production. You are not filing tickets into a queue you never see the end of.",
    icon: Laptop,
  },
  {
    title: "Sustainable pace",
    body: "We ship continuously but do not treat burnout as commitment. On-call is bounded and compensated.",
    icon: Clock,
  },
];

export default function CareersPage() {
  return (
    <PageShell>
      <PageHero
        eyebrow="CAREERS"
        title="Build software that has to survive an audit."
        intro="OnTarget ERP is built by a small team at Blooming Brands Inc in Lowell, Massachusetts. We hire people who like hard operational problems, prefer boring infrastructure where money moves, and want to see their work used by real businesses."
      />

      <section
        aria-labelledby="roles-heading"
        className="border-b border-ot-line bg-ot-surface py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
          <SectionHeading
            id="roles-heading"
            eyebrow="WHERE WE HIRE"
            title="Three disciplines, one product"
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {ROLE_FAMILIES.map((role) => {
              const Icon = role.icon;
              return (
                <article
                  key={role.title}
                  className="flex h-full flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
                >
                  <Icon aria-hidden="true" className="h-6 w-6 text-ot-accent" />
                  <h3 className="font-ot-display text-ot-title text-ot-fg">
                    {role.title}
                  </h3>
                  <p className="font-ot-body text-ot-body text-ot-fg-muted">
                    {role.body}
                  </p>
                  <p className="mt-auto font-ot-mono text-ot-label-sm text-ot-fg-muted">
                    {role.stack}
                  </p>
                </article>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6">
            <h3 className="font-ot-display text-ot-title text-ot-fg">
              Open positions
            </h3>
            <p className="max-w-prose font-ot-body text-ot-body text-ot-fg-muted">
              We do not have individual roles posted at this moment. We keep this
              page current rather than listing evergreen openings that never
              close, so if it is empty, there is genuinely nothing open today.
            </p>
            <p className="max-w-prose font-ot-body text-ot-body text-ot-fg-muted">
              Speculative applications are welcome and read by a human. Send a
              short note about what you have built and a link to something you are
              proud of to{" "}
              <a
                href="mailto:hello@blooming-brands.com?subject=Careers"
                className="text-ot-accent underline-offset-4 hover:underline"
              >
                hello@blooming-brands.com
              </a>{" "}
              with &ldquo;Careers&rdquo; in the subject line.
            </p>
            <Link
              href="mailto:hello@blooming-brands.com?subject=Careers"
              className="inline-flex w-fit items-center justify-center gap-2 rounded-ot-sm bg-ot-accent px-5 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-inverse hover:text-ot-on-inverse"
            >
              Introduce yourself
            </Link>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="benefits-heading"
        className="border-b border-ot-line bg-ot-surface-2 py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
          <SectionHeading
            id="benefits-heading"
            eyebrow="WHAT IT IS LIKE"
            title="How we work, plainly"
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {BENEFITS.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <article
                  key={benefit.title}
                  className="flex h-full flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
                >
                  <Icon aria-hidden="true" className="h-6 w-6 text-ot-accent" />
                  <h3 className="font-ot-display text-ot-title text-ot-fg">
                    {benefit.title}
                  </h3>
                  <p className="font-ot-body text-ot-body text-ot-fg-muted">
                    {benefit.body}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="process-heading"
        className="border-b border-ot-line bg-ot-surface py-16 md:py-24"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
          <SectionHeading
            id="process-heading"
            eyebrow="THE PROCESS"
            title="Three conversations, no take-home marathon"
          />
          <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                title: "An intro call",
                body: "A conversation about your experience and what you want to build next, plus honest detail on what the role actually involves.",
              },
              {
                title: "A technical discussion",
                body: "Walk through something you have shipped: the trade-offs you took, what broke, and how you found it. No whiteboard puzzles.",
              },
              {
                title: "A short paid exercise",
                body: "A scoped piece of real work, paid, reviewed together. You keep it either way.",
              },
            ].map((step, index) => (
              <li
                key={step.title}
                className="flex h-full flex-col gap-3 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
              >
                <span className="font-ot-mono text-ot-label-sm tabular-nums text-ot-accent">
                  {`0${index + 1}`}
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
    </PageShell>
  );
}
