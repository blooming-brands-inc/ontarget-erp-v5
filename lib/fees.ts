/**
 * Fee and price arithmetic shared by the pricing screen (client) and the
 * server-side fee calculation, so what the super admin sees and what is
 * actually charged come from the same formula.
 *
 * No database or Node imports here: this module is bundled into the browser.
 */

/**
 * The published card rate of the payment provider that processes platform
 * payments, used only until a real rate has been read from the provider (see
 * `lib/provider-fees.ts`, which stores what Stripe reports for our account).
 *
 * Stripe does not expose a merchant's negotiated rate card through its API, so
 * a fresh install starts from these published numbers and switches to the
 * measured rate as soon as balance transactions are synced.
 */
export const PROVIDER_FEE_DEFAULTS = {
  provider: "Stripe",
  description: "Published US card rate (2.9% + $0.30)",
  percent: 2.9,
  fixed: 0.3,
} as const;

/** Round to cents without floating point drift. */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Monthly equivalent of an annual price. Annual billing is quoted as a yearly
 * total, so the per-month figure is derived, never entered by hand.
 */
export function annualMonthlyEquivalent(annualPrice: number): number {
  if (!Number.isFinite(annualPrice) || annualPrice <= 0) return 0;
  return roundMoney(annualPrice / 12);
}

/** Percentage saved by paying annually rather than twelve monthly payments. */
export function annualDiscountPercent(
  monthlyPrice: number,
  annualPrice: number
): number {
  const yearAtMonthly = roundMoney(monthlyPrice * 12);
  if (!Number.isFinite(yearAtMonthly) || yearAtMonthly <= 0) return 0;
  if (!Number.isFinite(annualPrice) || annualPrice <= 0) return 0;
  return roundMoney(((yearAtMonthly - annualPrice) / yearAtMonthly) * 100);
}

/**
 * A fee charged on an order: percentage of the amount plus a fixed amount.
 * Matches how providers and the platform calculate fees, and never exceeds the
 * charge itself (a very small order should not produce a negative payout).
 */
export function computeFeeCents(
  amountCents: number,
  percent: number,
  fixed: number
): number {
  if (!Number.isFinite(amountCents) || amountCents <= 0) return 0;
  const percentPart = Math.round(amountCents * ((percent || 0) / 100));
  const fixedPart = Math.round((fixed || 0) * 100);
  return Math.min(amountCents, percentPart + fixedPart);
}

/** Effective take rate, used for the "total" line in pricing management. */
export function effectiveRatePercent(feeCents: number, amountCents: number): number {
  if (!amountCents) return 0;
  return roundMoney((feeCents / amountCents) * 100);
}

// ---------------------------------------------------------------------------
// Discounts
// ---------------------------------------------------------------------------

export type PromoDiscountType = "PERCENT" | "FLAT";
export type PromoDuration = "FIRST_MONTH" | "EVERY_MONTH";
export type DiscountCycle = "MONTHLY" | "ANNUAL";

export interface DiscountRule {
  /** PERCENT takes a share of one month; FLAT takes a number of dollars. */
  discountType: PromoDiscountType;
  value: number;
  /** FIRST_MONTH discounts one month; EVERY_MONTH discounts every period. */
  appliesTo: PromoDuration;
}

export interface DiscountedPrice {
  /** What the first invoice charges for the selected cycle. */
  firstPeriod: number;
  /** What later invoices charge. Equals firstPeriod for EVERY_MONTH. */
  recurring: number;
  /** Dollars taken off one month. */
  perMonth: number;
  /** Dollars taken off the first invoice. */
  offFirstPeriod: number;
}

/**
 * Dollars taken off a single month. A flat discount larger than the month
 * itself is capped so a price never goes negative.
 */
export function discountPerMonth(
  monthlyPrice: number,
  rule: DiscountRule | null | undefined
): number {
  if (!rule || !Number.isFinite(monthlyPrice) || monthlyPrice <= 0) return 0;
  const value =
    Number.isFinite(rule.value) && rule.value > 0 ? rule.value : 0;
  const raw =
    rule.discountType === "PERCENT" ? monthlyPrice * (value / 100) : value;
  return roundMoney(Math.min(raw, monthlyPrice));
}

/**
 * Prices a plan (or a coupon) under a discount rule.
 *
 * Annual billing is a yearly total, so a FIRST_MONTH rule takes one month's
 * worth off the first year's invoice rather than discounting the whole year,
 * and EVERY_MONTH takes twelve months' worth.
 */
export function applyDiscountRule(
  monthlyPrice: number,
  annualPrice: number,
  cycle: DiscountCycle,
  rule?: DiscountRule | null
): DiscountedPrice {
  const base = cycle === "ANNUAL" ? annualPrice : monthlyPrice;
  const safeBase =
    Number.isFinite(base) && base > 0 ? roundMoney(base) : 0;

  if (!rule) {
    return {
      firstPeriod: safeBase,
      recurring: safeBase,
      perMonth: 0,
      offFirstPeriod: 0,
    };
  }

  const perMonth = discountPerMonth(monthlyPrice, rule);
  const months = cycle === "ANNUAL" ? 12 : 1;
  const offFirstPeriod =
    rule.appliesTo === "EVERY_MONTH" ? roundMoney(perMonth * months) : perMonth;

  const firstPeriod = roundMoney(Math.max(0, safeBase - offFirstPeriod));
  const recurring =
    rule.appliesTo === "EVERY_MONTH"
      ? firstPeriod
      : roundMoney(safeBase);

  return { firstPeriod, recurring, perMonth, offFirstPeriod };
}

/**
 * Fits `fee = percent * amount + fixed` to observed provider charges by least
 * squares, so the provider fee comes from real transactions instead of a
 * hardcoded assumption.
 *
 * Returns null when there is nothing usable to measure. One sample cannot
 * separate the percentage from the fixed part, so the published fixed amount
 * is assumed and the percentage is solved from it — the way a provider's own
 * rate card is quoted.
 */
export function fitFeeLine(
  samples: { amountCents: number; feeCents: number }[]
): { percent: number; fixed: number; sampleCount: number } | null {
  const usable = samples.filter(
    (sample) => sample.amountCents > 0 && sample.feeCents > 0
  );
  if (usable.length === 0) return null;

  if (usable.length === 1) {
    const { amountCents, feeCents } = usable[0];
    const assumedFixedCents = Math.min(
      Math.round(PROVIDER_FEE_DEFAULTS.fixed * 100),
      feeCents
    );
    const percent = ((feeCents - assumedFixedCents) / amountCents) * 100;
    return {
      percent: roundMoney(Math.min(Math.max(percent, 0), 100)),
      fixed: roundMoney(assumedFixedCents / 100),
      sampleCount: 1,
    };
  }

  const n = usable.length;
  const sumX = usable.reduce((total, s) => total + s.amountCents, 0);
  const sumY = usable.reduce((total, s) => total + s.feeCents, 0);
  const sumXY = usable.reduce(
    (total, s) => total + s.amountCents * s.feeCents,
    0
  );
  const sumXX = usable.reduce(
    (total, s) => total + s.amountCents * s.amountCents,
    0
  );

  const denominator = n * sumXX - sumX * sumX;
  if (denominator === 0) {
    // All charges were for the same amount: fall back to the single-sample rule.
    return fitFeeLine([usable[0]]);
  }

  const slope = (n * sumXY - sumX * sumY) / denominator;
  const interceptCents = (sumY - slope * sumX) / n;

  return {
    percent: roundMoney(Math.min(Math.max(slope * 100, 0), 100)),
    fixed: roundMoney(Math.max(interceptCents, 0) / 100),
    sampleCount: n,
  };
}

/** Human label for a discount rule, e.g. "$10.00 off the first month". */
export function describeDiscountRule(rule: DiscountRule): string {
  const amount =
    rule.discountType === "PERCENT" ? `${rule.value}% off` : `$${rule.value.toFixed(2)} off`;
  return `${amount} ${rule.appliesTo === "EVERY_MONTH" ? "every month" : "the first month"}`;
}
