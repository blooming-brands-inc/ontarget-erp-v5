type ChainStep = {
  index: string;
  kicker: string;
  title: string;
  lines: string[];
  footer: string;
  accent?: boolean;
  footerAccent?: boolean;
  highlight?: boolean;
};

/**
 * The chain the code actually implements: a record is written locally, its hash
 * is queued in the outbox, and `lib/hedera/service.ts` submits that hash to
 * Hedera Consensus Service (`anchorHashToHedera`). There is no trust score and
 * no zero-knowledge proof anywhere in the repository, so neither is described
 * here.
 */
const STEPS: ChainStep[] = [
  {
    index: "01",
    kicker: "01 / YOU SAVE A RECORD",
    title: "An invoice or pay run",
    lines: ["It stays in your", "own database."],
    footer: "Private to your company",
  },
  {
    index: "02",
    kicker: "02 / WE MAKE A CODE",
    title: "A fingerprint",
    lines: ["A long code built", "from that record."],
    footer: "Nothing private leaves",
    footerAccent: true,
  },
  {
    index: "03",
    kicker: "03 / HEDERA",
    title: "The time is written",
    lines: ["A public network notes", "when it existed."],
    footer: "One topic per company",
    highlight: true,
    footerAccent: true,
  },
  {
    index: "04",
    kicker: "04 / CHECK LATER",
    title: "Anyone can compare",
    lines: ["Same code means the", "record has not changed."],
    footer: "Public explorer",
    accent: true,
    footerAccent: true,
  },
];

const COLUMN_X = [10, 290, 580, 870];
const COLUMN_WIDTH = [240, 250, 250, 240];

/**
 * The verification chain diagram from the design. Kept as SVG so the connector
 * geometry stays exact; colours come from the theme tokens so it works in both
 * light and dark. Scrolls horizontally on narrow screens, as in the reference.
 */
export function TrustChain() {
  return (
    <section
      id="trust-chain"
      aria-labelledby="trust-chain-heading"
      className="scroll-mt-24 border-b border-ot-line bg-ot-surface-1 py-16 md:py-24"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
        <div className="flex max-w-2xl flex-col gap-2">
          <p className="font-ot-display text-ot-label-sm text-ot-accent">
            HEDERA, IN PLAIN ENGLISH
          </p>
          <h2
            id="trust-chain-heading"
            className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
          >
            Four steps from a record to proof
          </h2>
          <p className="text-pretty font-ot-body text-ot-body text-ot-fg-muted">
            This part is optional. Turn it on and saving a record also saves a
            fingerprint of it to a public ledger. The record itself never leaves
            your database.
          </p>
        </div>

        <div className="overflow-x-auto rounded-ot-md border border-ot-line bg-ot-surface p-6">
          <svg
            viewBox="0 0 1120 220"
            role="img"
            aria-labelledby="chain-title chain-desc"
            className="h-auto w-full min-w-[760px]"
          >
            <title id="chain-title">
              OnTarget ERP Hedera Trust Verification Chain
            </title>
            <desc id="chain-desc">
              Four steps: you save a record, we build a fingerprint from it, the
              Hedera network notes when it existed, and anyone can compare the
              fingerprint later to see whether the record changed.
            </desc>

            <line
              x1="250"
              y1="110"
              x2="290"
              y2="110"
              stroke="var(--ot-accent)"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            <line
              x1="540"
              y1="110"
              x2="580"
              y2="110"
              stroke="var(--ot-accent)"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            <line
              x1="830"
              y1="110"
              x2="870"
              y2="110"
              stroke="var(--ot-accent)"
              strokeWidth="2"
              strokeDasharray="4 4"
            />

            {STEPS.map((step, i) => {
              const x = COLUMN_X[i];
              const width = COLUMN_WIDTH[i];
              const isHighlight = Boolean(step.highlight);
              const cardFill = isHighlight
                ? "var(--ot-inverse)"
                : "var(--ot-surface-1)";
              const cardStroke = isHighlight
                ? "var(--ot-inverse)"
                : step.accent
                  ? "var(--ot-accent)"
                  : "var(--ot-line-strong)";
              const titleFill = isHighlight
                ? "var(--ot-on-inverse)"
                : "var(--ot-fg)";
              const bodyFill = isHighlight
                ? "var(--ot-on-inverse-muted)"
                : "var(--ot-fg-muted)";
              const kickerFill = isHighlight
                ? "var(--ot-on-inverse-accent)"
                : "var(--ot-accent)";
              const footerFill = isHighlight
                ? "var(--ot-on-inverse-accent)"
                : step.footerAccent
                  ? "var(--ot-accent)"
                  : "var(--ot-fg-muted)";

              return (
                <g key={step.index}>
                  <rect
                    x={x}
                    y="30"
                    width={width}
                    height="160"
                    rx="8"
                    fill={cardFill}
                    stroke={cardStroke}
                    strokeWidth={step.accent ? 2 : 1.5}
                  />
                  <text
                    x={x + 20}
                    y="64"
                    fill={kickerFill}
                    fontFamily="var(--font-ot-mono)"
                    fontSize="12"
                    fontWeight="600"
                  >
                    {step.kicker}
                  </text>
                  <text
                    x={x + 20}
                    y="96"
                    fill={titleFill}
                    fontFamily="var(--font-ot-display)"
                    fontSize="18"
                    fontWeight="700"
                  >
                    {step.title}
                  </text>
                  {step.lines.map((line, lineIndex) => (
                    <text
                      key={line}
                      x={x + 20}
                      y={124 + lineIndex * 20}
                      fill={bodyFill}
                      fontFamily="var(--font-ot-body)"
                      fontSize="13"
                    >
                      {line}
                    </text>
                  ))}
                  <text
                    x={x + 20}
                    y="172"
                    fill={footerFill}
                    fontFamily="var(--font-ot-mono)"
                    fontSize="11"
                  >
                    {step.footer}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
}
