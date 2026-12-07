/**
 * What anchoring publishes, in plain words. No invented ids, no scores: a
 * fingerprint plus a timestamp goes public, the record stays in the tenant
 * database.
 */

const ANCHORS = [
  {
    record: "Invoice",
    published: "A fingerprint and the time",
    private: "Customer, items, amounts",
  },
  {
    record: "Pay run",
    published: "A fingerprint and the time",
    private: "Names, pay rates, bank details",
  },
  {
    record: "Ledger entry",
    published: "A fingerprint and the time",
    private: "Accounts, amounts, notes",
  },
  {
    record: "Saved document",
    published: "A fingerprint and the time",
    private: "The file itself",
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
              WHAT GETS PROVEN
            </p>
            <h2
              id="ledger-log-heading"
              className="font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
            >
              What goes public, and what stays yours
            </h2>
            <p className="mt-2 text-pretty font-ot-body text-ot-body text-ot-fg-muted">
              Turn it on, and these records get a fingerprint on the ledger. A
              lender, a buyer or an accountant can check the fingerprint instead of
              asking you to hand over your books.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 self-start rounded-full bg-ot-accent-soft px-2.5 py-0.5 font-ot-display text-ot-label-sm text-ot-accent-soft-fg">
            OFF UNTIL YOU TURN IT ON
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
                  Goes on the ledger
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
          It answers one question: has this record changed since it was written? It
          is not a credit score and it is not an audit.
        </p>
      </div>
    </section>
  );
}
