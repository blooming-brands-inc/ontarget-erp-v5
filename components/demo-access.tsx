"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { DemoRole } from "@/lib/demo";

const LABELS: Record<DemoRole, string> = {
  admin: "Open as Admin",
  manager: "Open as Manager",
  staff: "Open as Staff",
};

export function DemoAccessButton({
  role,
  variant = "primary",
}: {
  role: DemoRole;
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const className =
    variant === "primary"
      ? "inline-flex w-full items-center justify-center gap-2 rounded-ot-sm bg-ot-accent px-4 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-surface-1 hover:text-ot-fg disabled:opacity-60"
      : "inline-flex w-full items-center justify-center gap-2 rounded-ot-sm border border-ot-line px-4 py-2.5 font-ot-display text-ot-label text-ot-fg transition-colors duration-[120ms] hover:border-ot-accent hover:text-ot-accent disabled:opacity-60";

  async function open() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/demo/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data?.error || "Could not open the demo.");
        return;
      }

      router.push(data.redirect || "/dashboard");
    } catch {
      setError("Could not reach the demo. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={open} disabled={loading} className={className}>
        {loading ? "Opening…" : LABELS[role]}
      </button>
      {error ? (
        <p className="font-ot-body text-ot-body text-ot-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
