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

const STEPS: ChainStep[] = [
  {
    index: "01",
    kicker: "01 / ERP EVENT",
    title: "Escrow & Split",
    lines: ["Invoice, payout, or", "tax reserve logged"],
    footer: "Encrypted S3 / Azure",
  },
  {
    index: "02",
    kicker: "02 / ZERO-KNOWLEDGE",
    title: "SHA-256 Digest",
    lines: ["Proprietary pricing &", "PII stripped locally"],
    footer: "0 Bytes PII Shared",
    footerAccent: true,
  },
  {
    index: "03",
    kicker: "03 / HEDERA LEDGER",
    title: "Consensus Notary",
    lines: ["Immutable sequence", "prevents backdating"],
    footer: "Topic 0.0.4829104",
    highlight: true,
    footerAccent: true,
  },
  {
    index: "04",
    kicker: "04 / PUBLIC PROOF",
    title: "Trust Score: 94.8",
    lines: ["Lenders, buyers & IRS", "verify in one click"],
    footer: "DAPP Explorer Ready",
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
            TRUST VERIFICATION CHAIN
          </p>
          <h2
            id="trust-chain-heading"
            className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
          >
            How every transaction earns a verifiable Business Trust Score
          </h2>
          <p className="text-pretty font-ot-body text-ot-body text-ot-fg-muted">
            Hedera Consensus Service acts as a decentralized notary — ordering every
            financial event without storing sensitive customer or pricing data
            on-chain.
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
              Four-step flow: 1. ERP event recorded locally, 2. SHA-256
              zero-knowledge hash generated, 3. Hedera Consensus Service orders
              the timestamp, 4. the public Business Trust Score updates to 94.8
              without exposing PII.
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
