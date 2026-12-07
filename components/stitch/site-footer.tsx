import Link from "next/link";
import { Facebook, Linkedin, Mail, Phone, Youtube } from "lucide-react";

import { BrandLogo } from "./brand-logo";

/**
 * Social presence lives on the parent brand: the founder uses Blooming Brands Inc
 * (blooming-brands.com) for social, not the product name. These are the accounts
 * linked from blooming-brands.com's own footer.
 */
const SOCIAL = [
  {
    label: "Facebook",
    href: "https://www.facebook.com/BloomingBrandsAgency",
    Icon: Facebook,
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/blooming-brands/",
    Icon: Linkedin,
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com/@BostonBloomingBrands",
    Icon: Youtube,
  },
] as const;

type FooterLink = { label: string; href: string; external?: boolean };

type FooterColumn = { title: string; links: FooterLink[] };

/**
 * Only links that actually resolve: the marketing pages added with this footer
 * (platform, about, careers, press, terms, privacy) and the landing-page
 * sections. Add a route before adding a link — a footer that ships 404s is
 * worse than one that omits them.
 */
const COLUMNS: FooterColumn[] = [
  {
    title: "Platform",
    links: [
      { label: "Overview", href: "/platform" },
      { label: "Capabilities", href: "/#capabilities" },
      { label: "Trust Chain", href: "/#trust-chain" },
      { label: "Live Proof", href: "/#ledger-log" },
      { label: "Security model", href: "/platform#security" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Careers", href: "/careers" },
      { label: "Press", href: "/press" },
      { label: "Pricing", href: "/#pricing" },
    ],
  },
  {
    title: "Get started",
    links: [
      { label: "Start free trial", href: "/register" },
      { label: "Sign in", href: "/login" },
      { label: "Talk to sales", href: "mailto:sales@blooming-brands.com" },
      { label: "Support", href: "mailto:support@blooming-brands.com" },
    ],
  },
];

const LINK_CLASS =
  "font-ot-body text-ot-body text-ot-fg-muted transition-colors duration-[120ms] hover:text-ot-fg";

export function SiteFooter() {
  return (
    <footer className="border-t border-ot-line bg-ot-surface-1 pt-16 pb-8">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid grid-cols-1 gap-12 border-b border-ot-line pb-12 lg:grid-cols-12">
          <div className="flex flex-col gap-5 lg:col-span-4">
            <BrandLogo className="h-9" />
            <p className="max-w-sm font-ot-body text-ot-body text-ot-fg-muted">
              Multi-company ERP with an immutable audit ledger. Inventory,
              workforce, projects, subscriptions and storefronts in one system,
              with every significant event notarized through Hedera Consensus
              Service.
            </p>

            <ul className="flex flex-col gap-2">
              <li>
                <a
                  href="tel:+18888988008"
                  className="inline-flex items-center gap-2 font-ot-body text-ot-body text-ot-fg-muted transition-colors duration-[120ms] hover:text-ot-fg"
                >
                  <Phone aria-hidden="true" className="h-4 w-4" />
                  1 888 898 8008
                </a>
              </li>
              <li>
                <a
                  href="mailto:hello@blooming-brands.com"
                  className="inline-flex items-center gap-2 font-ot-body text-ot-body text-ot-fg-muted transition-colors duration-[120ms] hover:text-ot-fg"
                >
                  <Mail aria-hidden="true" className="h-4 w-4" />
                  hello@blooming-brands.com
                </a>
              </li>
            </ul>

            <ul
              aria-label="Blooming Brands Inc on social media"
              className="flex items-center gap-2"
            >
              {SOCIAL.map(({ label, href, Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="me noopener noreferrer"
                    aria-label={`Blooming Brands Inc on ${label}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ot-line text-ot-fg-muted transition-colors duration-[120ms] hover:border-ot-accent hover:text-ot-accent"
                  >
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </a>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-ot-accent-soft px-3 py-1 font-ot-display text-ot-label-sm text-ot-accent-soft-fg">
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-full bg-ot-accent"
                />
                HEDERA VERIFIED
              </span>
              <span className="inline-flex items-center rounded-full border border-ot-line px-3 py-1 font-ot-display text-ot-label-sm text-ot-fg-muted">
                BUILT BY BLOOMING BRANDS INC
              </span>
            </div>
          </div>

          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8"
          >
            {COLUMNS.map((column) => (
              <div key={column.title} className="flex flex-col gap-4">
                <h2 className="font-ot-display text-ot-label-sm text-ot-fg">
                  {column.title.toUpperCase()}
                </h2>
                <ul className="flex flex-col gap-2.5">
                  {column.links.map((link) => (
                    <li key={`${column.title}-${link.label}`}>
                      {link.href.startsWith("/") ? (
                        <Link href={link.href} className={LINK_CLASS}>
                          {link.label}
                        </Link>
                      ) : (
                        <a href={link.href} className={LINK_CLASS}>
                          {link.label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="flex flex-col gap-4 pt-6 md:flex-row md:items-center md:justify-between">
          <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
            © {new Date().getFullYear()} Blooming Brands Inc · OnTarget ERP.
            Boston, Massachusetts.
          </p>
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <li>
              <a
                href="https://blooming-brands.com"
                target="_blank"
                rel="noopener noreferrer"
                className={LINK_CLASS}
              >
                blooming-brands.com
              </a>
            </li>
            <li>
              <Link href="/terms" className={LINK_CLASS}>
                Terms of Service
              </Link>
            </li>
            <li>
              <Link href="/privacy" className={LINK_CLASS}>
                Privacy Policy
              </Link>
            </li>
            <li>
              <a href="mailto:abuse@blooming-brands.com" className={LINK_CLASS}>
                Report abuse
              </a>
            </li>
          </ul>
          <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
            Immutable business records powered by Hedera Consensus Service.
          </p>
        </div>
      </div>
    </footer>
  );
}
