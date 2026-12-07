import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

/**
 * Default list prices. Each plan replaces a stack of separate tools (HR,
 * accounting, hosting, project management, CMS, AI site builder, storefront and
 * the immutable ledger), so the price is set against the cost of that stack,
 * not against per-seat software. Annual billing is ten months for twelve.
 */
async function seedPricing() {
  const pricingData = [
    {
      plan: "ESSENTIAL",
      monthlyPrice: 149,
      monthlyPromoPrice: null,
      annualPrice: 1490,
      annualPriceMonthly: 124.17,
      transactionFeePercent: 3.9,
      transactionFeeFixed: 0.99,
      baseStorageGB: 50,
      extraStoragePricePer100GB: 10,
      extraStoragePricePerGB: 0.45,
      isPopular: false,
    },
    {
      plan: "GROWTH",
      monthlyPrice: 499,
      monthlyPromoPrice: null,
      annualPrice: 4990,
      annualPriceMonthly: 415.83,
      transactionFeePercent: 3.2,
      transactionFeeFixed: 0.49,
      baseStorageGB: 250,
      extraStoragePricePer100GB: 35,
      extraStoragePricePerGB: 0.32,
      isPopular: true,
    },
    {
      plan: "ENTERPRISE",
      monthlyPrice: 1499,
      monthlyPromoPrice: null,
      annualPrice: 14990,
      annualPriceMonthly: 1249.17,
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
