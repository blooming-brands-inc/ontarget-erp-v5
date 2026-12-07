/**
 * Coupon arithmetic shared by the plan picker (client) and the plan endpoint
 * (server). A coupon is either a percentage, a flat rate amount off, the legacy
 * "the whole price becomes $X" flat fee, or a free trial.
 *
 * No database or Node imports here: this module is bundled into the browser.
 */

import {
  applyDiscountRule,
  roundMoney,
  type DiscountCycle,
  type DiscountRule,
  type DiscountedPrice,
} from "./fees";

export type CouponLike = {
  code?: string | null;
  discountType: string;
  percentageOff?: number | null;
  amountOff?: number | null;
  flatFeeAmount?: number | null;
  appliesTo?: string | null;
  freeTrialDays?: number | null;
};

export type CouponPrice = DiscountedPrice & {
  rule: DiscountRule | null;
  /** Set only for the legacy FLAT_FEE code, where the price becomes this. */
  flatFee: number | null;
};

/** The percentage/flat discount a coupon represents, if it is one of those. */
export function couponDiscountRule(
  coupon: CouponLike | null | undefined
): DiscountRule | null {
  if (!coupon) return null;

  const appliesTo =
    coupon.appliesTo === "EVERY_MONTH" ? "EVERY_MONTH" : "FIRST_MONTH";

  if (coupon.discountType === "PERCENTAGE" && coupon.percentageOff) {
    const value = Number(coupon.percentageOff);
    if (!Number.isFinite(value) || value <= 0) return null;
    return { discountType: "PERCENT", value: Math.min(value, 100), appliesTo };
  }

  if (coupon.discountType === "AMOUNT_OFF" && coupon.amountOff) {
    const value = Number(coupon.amountOff);
    if (!Number.isFinite(value) || value <= 0) return null;
    return { discountType: "FLAT", value, appliesTo };
  }

  return null;
}

/**
 * Prices a plan for a coupon. `monthlyPrice`/`annualPrice` are the list prices
 * for the plan, and `cycle` is the cycle the customer is buying.
 */
export function priceWithCoupon(
  monthlyPrice: number,
  annualPrice: number,
  cycle: DiscountCycle,
  coupon: CouponLike | null | undefined
): CouponPrice {
  if (
    coupon &&
    coupon.discountType === "FLAT_FEE" &&
    coupon.flatFeeAmount !== null &&
    coupon.flatFeeAmount !== undefined
  ) {
    const monthly = roundMoney(Number(coupon.flatFeeAmount));
    const total = cycle === "ANNUAL" ? roundMoney(monthly * 12) : monthly;
    return {
      firstPeriod: total,
      recurring: total,
      perMonth: monthly,
      offFirstPeriod: 0,
      rule: null,
      flatFee: monthly,
    };
  }

  const rule = couponDiscountRule(coupon);
  const priced = applyDiscountRule(monthlyPrice, annualPrice, cycle, rule);

  return { ...priced, rule, flatFee: null };
}

/** Short sentence for the coupon card, e.g. "20% off every month". */
export function describeCoupon(
  coupon: CouponLike | null | undefined
): string | null {
  if (!coupon) return null;

  if (coupon.discountType === "FREE_TRIAL" && coupon.freeTrialDays) {
    return `${coupon.freeTrialDays}-day free trial`;
  }

  if (coupon.discountType === "FLAT_FEE" && coupon.flatFeeAmount != null) {
    return `$${Number(coupon.flatFeeAmount).toFixed(2)}/month`;
  }

  const rule = couponDiscountRule(coupon);
  if (!rule) return null;

  const amount =
    rule.discountType === "PERCENT"
      ? `${rule.value}% off`
      : `$${rule.value.toFixed(2)} off`;
  return `${amount} ${
    rule.appliesTo === "EVERY_MONTH" ? "every month" : "the first month"
  }`;
}
