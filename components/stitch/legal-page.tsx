import type { ReactNode } from "react";

import { PageHero, PageShell } from "./page-shell";

/**
 * Layout for the legal pages (terms, privacy). Same header/footer and `ot-*`
 * surface as the rest of the marketing site, with a contents rail so a reader
 * can jump to the clause they were asked about instead of scrolling a wall of
 * text.
 */
export function LegalPage({
  eyebrow,
  title,
  intro,
  updated,
  contents,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  updated: string;
  contents: { id: string; heading: string }[];
  children: ReactNode;
}) {
  return (
    <PageShell>
      <PageHero eyebrow={eyebrow} title={title} intro={intro} />

      <section className="border-b border-ot-line bg-ot-surface py-16 md:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-6 lg:grid-cols-12 lg:gap-16">
          <nav aria-label="On this page" className="lg:col-span-3">
            <div className="flex flex-col gap-4 lg:sticky lg:top-24">
              <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
                ON THIS PAGE
              </p>
              <ol className="flex flex-col gap-2.5">
                {contents.map((item, index) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className="flex gap-3 font-ot-body text-ot-body text-ot-fg-muted transition-colors duration-[120ms] hover:text-ot-fg"
                    >
                      <span className="font-ot-mono text-ot-label-sm tabular-nums text-ot-accent">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {item.heading}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </nav>

          <article className="flex flex-col gap-10 lg:col-span-9">
            <p className="w-fit rounded-ot-sm border border-ot-line bg-ot-surface-1 px-3 py-1.5 font-ot-mono text-ot-label-sm text-ot-fg-muted">
              Last updated {updated}
            </p>
            {children}
          </article>
        </div>
      </section>
    </PageShell>
  );
}

export const LEGAL_SECTION = "flex flex-col gap-4 scroll-mt-24";

export const LEGAL_HEADING =
  "font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline";

export const LEGAL_BODY =
  "font-ot-body text-ot-body text-ot-fg-muted";

export const LEGAL_LIST =
  "flex flex-col gap-2 pl-5 font-ot-body text-ot-body text-ot-fg-muted list-disc marker:text-ot-accent";
