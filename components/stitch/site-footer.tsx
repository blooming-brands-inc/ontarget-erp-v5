import Link from "next/link";

import { BrandLogo } from "./brand-logo";

const FOOTER_LINKS = [
  { label: "Trust Chain", href: "#trust-chain" },
  { label: "Capabilities", href: "#capabilities" },
  { label: "Live Proof", href: "#ledger-log" },
  { label: "Pricing", href: "#pricing" },
  { label: "Sign In", href: "/login" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-ot-line bg-ot-surface-1 py-8">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-6 md:flex-row md:items-center">
        <div className="flex flex-col gap-2">
          <BrandLogo className="h-8" />
          <p className="max-w-xl font-ot-body text-ot-body text-ot-fg-muted">
            Immutable business records powered by Hedera Consensus Service. Created
            by Blooming Brands Inc.
          </p>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {FOOTER_LINKS.map((link) =>
            link.href.startsWith("#") ? (
              <a
                key={link.href}
                href={link.href}
                className="font-ot-display text-ot-label text-ot-fg-muted transition-colors duration-[120ms] hover:text-ot-fg"
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.href}
                href={link.href}
                className="font-ot-display text-ot-label text-ot-fg-muted transition-colors duration-[120ms] hover:text-ot-fg"
              >
                {link.label}
              </Link>
            )
          )}
        </nav>

        <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
          © {new Date().getFullYear()} OnTarget ERP System. Lowell, Massachusetts.
        </p>
      </div>
    </footer>
  );
}
