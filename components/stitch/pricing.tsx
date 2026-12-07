"use client";

import { useState } from "react";
import Link from "next/link";

export type PlanCard = {
  id: string;
  name: string;
  limits: string;
  summary: string;
  monthly: number;
  promoMonthly: number | null;
  promoAppliesTo: string | null;
  annualMonthly: number;
  annualSavings: number;
  popular: boolean;
};

const PRIMARY_LINK =
  "inline-flex w-full items-center justify-center rounded-ot-sm bg-ot-accent px-4 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-inverse hover:text-ot-on-inverse";

const OUTLINE_LINK =
  "inline-flex w-full items-center justify-center rounded-ot-sm border border-ot-line-strong bg-ot-surface-1 px-4 py-2.5 font-ot-display text-ot-label text-ot-fg transition-colors duration-[120ms] hover:bg-ot-surface-2";

const INVERSE_LINK =
  "inline-flex w-full items-center justify-center rounded-ot-sm bg-ot-inverse px-4 py-2.5 font-ot-display text-ot-label text-ot-on-inverse transition-colors duration-[120ms] hover:bg-ot-accent hover:text-ot-on-accent";

/**
 * Plan prices are whole dollars ($999, $3,499, $12,500); "$12,500.00" reads like
 * an invoice line, not a published price. Only show cents when the plan actually
 * has them, which matters because the SUPER_ADMIN can edit these rows at runtime.
 */
function formatPrice(value: number) {
  const hasCents = !Number.isInteger(value);
  return value.toLocaleString("en-US", {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

export function Pricing({ plans }: { plans: PlanCard[] }) {
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="scroll-mt-24 border-b border-ot-line bg-ot-surface py-16 md:py-24"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="font-ot-display text-ot-label-sm text-ot-accent">
              TRANSPARENT PLANS
            </p>
            <h2
              id="pricing-heading"
              className="font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
            >
              Start with a 30-day free trial
            </h2>
          </div>

          <div
            role="group"
            aria-label="Billing interval"
            className="inline-flex items-center gap-1 self-start rounded-ot-sm border border-ot-line bg-ot-surface-3 p-1"
          >
            <button
              type="button"
              onClick={() => setBilling("monthly")}
              aria-pressed={billing === "monthly"}
              className={`rounded-ot-sm px-4 py-1.5 font-ot-display text-ot-label transition-colors duration-[120ms] ${
                billing === "monthly"
                  ? "bg-ot-surface-1 text-ot-fg"
                  : "text-ot-fg-muted hover:text-ot-fg"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBilling("annual")}
              aria-pressed={billing === "annual"}
              className={`rounded-ot-sm px-4 py-1.5 font-ot-display text-ot-label transition-colors duration-[120ms] ${
                billing === "annual"
                  ? "bg-ot-surface-1 text-ot-fg"
                  : "text-ot-fg-muted hover:text-ot-fg"
              }`}
            >
              Annual
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
          {plans.map((plan) => {
            const price = billing === "annual" ? plan.annualMonthly : plan.promoMonthly ?? plan.monthly;
            const showOriginal =
              billing === "monthly" && plan.promoMonthly !== null;

            return (
              <article
                key={plan.id}
                className={`flex h-full flex-col justify-between gap-6 rounded-ot-md bg-ot-surface-1 p-6 ${
                  plan.popular
                    ? "border-2 border-ot-accent"
                    : "border border-ot-line"
                }`}
              >
                <div className="flex flex-col gap-4">
                  <header className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-ot-display text-ot-title text-ot-fg">
                        {plan.name}
                      </h3>
                      {/* "3 companies • 50 people • 250 GB storage" wraps to two
                          lines at this width while the other two plans fit on
                          one, which pushed the Growth price down and broke the
                          alignment across the row. Reserve both lines. */}
                      <p className="min-h-[3rem] font-ot-body text-ot-body text-ot-fg-muted">
                        {plan.limits}
                      </p>
                    </div>
                    {plan.popular ? (
                      <span className="shrink-0 rounded-full bg-ot-accent-soft px-2.5 py-0.5 font-ot-display text-ot-label-sm text-ot-accent-soft-fg">
                        POPULAR
                      </span>
                    ) : null}
                  </header>

                  <p className="flex flex-wrap items-baseline gap-2 font-ot-display text-ot-headline text-ot-fg tabular-nums">
                    {showOriginal ? (
                      <span className="text-ot-title font-ot-body text-ot-fg-muted line-through">
                        ${formatPrice(plan.monthly)}
                      </span>
                    ) : null}
                    <span>${formatPrice(price)}</span>
                    <span className="font-ot-body text-ot-body text-ot-fg-muted">
                      /mo
                    </span>
                  </p>

                  {billing === "monthly" &&
                  plan.promoMonthly !== null &&
                  plan.promoAppliesTo === "FIRST_MONTH" ? (
                    <p className="font-ot-body text-ot-body text-ot-accent">
                      First month only, then ${formatPrice(plan.monthly)}/mo.
                    </p>
                  ) : null}

                  <p className="font-ot-body text-ot-body text-ot-fg-muted">
                    {billing === "annual" && plan.annualSavings > 0
                      ? `${plan.summary} Saves $${formatPrice(plan.annualSavings)} a year.`
                      : plan.summary}
                  </p>
                </div>

                <footer className="border-t border-ot-line pt-4">
                  <Link
                    href={`/register?plan=${plan.id}&billing=${billing}`}
                    className={
                      plan.popular
                        ? PRIMARY_LINK
                        : plan.id === "ENTERPRISE"
                          ? INVERSE_LINK
                          : OUTLINE_LINK
                    }
                  >
                    Start Free Trial
                  </Link>
                </footer>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
