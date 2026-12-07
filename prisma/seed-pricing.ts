import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

/**
 * Default list prices. Each plan replaces a stack of separate tools (HR,
 * accounting, hosting, project management, CMS, AI site builder, storefront and
 * the immutable ledger). Essential and Growth are flat; Enterprise is a
 * platform fee on top of the same stack, because its seat count is not bounded
 * and per-seat bands (see lib/plan-limits.ts) pick up the accounts larger than
 * the 25 seats included here. Annual billing is ten months for twelve.
 */
async function seedPricing() {
  const pricingData = [
    {
      plan: "ESSENTIAL",
      monthlyPrice: 999,
      monthlyPromoPrice: null,
      annualPrice: 9990,
      annualPriceMonthly: 832.5,
      transactionFeePercent: 3.9,
      transactionFeeFixed: 0.99,
      baseStorageGB: 50,
      extraStoragePricePer100GB: 10,
      extraStoragePricePerGB: 0.45,
      isPopular: false,
    },
    {
      plan: "GROWTH",
      monthlyPrice: 3499,
      monthlyPromoPrice: null,
      annualPrice: 34990,
      annualPriceMonthly: 2915.83,
      transactionFeePercent: 3.2,
      transactionFeeFixed: 0.49,
      baseStorageGB: 250,
      extraStoragePricePer100GB: 35,
      extraStoragePricePerGB: 0.32,
      isPopular: true,
    },
    {
      plan: "ENTERPRISE",
      monthlyPrice: 12500,
      monthlyPromoPrice: null,
      annualPrice: 125000,
      annualPriceMonthly: 10416.67,
      transactionFeePercent: 2.9,
      transactionFeeFixed: 0.2,
      baseStorageGB: 1000,
      extraStoragePricePer100GB: 100,
      extraStoragePricePerGB: 0.25,
      isPopular: false,
    },
  ];

  for (const pricing of pricingData) {
    await db.planPricing.upsert({
      where: { plan: pricing.plan },
      update: pricing,
      create: pricing,
    });
    console.log(`✓ Seeded pricing for ${pricing.plan}`);
  }

  console.log("Plan pricing seeding complete!");
}

seedPricing()
  .catch((error) => {
    console.error("Error seeding pricing:", error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
