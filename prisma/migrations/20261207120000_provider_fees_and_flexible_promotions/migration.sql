-- Provider fees, flexible plan promotions and coupon discounts.
--
-- ProviderFee stores what the payment provider charges per transaction, read
-- from the provider itself and kept apart from PlanPricing.transactionFee*,
-- which is the platform's own fee.
--
-- PlanPricing gains the promotion rule (percent or flat, first month or every
-- month). monthlyPromoPrice stays as the derived marketing price so existing
-- surfaces keep working.
--
-- PromoCode gains a flat rate amount and a duration so a coupon can be a
-- percentage or a dollar amount, for the first month or every month.

CREATE TABLE "ProviderFee" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "percent" DOUBLE PRECISION NOT NULL,
    "fixed" DOUBLE PRECISION NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'PUBLISHED',
    "sampleCount" INTEGER NOT NULL DEFAULT 0,
    "lastSyncedAt" TIMESTAMP(3),
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProviderFee_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProviderFee_provider_key" ON "ProviderFee"("provider");

ALTER TABLE "PlanPricing"
    ADD COLUMN "promoDiscountType" TEXT,
    ADD COLUMN "promoValue" DOUBLE PRECISION,
    ADD COLUMN "promoAppliesTo" TEXT;

ALTER TABLE "PromoCode"
    ADD COLUMN "amountOff" DECIMAL(10,2),
    ADD COLUMN "appliesTo" TEXT NOT NULL DEFAULT 'FIRST_MONTH';
