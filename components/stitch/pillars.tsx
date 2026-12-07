import { Landmark, ShieldCheck, Boxes } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Pillar = {
  title: string;
  kicker: string;
  body: string;
  icon: LucideIcon;
};

const PILLARS: Pillar[] = [
  {
    title: "Multi-Party Revenue Splits",
    kicker: "ESCROW & PAYOUTS",
    body: "Automate partner royalties, marketplace disbursements, and third-party funds with cryptographic proof that every party sees the exact same transaction order.",
    icon: Landmark,
  },
  {
    title: "Zero-Knowledge Audits",
    kicker: "PRIVATE DATA, PUBLIC PROOF",
    body: "Let commercial lenders, enterprise procurement, and regulators verify solvency and compliance without exposing supplier rates or customer identities.",
    icon: ShieldCheck,
  },
  {
    title: "Unified Mid-Market ERP",
    kicker: "OPS, HR & COLD STORAGE",
    body: "Run inventory, workforce scheduling, customer portals, webhooks, and encrypted S3/Azure cold storage from one system with MFA and geo-IP controls.",
    icon: Boxes,
  },
];

export function Pillars() {
  return (
    <section
      id="capabilities"
      aria-labelledby="capabilities-heading"
      className="scroll-mt-24 border-b border-ot-line bg-ot-surface py-16 md:py-24"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
        <div className="flex max-w-2xl flex-col gap-2">
          <p className="font-ot-display text-ot-label-sm text-ot-accent">
            BUILT FOR CREDIBILITY FRICTION
          </p>
          <h2
            id="capabilities-heading"
            className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
          >
            One operational ledger, three verifiable advantages
          </h2>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.title}
                className="flex h-full flex-col gap-4 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
              >
                <header className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-ot-display text-ot-title text-ot-fg">
                      {pillar.title}
                    </h3>
                    <p className="font-ot-display text-ot-label-sm text-ot-accent">
                      {pillar.kicker}
                    </p>
                  </div>
                  <Icon
                    aria-hidden="true"
                    className="h-6 w-6 shrink-0 text-ot-accent"
                  />
                </header>
                <p className="font-ot-body text-ot-body text-ot-fg-muted">
                  {pillar.body}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
