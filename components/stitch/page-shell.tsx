import type { ReactNode } from "react";

import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/**
 * Layout for the public marketing pages (about, platform, careers, press).
 * Keeps the site chrome in one place so every page reached from the footer
 * carries the same header, footer and `ot-*` surface as the landing page.
 */
export function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="ot-root min-h-screen">
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}

export function PageHero({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children?: ReactNode;
}) {
  return (
    <section className="border-b border-ot-line bg-ot-surface py-16 md:py-24">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6">
        <div className="flex max-w-3xl flex-col gap-4">
          <p className="font-ot-display text-ot-label-sm text-ot-accent">
            {eyebrow}
          </p>
          <h1 className="text-balance font-ot-display text-ot-display-sm text-ot-fg md:text-ot-display">
            {title}
          </h1>
          <p className="max-w-prose text-pretty font-ot-body text-ot-body-lg text-ot-fg-muted">
            {intro}
          </p>
        </div>
        {children}
      </div>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  id,
}: {
  eyebrow: string;
  title: string;
  id?: string;
}) {
  return (
    <div className="flex max-w-2xl flex-col gap-2">
      <p className="font-ot-display text-ot-label-sm text-ot-accent">
        {eyebrow}
      </p>
      <h2
        id={id}
        className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
      >
        {title}
      </h2>
    </div>
  );
}
