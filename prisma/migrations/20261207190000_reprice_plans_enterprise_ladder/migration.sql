-- Enterprise ladder pricing.
--
-- 20261207140000_reprice_plans priced all three tiers as flat monthly fees,
-- including Enterprise, whose seats are not bounded. That made the largest
-- accounts the cheapest per seat: 250 users on a flat fee is a fraction of the
-- per-user rate a 10-user team pays.
--
-- These are the enterprise-first prices. Essential and Growth stay flat.
-- Enterprise becomes a platform fee with 25 seats included and per-seat bands
-- above that (see ENTERPRISE_SEAT_BANDS in lib/plan-limits.ts):
--
--   26-100 seats   $120 per user per month
--   101-250 seats  $95 per user per month
--   251+ seats     $75 per user per month
--
-- so 100 seats is $21,500/month, 250 is $35,750 and 500 is $54,500, instead of
-- one flat price shared by every size.
--
-- Annual billing remains ten months for twelve, so `annualPriceMonthly` is
-- `annualPrice / 12`.
--
-- This moves the published list price only. Stripe subscriptions keep the price
-- id they were created with, so existing customers are not repriced by this
-- migration, and the seat bands are charged from the subscription contract
-- until metered seat billing lands.
--
-- Any promotion configured on an old price is cleared; a percentage off the old
-- number does not carry over to the new one.

UPDATE "PlanPricing"
SET "monthlyPrice" = 999,
    "monthlyPromoPrice" = NULL,
    "annualPrice" = 9990,
    "annualPriceMonthly" = 832.5,
    "promoDiscountType" = NULL,
    "promoValue" = NULL,
    "promoAppliesTo" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "plan" = 'ESSENTIAL';

UPDATE "PlanPricing"
SET "monthlyPrice" = 3499,
    "monthlyPromoPrice" = NULL,
    "annualPrice" = 34990,
    "annualPriceMonthly" = 2915.83,
    "promoDiscountType" = NULL,
    "promoValue" = NULL,
    "promoAppliesTo" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "plan" = 'GROWTH';

UPDATE "PlanPricing"
SET "monthlyPrice" = 12500,
    "monthlyPromoPrice" = NULL,
    "annualPrice" = 125000,
    "annualPriceMonthly" = 10416.67,
    "promoDiscountType" = NULL,
    "promoValue" = NULL,
    "promoAppliesTo" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "plan" = 'ENTERPRISE';
