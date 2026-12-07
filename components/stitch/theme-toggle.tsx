"use client";

import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "ontarget-marketing-theme";

/**
 * Flips the marketing theme. `data-ot-theme` is a separate attribute from the
 * `dark` class next-themes manages, so the dashboard keeps its own theme while
 * only `.ot-root` surfaces read these tokens.
 */
export function StitchThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const next =
      root.getAttribute("data-ot-theme") === "dark" ? "light" : "dark";

    if (next === "dark") {
      root.setAttribute("data-ot-theme", "dark");
    } else {
      root.removeAttribute("data-ot-theme");
    }

    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private mode / storage disabled: the theme still applies for this page.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex h-9 w-9 items-center justify-center rounded-ot-sm border border-ot-line-strong text-ot-fg-muted transition-colors duration-[120ms] hover:bg-ot-surface-2 hover:text-ot-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ot-accent"
    >
      <Sun aria-hidden="true" className="ot-only-light h-4 w-4" />
      <Moon aria-hidden="true" className="ot-only-dark h-4 w-4" />
      <span className="sr-only">Switch between light and dark theme</span>
    </button>
  );
}
