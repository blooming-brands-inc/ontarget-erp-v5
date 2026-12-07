/**
 * Fee and price arithmetic shared by the pricing screen (client) and the
 * server-side fee calculation, so what the super admin sees and what is
 * actually charged come from the same formula.
 *
 * No database or Node imports here: this module is bundled into the browser.
 */

/**
 * The published card rate of the payment provider that processes platform
 * payments. Stripe does not expose a merchant's negotiated rate through its
 * API, so this is the published US rate used for the reference line in pricing
 * management. Replace the values here when a different provider or a negotiated
 * rate applies.
 */
export const PROVIDER_FEE_DEFAULTS = {
  provider: "Stripe",
  description: "US card, published rate (2.9% + $0.30)",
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
