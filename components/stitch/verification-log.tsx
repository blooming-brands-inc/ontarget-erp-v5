const ENTRIES = [
  {
    event: "Multi-Party Escrow Split (#8842)",
    consensusId: "0.0.4829104@1765068112.004",
    guard: "0 Bytes PII (ZK-Hash)",
    impact: "+1.4 pts",
  },
  {
    event: "Commercial Lender Receivables Proof",
    consensusId: "0.0.4829104@1765067940.819",
    guard: "0 Bytes PII (ZK-Hash)",
    impact: "+2.1 pts",
  },
  {
    event: "Quarterly Tax Reserve Attestation",
    consensusId: "0.0.4829104@1765064102.331",
    guard: "0 Bytes PII (ZK-Hash)",
    impact: "+1.8 pts",
  },
  {
    event: "Cold Storage Archive Anchor (S3)",
    consensusId: "0.0.4829104@1765061005.112",
    guard: "Encrypted Snapshot",
    impact: "+0.9 pts",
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
          <div>
            <p className="font-ot-display text-ot-label-sm text-ot-accent">
              SAMPLE VERIFICATION LOG
            </p>
            <h2
              id="ledger-log-heading"
              className="font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
            >
              What stakeholders see on the DAPP Explorer
            </h2>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 self-start rounded-full bg-ot-accent-soft px-2.5 py-0.5 font-ot-display text-ot-label-sm text-ot-accent-soft-fg">
            MERKLE ROOT SYNCED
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
                  Operational Event
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-ot-display text-ot-label-sm uppercase text-ot-fg-muted"
                >
                  Hedera Consensus ID
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-ot-display text-ot-label-sm uppercase text-ot-fg-muted"
                >
                  Privacy Guard
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-right font-ot-display text-ot-label-sm uppercase text-ot-fg-muted"
                >
                  Score Impact
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ot-line">
              {ENTRIES.map((entry) => (
                <tr
                  key={entry.consensusId}
                  className="transition-colors duration-[120ms] hover:bg-ot-surface-2"
                >
                  <td className="px-4 py-3.5 font-ot-body text-ot-body text-ot-fg">
                    {entry.event}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-ot-mono text-ot-label-sm tabular-nums text-ot-fg-muted">
                    {entry.consensusId}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-ot-display text-ot-label-sm text-ot-accent">
                    {entry.guard}
                  </td>
                  <td className="px-4 py-3.5 text-right font-ot-display text-ot-label-sm tabular-nums text-ot-fg">
                    {entry.impact}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
