import Link from "next/link";

/**
 * The story and the mission, in words a 13-year-old can follow. The facts are
 * from app/about: the product started as the internal system for our own client
 * work, and the ledger is optional per company.
 */
export function Story() {
  return (
    <section
      id="story"
      aria-labelledby="story-heading"
      className="scroll-mt-24 border-b border-ot-line bg-ot-surface-1 py-16 md:py-24"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-6 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-4">
          <p className="font-ot-display text-ot-label-sm text-ot-accent">
            WHY WE BUILT THIS
          </p>
          <h2
            id="story-heading"
            className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
          >
            We got tired of buying one more tool
          </h2>
          <p className="font-ot-body text-ot-label-sm text-ot-fg-muted">
            OnTarget ERP is made by Blooming Brands Inc, a web design and marketing
            agency in Boston.
          </p>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-8">
          <p className="max-w-prose text-pretty font-ot-body text-ot-body-lg text-ot-fg">
            We build websites and marketing for other companies. Every client
            needed the same things: people to pay, projects to track, invoices to
            send, something to sell, and a place to keep the paperwork. We kept
            buying another tool for each job.
          </p>
          <p className="max-w-prose text-pretty font-ot-body text-ot-body text-ot-fg-muted">
            So we wrote one system that holds all of it, and gave every company its
            own set of books inside it. When we hire someone or raise a price, the
            change happens once.
          </p>
          <p className="max-w-prose text-pretty font-ot-body text-ot-body text-ot-fg-muted">
            Then we added the part we could not buy anywhere: proof. When a record
            matters — an invoice, a pay run — you can put a fingerprint of it on a
            public ledger. You keep the record. The fingerprint shows it has not
            been changed since.
          </p>

          <div className="mt-2 border-l-2 border-ot-accent pl-4">
            <p className="max-w-prose text-pretty font-ot-display text-ot-title text-ot-fg">
              Our mission: a small company should be able to run like a big one, and
              prove what it did, without a big-company budget.
            </p>
          </div>

          <Link
            href="/about"
            className="self-start font-ot-display text-ot-label text-ot-accent underline-offset-4 hover:underline"
          >
            More about the company
          </Link>
        </div>
      </div>
    </section>
  );
}
