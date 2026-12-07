/**
 * This section used to render four invented consensus IDs (topic 0.0.4829104…)
 * and made-up "+1.4 pts" score impacts as if they were live records. Nothing in
 * the codebase produces a trust score, and a fabricated topic id on a page that
 * invites verification is worse than no example at all.
 *
 * What it shows now is what the anchoring code actually publishes: a SHA-256
 * digest of one record plus its consensus timestamp, with the record itself
 * staying in the tenant database.
 */

const ANCHORS = [
  {
    record: "Invoice",
    published: "SHA-256 digest of the invoice record",
    private: "Customer, line items, totals, tax ids",
  },
  {
    record: "Payroll run",
    published: "SHA-256 digest of the run summary",
    private: "Names, pay rates, bank details",
  },
  {
    record: "Ledger entry",
    published: "SHA-256 digest of the entry",
    private: "Accounts, amounts, memos",
  },
  {
    record: "Archived document",
    published: "SHA-256 digest of the file",
    private: "File contents",
  },
];

export function VerificationLog() {
  return (
    <section
      id="ledger-log"
      aria-labelledby="ledger-log-heading"
      className="scroll-mt-24 border-b border-ot-line bg-ot-surface-1 py-16 md:py-24"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="font-ot-display text-ot-label-sm text-ot-accent">
              WHAT AN ANCHOR PROVES
            </p>
            <h2
              id="ledger-log-heading"
              className="font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
            >
              A record you can prove, a record you still own
            </h2>
            <p className="mt-2 text-pretty font-ot-body text-ot-body text-ot-fg-muted">
              When a company turns anchoring on, writing one of these records also
              publishes a digest of it to Hedera Consensus Service. Re-hashing the
              record later and comparing the digest is how a lender, buyer or
              accountant checks it has not been edited — without being handed your
              books.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 self-start rounded-full bg-ot-accent-soft px-2.5 py-0.5 font-ot-display text-ot-label-sm text-ot-accent-soft-fg">
            OPT-IN PER COMPANY
          </span>
        </div>

        <div className="w-full overflow-x-auto rounded-ot-md border border-ot-line bg-ot-surface-1">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-ot-line bg-ot-surface-2">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3 font-ot-display text-ot-label-sm uppercase text-ot-fg-muted"
                >
                  Record
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-ot-display text-ot-label-sm uppercase text-ot-fg-muted"
                >
                  Published to Hedera
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-ot-display text-ot-label-sm uppercase text-ot-fg-muted"
                >
                  Never leaves your database
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ot-line">
              {ANCHORS.map((anchor) => (
                <tr
                  key={anchor.record}
                  className="transition-colors duration-[120ms] hover:bg-ot-surface-2"
                >
                  <td className="px-4 py-3.5 font-ot-body text-ot-body text-ot-fg">
                    {anchor.record}
                  </td>
                  <td className="px-4 py-3.5 font-ot-mono text-ot-label-sm text-ot-fg-muted">
                    {anchor.published}
                  </td>
                  <td className="px-4 py-3.5 font-ot-display text-ot-label-sm text-ot-fg">
                    {anchor.private}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="font-ot-body text-ot-label-sm text-ot-fg-muted">
          Anchoring is not a credit score, an audit opinion or a regulatory filing.
          It answers one question: has this record changed since it was written?
        </p>
      </div>
    </section>
  );
}
