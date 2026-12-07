-- Value-based list prices for the three paid plans.
--
-- Each plan replaces a stack of separate subscriptions (HR, accounting, web
-- hosting, project management, CMS, AI site builder, ecommerce storefront and
-- the immutable ledger). The old table was priced per-seat for a single tool;
-- these prices are set against what that stack costs a customer to buy
-- separately, at roughly a third of it. Annual billing is ten months for
-- twelve, so `annualPriceMonthly` is `annualPrice / 12`.
--
-- This moves the published list price only. Stripe subscriptions are tied to the
-- price id they were created with, so customers already subscribed keep paying
-- what they signed up for until they change plan.
--
-- Any promotion configured on the old price is cleared, because a percentage
-- off the old number does not carry over to the new one. A launch promotion can
-- be set again from Pricing Management.

UPDATE "PlanPricing"
SET "monthlyPrice" = 149,
    "monthlyPromoPrice" = NULL,
    "annualPrice" = 1490,
    "annualPriceMonthly" = 124.17,
    "promoDiscountType" = NULL,
    "promoValue" = NULL,
    "promoAppliesTo" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "plan" = 'ESSENTIAL';

UPDATE "PlanPricing"
SET "monthlyPrice" = 499,
    "monthlyPromoPrice" = NULL,
    "annualPrice" = 4990,
    "annualPriceMonthly" = 415.83,
    "promoDiscountType" = NULL,
    "promoValue" = NULL,
    "promoAppliesTo" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "plan" = 'GROWTH';

UPDATE "PlanPricing"
SET "monthlyPrice" = 1499,
    "monthlyPromoPrice" = NULL,
    "annualPrice" = 14990,
    "annualPriceMonthly" = 1249.17,
    "promoDiscountType" = NULL,
    "promoValue" = NULL,
    "promoAppliesTo" = NULL,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "plan" = 'ENTERPRISE';
