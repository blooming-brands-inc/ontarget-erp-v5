import Link from "next/link";
import type { ReactNode } from "react";

import { BrandLogo } from "./brand-logo";
import { StitchThemeToggle } from "./theme-toggle";

/**
 * Shared shell for /login and /register.
 *
 * The public lander is built on the `ot-*` design tokens (see `.ot-root` in
 * globals.css), which are scoped variables: they do not remap the shadcn
 * `--background` / `--card` / `--primary` tokens the dashboard uses. Dropping a
 * `<Card>` inside `.ot-root` therefore still paints in the dashboard palette,
 * which is why the auth pages looked like a different site. Everything below is
 * written against `ot-*` tokens directly, the same way site-header.tsx and the
 * setup wizard are.
 */

export const AUTH_INPUT_CLASS =
  "w-full rounded-ot-sm border border-ot-line-strong bg-ot-surface-1 px-3 py-2 font-ot-body text-ot-body text-ot-fg transition-colors duration-[120ms] placeholder:text-ot-fg-muted/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ot-accent disabled:cursor-not-allowed disabled:opacity-60";

export const AUTH_INPUT_WITH_ICON_CLASS = `${AUTH_INPUT_CLASS} pl-10`;

export const AUTH_LABEL_CLASS =
  "block font-ot-display text-ot-label text-ot-fg";

export const AUTH_HINT_CLASS =
  "font-ot-body text-ot-label-sm text-ot-fg-muted";

export const AUTH_ERROR_CLASS =
  "rounded-ot-sm border border-ot-danger/40 bg-ot-danger-soft px-3 py-2 font-ot-body text-ot-body text-ot-on-danger-soft";

export const AUTH_PRIMARY_BUTTON_CLASS =
  "inline-flex w-full items-center justify-center gap-2 rounded-ot-sm bg-ot-accent px-5 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-inverse hover:text-ot-on-inverse focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ot-accent disabled:cursor-not-allowed disabled:opacity-60";

export const AUTH_SECONDARY_BUTTON_CLASS =
  "inline-flex items-center justify-center gap-2 rounded-ot-sm border border-ot-line-strong bg-ot-surface-1 px-4 py-2 font-ot-display text-ot-label text-ot-fg transition-colors duration-[120ms] hover:bg-ot-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ot-accent disabled:cursor-not-allowed disabled:opacity-60";

export const AUTH_LINK_CLASS =
  "font-ot-display text-ot-label text-ot-accent underline-offset-4 transition-colors duration-[120ms] hover:underline";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Wider column for the multi-step registration wizard. */
  width?: "max-w-md" | "max-w-2xl" | "max-w-4xl";
};

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
  width = "max-w-md",
}: AuthShellProps) {
  return (
    <div className="ot-root flex min-h-dvh flex-col bg-ot-surface">
      <header className="border-b border-ot-line bg-ot-surface-1">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
          <Link
            href="/"
            className="rounded-ot-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ot-accent"
          >
            <BrandLogo className="h-9" />
            <span className="sr-only">OnTarget ERP home</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden font-ot-display text-ot-label-sm text-ot-fg-muted transition-colors duration-[120ms] hover:text-ot-fg sm:inline"
            >
              Back to site
            </Link>
            <StitchThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex flex-1 justify-center px-6 py-12 md:py-16">
        <div className={`w-full ${width}`}>
          <p className="font-ot-display text-ot-label-sm text-ot-accent">
            {eyebrow}
          </p>
          <h1 className="mt-2 font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline">
            {title}
          </h1>
          <p className="mt-2 max-w-prose font-ot-body text-ot-body text-ot-fg-muted">
            {subtitle}
          </p>

          <div className="mt-8 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6">
            {children}
          </div>

          {footer ? (
            <div className="mt-6 text-center font-ot-body text-ot-body text-ot-fg-muted">
              {footer}
            </div>
          ) : null}
        </div>
      </main>

      <footer className="border-t border-ot-line bg-ot-surface-1 py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-6 md:flex-row">
          <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
            © {new Date().getFullYear()} OnTarget ERP System. Lowell, Massachusetts.
          </p>
          <p className="font-ot-display text-ot-label-sm text-ot-fg-muted">
            Immutable business records powered by Hedera Consensus Service.
          </p>
        </div>
      </footer>
    </div>
  );
}
