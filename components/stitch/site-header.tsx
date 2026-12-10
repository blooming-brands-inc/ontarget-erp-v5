"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

import { BrandLogo } from "./brand-logo";
import { StitchThemeToggle } from "./theme-toggle";

/**
 * Absolute paths for the landing-page sections: the header is rendered on the
 * marketing pages too, where a bare `#trust-chain` would go nowhere.
 */
const NAV_ITEMS = [
  { label: "Platform", href: "/platform" },
  { label: "Trust Chain", href: "/#trust-chain" },
  { label: "Capabilities", href: "/#capabilities" },
  { label: "Open Source", href: "/open-source" },
  { label: "About", href: "/about" },
];

const PRIMARY_LINK =
  "inline-flex items-center justify-center gap-2 rounded-ot-sm bg-ot-accent px-5 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-inverse hover:text-ot-on-inverse focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ot-accent";

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-ot-line bg-ot-surface-1">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
        <Link
          href="/"
          className="rounded-ot-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ot-accent"
        >
          <BrandLogo className="h-9" />
          <span className="sr-only">OnTarget ERP home</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="font-ot-display text-ot-label text-ot-fg-muted transition-colors duration-[120ms] hover:text-ot-fg"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <StitchThemeToggle />
          <Link
            href="/login"
            className="hidden font-ot-display text-ot-label text-ot-fg transition-colors duration-[120ms] hover:text-ot-accent sm:inline-flex"
          >
            Sign In
          </Link>
          <Link href="/register" className={`hidden sm:inline-flex ${PRIMARY_LINK}`}>
            Start Free Trial
          </Link>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            className="inline-flex h-9 w-9 items-center justify-center rounded-ot-sm border border-ot-line-strong text-ot-fg md:hidden"
          >
            {open ? (
              <X aria-hidden="true" className="h-4 w-4" />
            ) : (
              <Menu aria-hidden="true" className="h-4 w-4" />
            )}
            <span className="sr-only">Toggle navigation</span>
          </button>
        </div>
      </div>

      {open ? (
        <nav
          aria-label="Primary mobile"
          className="border-t border-ot-line bg-ot-surface-1 px-6 py-4 md:hidden"
        >
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-ot-sm px-2 py-2.5 font-ot-display text-ot-label text-ot-fg-muted hover:bg-ot-surface-2 hover:text-ot-fg"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-col gap-2">
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-ot-sm border border-ot-line-strong px-5 py-2.5 font-ot-display text-ot-label text-ot-fg"
            >
              Sign In
            </Link>
            <Link href="/register" className={PRIMARY_LINK}>
              Start Free Trial
            </Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
