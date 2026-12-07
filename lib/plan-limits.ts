/**
 * Subscription Plan Limits
 * All limits for SUPER_USER, GUEST, COMPANY_CUSTOMER, ESSENTIAL, GROWTH, and ENTERPRISE plans
 */

export type PlanType =
  | "SUPER_USER" // SUPER_ADMIN only - free unlimited
  | "GUEST" // Temporary - no company creation until plan selected
  | "ERP_CUSTOMER" // ERP subscriber default plan
  | "COMPANY_CUSTOMER" // Customers of companies - no company creation
  | "ESSENTIAL" // Paid: 1 company
  | "GROWTH" // Paid: 3 companies
  | "ENTERPRISE" // Paid: up to ENTERPRISE_MAX_COMPANIES
  | "COMPANY_STAFF" // Company staff internal plan
  | "TRIAL"; // Temporary trial plan for new ERP_CUSTOMER signups

export interface PlanLimits {
  companies: number;
  adminAccounts: number;
  managerAccounts: number;
  staffAccounts: number;
  contractorAccounts: number;
  supplierAccounts: number;
  customers: number;
  storageGB: number; // Base storage included in plan (in GB)
}

/**
 * Enterprise entities and seats. Both are finite: the plan includes 10 companies
 * and 100 seats, seats above that are billed in bands, and 250 is the hard
 * ceiling. Above 250 the answer is a separate agreement, not a bigger plan.
 *
 * Declared before PLAN_LIMITS because the table reads them at module load.
 */
export const ENTERPRISE_MAX_COMPANIES = 10;
export const ENTERPRISE_SEATS_INCLUDED = 100;
export const ENTERPRISE_MAX_SEATS = 250;

export const PLAN_LIMITS: Record<PlanType, PlanLimits> = {
  SUPER_USER: {
    companies: Infinity, // SUPER_ADMIN can create unlimited companies
    adminAccounts: Infinity,
    managerAccounts: Infinity,
    staffAccounts: Infinity,
    contractorAccounts: Infinity,
    supplierAccounts: Infinity,
    customers: Infinity,
    storageGB: Infinity, // Unlimited storage for platform admin
  },
  GUEST: {
    companies: 0, // GUEST users cannot create companies until they select a plan
    adminAccounts: 0,
    managerAccounts: 0,
    staffAccounts: 0,
    contractorAccounts: 0,
    supplierAccounts: 0,
    customers: 0,
    storageGB: 0, // No storage until plan selected
  },
  COMPANY_CUSTOMER: {
    companies: 0, // Company customers can't create companies
    adminAccounts: 0,
    managerAccounts: 0,
    staffAccounts: 0,
    contractorAccounts: 0,
    supplierAccounts: 0,
    customers: 0,
    storageGB: 0, // No personal storage
  },
  ERP_CUSTOMER: {
    companies: 1,
    adminAccounts: 2,
    managerAccounts: 2,
    staffAccounts: 2,
    contractorAccounts: 2,
    supplierAccounts: 2,
    customers: 100,
    storageGB: 50,
  },
  COMPANY_STAFF: {
    companies: 0,
    adminAccounts: 0,
    managerAccounts: 0,
    staffAccounts: 0,
    contractorAccounts: 0,
    supplierAccounts: 0,
    customers: 0,
    storageGB: 0,
  },
  TRIAL: {
    companies: 1,
    adminAccounts: 2,
    managerAccounts: 2,
    staffAccounts: 2,
    contractorAccounts: 2,
    supplierAccounts: 2,
    customers: 100,
    storageGB: 50,
  },
  ESSENTIAL: {
    companies: 1,
    adminAccounts: 2, // Total pool: 10 users across all roles
    managerAccounts: 2,
    staffAccounts: 2,
    contractorAccounts: 2,
    supplierAccounts: 2,
    customers: 100,
    storageGB: 50, // 50 GB base storage
  },
  GROWTH: {
    companies: 3,
    adminAccounts: 10, // Total pool: 50 users across all roles
    managerAccounts: 10,
    staffAccounts: 10,
    contractorAccounts: 10,
    supplierAccounts: 10,
    customers: 300,
    storageGB: 250, // 250 GB base storage
  },
  ENTERPRISE: {
    // Nothing is sold as unlimited: a finite ceiling can be quoted, an infinite
    // one cannot be provisioned, enforced or defended in a contract.
    companies: ENTERPRISE_MAX_COMPANIES,
    adminAccounts: 20, // 100 seats included (5 roles x 20); more are billed in bands
    managerAccounts: 20,
    staffAccounts: 20,
    contractorAccounts: 20,
    supplierAccounts: 20,
    // Finite like the other plans: an unlimited customer count cannot be
    // provisioned, priced or defended. Above this the answer is an agreement.
    customers: 1000,
    storageGB: 1024, // 1 TB base storage
  },
};

/**
 * Plan pricing information
 */
export interface PlanPricing {
  name: string;
  monthlyPrice: number;
  monthlyDiscountPrice?: number;
  monthlyPromoPrice?: number; // Promotional price (shown with strikethrough on original)
  annualPrice: number;
  annualPriceMonthly?: number; // Monthly equivalent when paid annually
  annualDiscountPrice?: number;
  transactionFee: string;
  transactionFeePercent?: number;
  transactionFeeFixed?: number;
  isPopular?: boolean;
  // Storage pricing
  baseStorageGB: number; // Base storage included
  extraStoragePricePer100GB: number; // Cost per 100GB over base
  extraStoragePricePerGB: number; // Cost per 1GB over base
}

export const PLAN_PRICING: Record<PlanType, PlanPricing> = {
  SUPER_USER: {
    name: "Super User",
    monthlyPrice: 0,
    annualPrice: 0,
    transactionFee: "N/A",
    baseStorageGB: Infinity,
    extraStoragePricePer100GB: 0,
    extraStoragePricePerGB: 0,
  },
  GUEST: {
    name: "Guest",
    monthlyPrice: 0,
    annualPrice: 0,
    transactionFee: "N/A",
    baseStorageGB: 0,
    extraStoragePricePer100GB: 0,
    extraStoragePricePerGB: 0,
  },
  COMPANY_CUSTOMER: {
    name: "Company Customer",
    monthlyPrice: 0,
    annualPrice: 0,
    transactionFee: "N/A",
    baseStorageGB: 0,
    extraStoragePricePer100GB: 0,
    extraStoragePricePerGB: 0,
  },
  ERP_CUSTOMER: {
    name: "ERP Customer",
    monthlyPrice: 0,
    annualPrice: 0,
    transactionFee: "N/A",
    baseStorageGB: 50,
    extraStoragePricePer100GB: 10,
    extraStoragePricePerGB: 0.45,
  },
  COMPANY_STAFF: {
    name: "Company Staff",
    monthlyPrice: 0,
    annualPrice: 0,
    transactionFee: "N/A",
    baseStorageGB: 0,
    extraStoragePricePer100GB: 0,
    extraStoragePricePerGB: 0,
  },
  TRIAL: {
    name: "Trial",
    monthlyPrice: 0,
    annualPrice: 0,
    transactionFee: "N/A",
    baseStorageGB: 50,
    extraStoragePricePer100GB: 10,
    extraStoragePricePerGB: 0.45,
  },
  ESSENTIAL: {
    name: "Essential",
    monthlyPrice: 999,
    annualPrice: 9990, // Ten months for twelve
    annualPriceMonthly: 832.5, // Monthly equivalent when paid annually
    transactionFee: "3.9% + $0.99",
    transactionFeePercent: 3.9,
    transactionFeeFixed: 0.99,
    baseStorageGB: 50,
    extraStoragePricePer100GB: 10, // $10 per 100GB
    extraStoragePricePerGB: 0.45, // $0.45 per GB
  },
  GROWTH: {
    name: "Growth",
    monthlyPrice: 3499,
    annualPrice: 34990, // Ten months for twelve
    annualPriceMonthly: 2915.83, // Monthly equivalent when paid annually
    transactionFee: "3.2% + $0.49",
    transactionFeePercent: 3.2,
    transactionFeeFixed: 0.49,
    isPopular: true,
    baseStorageGB: 250,
    extraStoragePricePer100GB: 35, // $35 per 500GB = $35 per 500GB
    extraStoragePricePerGB: 0.32, // $0.32 per GB (but bulk is better deal)
  },
  ENTERPRISE: {
    name: "Enterprise",
    monthlyPrice: 12500,
    annualPrice: 125000, // Ten months for twelve
    annualPriceMonthly: 10416.67, // Monthly equivalent when paid annually
    transactionFee: "2.9% + $0.20",
    transactionFeePercent: 2.9,
    transactionFeeFixed: 0.2,
    baseStorageGB: 1024, // 1 TB
    extraStoragePricePer100GB: 60, // $60 per 1TB = ~$0.06/GB but we charge per 100GB
    extraStoragePricePerGB: 0.1, // $0.10 per GB
  },
};

/** Seat bands, priced from the included 100 up to the 250-seat ceiling. */
export const ENTERPRISE_SEAT_BANDS = [
  { upTo: 150, pricePerSeat: 120 },
  { upTo: ENTERPRISE_MAX_SEATS, pricePerSeat: 95 },
] as const;

/** Monthly Enterprise price for a seat count, including the seat bands. */
export function enterpriseMonthlyPriceForSeats(seats: number): number {
  let price = PLAN_PRICING.ENTERPRISE.monthlyPrice;
  const cappedSeats = Math.min(seats, ENTERPRISE_MAX_SEATS);
  let previousCeiling: number = ENTERPRISE_SEATS_INCLUDED;

  for (const band of ENTERPRISE_SEAT_BANDS) {
    if (cappedSeats <= previousCeiling) break;
    const seatsInBand = Math.min(cappedSeats, band.upTo) - previousCeiling;
    price += seatsInBand * band.pricePerSeat;
    previousCeiling = band.upTo;
  }

  return price;
}

/**
 * Trial period in days
 */
export const TRIAL_PERIOD_DAYS = 30;

/**
 * Check if a limit has been reached
 */
export function hasReachedLimit(
  currentCount: number,
  plan: PlanType,
  limitType: keyof PlanLimits
): boolean {
  const limit = PLAN_LIMITS[plan][limitType];
  return limit !== Infinity && currentCount >= limit;
}

/**
 * Get remaining count for a limit
 */
export function getRemainingCount(
  currentCount: number,
  plan: PlanType,
  limitType: keyof PlanLimits
): number | "unlimited" {
  const limit = PLAN_LIMITS[plan][limitType];
  if (limit === Infinity) return "unlimited";
  return Math.max(0, limit - currentCount);
}

/**
 * Calculate extra storage cost
 * Returns monthly cost for storage exceeding the plan's base limit
 */
export function calculateExtraStorageCost(
  usedStorageGB: number,
  plan: PlanType
): { overageGB: number; monthlyCost: number } {
  const pricing = PLAN_PRICING[plan];
  const baseStorage = pricing.baseStorageGB;

  if (baseStorage === Infinity || usedStorageGB <= baseStorage) {
    return { overageGB: 0, monthlyCost: 0 };
  }

  const overageGB = usedStorageGB - baseStorage;
  const monthlyCost = overageGB * pricing.extraStoragePricePerGB;

  return { overageGB, monthlyCost };
}

/**
 * Check if storage limit has been exceeded
 */
export function hasExceededStorageLimit(
  usedStorageGB: number,
  plan: PlanType,
  allowOverage: boolean = true
): boolean {
  const baseStorage = PLAN_LIMITS[plan].storageGB;

  if (baseStorage === Infinity) return false;
  if (allowOverage) return false; // Allow going over if they can purchase extra

  return usedStorageGB > baseStorage;
}

/**
 * Format storage size for display
 */
export function formatStorageSize(sizeGB: number): string {
  if (sizeGB >= 1024) {
    return `${(sizeGB / 1024).toFixed(2)} TB`;
  }
  return `${sizeGB.toFixed(2)} GB`;
}

/**
 * Get storage usage percentage
 */
export function getStorageUsagePercentage(
  usedStorageGB: number,
  plan: PlanType
): number {
  const baseStorage = PLAN_LIMITS[plan].storageGB;

  if (baseStorage === Infinity) return 0;

  return Math.min(100, (usedStorageGB / baseStorage) * 100);
}

/**
 * User limits by plan (consolidated view for total users across all roles)
 */
/**
 * Storage copy for plan cards: 1024 GB is "1 TB", never a raw gigabyte count.
 * A plan cannot include infinite storage, so Infinity is a bug, not a label.
 */
export function formatStorageLimit(storageGB: number): string {
  if (!Number.isFinite(storageGB)) return "finite storage";
  return storageGB >= 1024
    ? `${Number((storageGB / 1024).toFixed(2))} TB`
    : `${storageGB} GB`;
}

export function getTotalUserLimit(plan: PlanType): number {
  const limits = PLAN_LIMITS[plan];
  const total =
    limits.adminAccounts +
    limits.managerAccounts +
    limits.staffAccounts +
    limits.contractorAccounts +
    limits.supplierAccounts;

  return total === Infinity ? Infinity : total;
}
