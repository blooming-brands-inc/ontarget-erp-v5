"use client";

import { Loader2, DollarSign, Save, Database, RefreshCw, Ticket } from "lucide-react";
import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import {
  annualDiscountPercent,
  annualMonthlyEquivalent,
  applyDiscountRule,
  computeFeeCents,
  describeDiscountRule,
  effectiveRatePercent,
  roundMoney,
  type DiscountRule,
} from "@/lib/fees";
import { describeCoupon } from "@/lib/coupons";

interface PlanPricing {
  id: string;
  plan: string;
  monthlyPrice: number;
  monthlyPromoPrice: number | null;
  promoDiscountType: string | null;
  promoValue: number | null;
  promoAppliesTo: string | null;
  annualPrice: number;
  annualPriceMonthly: number;
  transactionFeePercent: number;
  transactionFeeFixed: number;
  baseStorageGB: number;
  extraStoragePricePer100GB: number;
  extraStoragePricePerGB: number;
  isPopular: boolean;
}

interface ProviderFee {
  provider: string;
  percent: number;
  fixed: number;
  source: string;
  sampleCount: number;
  lastSyncedAt: string | null;
  description: string;
}

interface Coupon {
  id: string;
  code: string;
  description: string | null;
  discountType: string;
  flatFeeAmount: number | null;
  percentageOff: number | null;
  amountOff: number | null;
  appliesTo: string;
  freeTrialDays: number | null;
  isActive: boolean;
  expiresAt: string | null;
  maxUses: number | null;
  timesUsed: number;
}

const EMPTY_COUPON = {
  code: "",
  description: "",
  discountType: "PERCENTAGE",
  percentageOff: "",
  amountOff: "",
  flatFeeAmount: "",
  freeTrialDays: "",
  appliesTo: "FIRST_MONTH",
  maxUses: "",
  expiresAt: "",
};

const SELECT_CLASS =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

/** The discount rule a plan row currently describes, or null when none. */
function planPromoRule(plan: PlanPricing): DiscountRule | null {
  if (
    (plan.promoDiscountType === "PERCENT" || plan.promoDiscountType === "FLAT") &&
    plan.promoValue
  ) {
    return {
      discountType: plan.promoDiscountType,
      value: plan.promoValue,
      appliesTo:
        plan.promoAppliesTo === "EVERY_MONTH" ? "EVERY_MONTH" : "FIRST_MONTH",
    };
  }
  return null;
}

export function PricingManagement() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pricing, setPricing] = useState<PlanPricing[]>([]);
  const [providerFee, setProviderFee] = useState<ProviderFee | null>(null);
  const [providerSaving, setProviderSaving] = useState(false);
  const [providerSyncing, setProviderSyncing] = useState(false);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponForm, setCouponForm] = useState({ ...EMPTY_COUPON });
  const [couponEditing, setCouponEditing] = useState(false);
  const [couponSaving, setCouponSaving] = useState(false);

  useEffect(() => {
    fetchPricing();
    fetchProviderFee();
    fetchCoupons();
  }, []);

  const fetchPricing = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/pricing");
      const data = await response.json();

      if (data.pricing) {
        setPricing(data.pricing);
      }
    } catch (error) {
      console.error("Error fetching pricing:", error);
      toast.error("Failed to load pricing");
    } finally {
      setLoading(false);
    }
  };

  const fetchProviderFee = async () => {
    try {
      const response = await fetch("/api/admin/provider-fees");
      if (!response.ok) return;
      const data = await response.json();
      if (data.providerFee) setProviderFee(data.providerFee);
    } catch (error) {
      console.error("Error fetching provider fee:", error);
    }
  };

  const fetchCoupons = async () => {
    try {
      const response = await fetch("/api/admin/promo-codes");
      if (!response.ok) return;
      const data = await response.json();
      if (Array.isArray(data.coupons)) setCoupons(data.coupons);
    } catch (error) {
      console.error("Error fetching coupons:", error);
    }
  };

  const handleSave = async (
    plan: string,
    updatedData: Partial<PlanPricing>
  ) => {
    try {
      setSaving(true);
      const response = await fetch("/api/admin/pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan,
          pricing: updatedData,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to save pricing");
      }

      toast.success(`${plan} pricing updated successfully`);
      fetchPricing(); // Refresh data
    } catch (error) {
      console.error("Error saving pricing:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to save pricing"
      );
    } finally {
      setSaving(false);
    }
  };

  const updateField = (
    index: number,
    field: keyof PlanPricing,
    value: string | number | boolean | null
  ) => {
    const updated = [...pricing];
    updated[index] = {
      ...updated[index],
      [field]: value,
    };
    setPricing(updated);
  };

  const saveProviderFee = async () => {
    if (!providerFee) return;
    try {
      setProviderSaving(true);
      const response = await fetch("/api/admin/provider-fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          percent: providerFee.percent,
          fixed: providerFee.fixed,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to save");
      setProviderFee(data.providerFee);
      toast.success("Provider fee saved");
      fetchProviderFee();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save provider fee"
      );
    } finally {
      setProviderSaving(false);
    }
  };

  const syncProviderFee = async () => {
    try {
      setProviderSyncing(true);
      const response = await fetch("/api/admin/provider-fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Sync failed");

      const fee: ProviderFee & { synced?: boolean; reason?: string } =
        data.providerFee;
      setProviderFee(fee);

      if (fee.synced) {
        toast.success(
          `Synced from ${fee.provider}: ${fee.percent}% + $${fee.fixed.toFixed(
            2
          )} (${fee.sampleCount} charges)`
        );
      } else {
        toast.warning(fee.reason || "Nothing was synced");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sync failed");
    } finally {
      setProviderSyncing(false);
    }
  };

  const saveCoupon = async () => {
    try {
      setCouponSaving(true);
      const payload: Record<string, unknown> = {
        code: couponForm.code,
        description: couponForm.description,
        discountType: couponForm.discountType,
        appliesTo: couponForm.appliesTo,
        maxUses: couponForm.maxUses,
        expiresAt: couponForm.expiresAt || null,
        isActive: true,
      };

      if (couponForm.discountType === "PERCENTAGE") {
        payload.percentageOff = couponForm.percentageOff;
      } else if (couponForm.discountType === "AMOUNT_OFF") {
        payload.amountOff = couponForm.amountOff;
      } else if (couponForm.discountType === "FLAT_FEE") {
        payload.flatFeeAmount = couponForm.flatFeeAmount;
      } else if (couponForm.discountType === "FREE_TRIAL") {
        payload.freeTrialDays = couponForm.freeTrialDays;
      }

      const response = await fetch("/api/admin/promo-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to save coupon");
      }

      toast.success(`Coupon ${data.coupon.code} saved`);
      setCouponForm({ ...EMPTY_COUPON });
      setCouponEditing(false);
      fetchCoupons();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save coupon"
      );
    } finally {
      setCouponSaving(false);
    }
  };

  const editCoupon = (coupon: Coupon) => {
    setCouponEditing(true);
    setCouponForm({
      code: coupon.code,
      description: coupon.description ?? "",
      discountType: coupon.discountType,
      percentageOff:
        coupon.percentageOff !== null ? String(coupon.percentageOff) : "",
      amountOff: coupon.amountOff !== null ? String(coupon.amountOff) : "",
      flatFeeAmount:
        coupon.flatFeeAmount !== null ? String(coupon.flatFeeAmount) : "",
      freeTrialDays:
        coupon.freeTrialDays !== null ? String(coupon.freeTrialDays) : "",
      appliesTo: coupon.appliesTo,
      maxUses: coupon.maxUses !== null ? String(coupon.maxUses) : "",
      expiresAt: coupon.expiresAt ? coupon.expiresAt.slice(0, 10) : "",
    });
  };

  /**
   * Live total for one plan card: what a tenant pays, what the provider keeps,
   * what the platform keeps. Recomputed on every keystroke because it reads
   * from `pricing` state, which the inputs update directly.
   */
  const renderTotals = (plan: PlanPricing) => {
    const annualMonthly = annualMonthlyEquivalent(plan.annualPrice);
    const yearAtMonthly = roundMoney(plan.monthlyPrice * 12);
    const annualSaving = roundMoney(yearAtMonthly - plan.annualPrice);
    const annualSavingPct = annualDiscountPercent(
      plan.monthlyPrice,
      plan.annualPrice
    );

    const rule = planPromoRule(plan);
    const promo = applyDiscountRule(
      plan.monthlyPrice,
      plan.annualPrice,
      "MONTHLY",
      rule
    );

    const sampleCents = 10000; // a $100.00 order
    const platformCents = computeFeeCents(
      sampleCents,
      plan.transactionFeePercent,
      plan.transactionFeeFixed
    );
    const providerPercent = providerFee?.percent ?? 0;
    const providerFixed = providerFee?.fixed ?? 0;
    const providerCents = computeFeeCents(
      sampleCents,
      providerPercent,
      providerFixed
    );
    const withheldCents = platformCents + providerCents;

    const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

    return (
      <div className="space-y-1.5 rounded-md border bg-muted/40 p-3 text-sm">
        <p className="font-medium">Live totals</p>

        {rule ? (
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">
              Promotion: {describeDiscountRule(rule)}
            </span>
            <span>
              ${promo.firstPeriod.toFixed(2)}/mo
              {rule.appliesTo === "EVERY_MONTH" ? "" : " first month"}
            </span>
          </div>
        ) : null}

        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">Annual, per month</span>
          <span>${annualMonthly.toFixed(2)}</span>
        </div>

        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">
            Annual saving vs 12 months
          </span>
          <span>
            ${annualSaving.toFixed(2)} ({annualSavingPct}%)
          </span>
        </div>

        <div className="my-1 border-t" />

        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">
            Platform fee ({plan.transactionFeePercent}% + $
            {plan.transactionFeeFixed.toFixed(2)})
          </span>
          <span>{money(platformCents)}</span>
        </div>

        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">
            Provider fee ({providerPercent}% + ${providerFixed.toFixed(2)})
          </span>
          <span>{money(providerCents)}</span>
        </div>

        <div className="flex justify-between gap-2 font-medium">
          <span>Total withheld on $100.00</span>
          <span>
            {money(withheldCents)} (
            {effectiveRatePercent(withheldCents, sampleCents)}%)
          </span>
        </div>

        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">Tenant receives</span>
          <span>{money(sampleCents - withheldCents)}</span>
        </div>
      </div>
    );
  };

  const handleSeedPricing = async () => {
    try {
      setSaving(true);
      const response = await fetch("/api/admin/seed-pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to seed pricing");
      }

      toast.success("Default pricing initialized successfully");
      fetchPricing(); // Refresh data
    } catch (error) {
      console.error("Error seeding pricing:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to seed pricing"
      );
    } finally {
      setSaving(false);
    }
  };

  const providerFeePanel = providerFee ? (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <span>Provider fee — {providerFee.provider}</span>
          <span className="text-sm font-normal text-muted-foreground">
            {providerFee.source === "PROVIDER_SYNC"
              ? "Synced from provider"
              : providerFee.source === "MANUAL"
                ? "Set manually"
                : "Published rate"}
          </span>
        </CardTitle>
        <CardDescription>{providerFee.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Provider fee (%)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={providerFee.percent}
              onChange={(e) =>
                setProviderFee({
                  ...providerFee,
                  percent: parseFloat(e.target.value) || 0,
                })
              }
            />
          </div>
          <div>
            <Label>Provider fee fixed ($)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={providerFee.fixed}
              onChange={(e) =>
                setProviderFee({
                  ...providerFee,
                  fixed: parseFloat(e.target.value) || 0,
                })
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={saveProviderFee} disabled={providerSaving} size="sm">
            {providerSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Save className="h-4 w-4 mr-1" />
                Save provider fee
              </>
            )}
          </Button>
          <Button
            onClick={syncProviderFee}
            disabled={providerSyncing}
            size="sm"
            variant="outline"
          >
            {providerSyncing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <RefreshCw className="h-4 w-4 mr-1" />
                Sync from {providerFee.provider}
              </>
            )}
          </Button>
          {providerFee.lastSyncedAt ? (
            <span className="text-xs text-muted-foreground">
              Last synced{" "}
              {new Date(providerFee.lastSyncedAt).toLocaleString()} from{" "}
              {providerFee.sampleCount} charge
              {providerFee.sampleCount === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>

        <p className="text-xs text-muted-foreground">
          This is what {providerFee.provider} charges per transaction, so it is
          read from {providerFee.provider} rather than typed in. It is separate
          from the platform fee below, which is our own price and is set per
          plan.
        </p>
      </CardContent>
    </Card>
  ) : null;

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // If no pricing data exists, show seed button
  if (pricing.length === 0) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>No Pricing Configured</CardTitle>
            <CardDescription>
              Initialize default pricing for all plans (Essential, Growth,
              Enterprise)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={handleSeedPricing} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Initializing...
                </>
              ) : (
                <>
                  <Database className="h-4 w-4 mr-2" />
                  Initialize Default Pricing
                </>
              )}
            </Button>
            <p className="text-sm dark:text-gray-200 mt-4">
              This will create default pricing for all three plans. You can
              customize the prices after initialization.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <DollarSign className="h-6 w-6 text-primary" />
          <h2 className="text-2xl font-bold">Plan Pricing Management</h2>
        </div>
        <Button
          onClick={handleSeedPricing}
          disabled={saving}
          variant="outline"
          size="sm"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Initializing...
            </>
          ) : (
            <>
              <Database className="h-4 w-4 mr-2" />
              Reset to Defaults
            </>
          )}
        </Button>
      </div>

      {providerFeePanel}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {pricing.map((plan, index) => (
          <Card key={plan.id}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                {plan.plan}
                <Button
                  size="sm"
                  onClick={() =>
                    handleSave(plan.plan, {
                      monthlyPrice: plan.monthlyPrice,
                      promoDiscountType: plan.promoDiscountType,
                      promoValue: plan.promoValue,
                      promoAppliesTo: plan.promoAppliesTo,
                      annualPrice: plan.annualPrice,
                      // Derived, never typed: annual ÷ 12.
                      annualPriceMonthly: annualMonthlyEquivalent(
                        plan.annualPrice
                      ),
                      transactionFeePercent: plan.transactionFeePercent,
                      transactionFeeFixed: plan.transactionFeeFixed,
                      baseStorageGB: plan.baseStorageGB,
                      extraStoragePricePer100GB: plan.extraStoragePricePer100GB,
                      extraStoragePricePerGB: plan.extraStoragePricePerGB,
                      isPopular: plan.isPopular,
                    })
                  }
                  disabled={saving}
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-1" />
                      Save
                    </>
                  )}
                </Button>
              </CardTitle>
              <CardDescription>Configure pricing for this plan</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Monthly Pricing */}
              <div>
                <Label>Monthly Price ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={plan.monthlyPrice}
                  onChange={(e) =>
                    updateField(
                      index,
                      "monthlyPrice",
                      parseFloat(e.target.value) || 0
                    )
                  }
                />
              </div>

              {/* Flexible promotion */}
              <div className="space-y-2 rounded-md border p-3">
                <Label>Plan promotion</Label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    className={SELECT_CLASS}
                    value={plan.promoDiscountType ?? ""}
                    onChange={(e) => {
                      const value = e.target.value;
                      updateField(index, "promoDiscountType", value || null);
                      if (!value) {
                        updateField(index, "promoValue", null);
                        updateField(index, "promoAppliesTo", null);
                      } else if (!plan.promoAppliesTo) {
                        updateField(index, "promoAppliesTo", "FIRST_MONTH");
                      }
                    }}
                  >
                    <option value="">No promotion</option>
                    <option value="PERCENT">Percentage off</option>
                    <option value="FLAT">Flat amount off</option>
                  </select>
                  <select
                    className={SELECT_CLASS}
                    value={plan.promoAppliesTo ?? "FIRST_MONTH"}
                    disabled={!plan.promoDiscountType}
                    onChange={(e) =>
                      updateField(index, "promoAppliesTo", e.target.value)
                    }
                  >
                    <option value="FIRST_MONTH">First month only</option>
                    <option value="EVERY_MONTH">Every month</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    max={plan.promoDiscountType === "PERCENT" ? 100 : undefined}
                    placeholder={
                      plan.promoDiscountType === "PERCENT"
                        ? "Percent off (0-100)"
                        : "Dollars off per month"
                    }
                    value={plan.promoValue ?? ""}
                    disabled={!plan.promoDiscountType}
                    onChange={(e) =>
                      updateField(
                        index,
                        "promoValue",
                        e.target.value ? parseFloat(e.target.value) : null
                      )
                    }
                  />
                  {plan.promoDiscountType === "FLAT" ? (
                    <span className="text-sm text-muted-foreground">$</span>
                  ) : plan.promoDiscountType === "PERCENT" ? (
                    <span className="text-sm text-muted-foreground">%</span>
                  ) : null}
                </div>
                {planPromoRule(plan) ? (
                  <p className="text-xs text-muted-foreground">
                    {describeDiscountRule(planPromoRule(plan)!)}
                  </p>
                ) : null}
              </div>

              {/* Annual Pricing */}
              <div>
                <Label>Annual Price ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={plan.annualPrice}
                  onChange={(e) =>
                    updateField(
                      index,
                      "annualPrice",
                      parseFloat(e.target.value) || 0
                    )
                  }
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Charged once a year. The monthly figure below is derived from
                  this number.
                </p>
              </div>

              <div>
                <Label>Annual Monthly Equivalent ($)</Label>
                <Input
                  readOnly
                  disabled
                  value={annualMonthlyEquivalent(plan.annualPrice).toFixed(2)}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Annual price ÷ 12, calculated automatically.
                </p>
              </div>

              {/* Transaction Fees */}
              <div className="pt-2">
                <Label>Platform fee (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={plan.transactionFeePercent}
                  onChange={(e) =>
                    updateField(
                      index,
                      "transactionFeePercent",
                      parseFloat(e.target.value) || 0
                    )
                  }
                />
              </div>

              <div>
                <Label>Platform fee fixed ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={plan.transactionFeeFixed}
                  onChange={(e) =>
                    updateField(
                      index,
                      "transactionFeeFixed",
                      parseFloat(e.target.value) || 0
                    )
                  }
                />
              </div>

              {/* Storage */}
              <div>
                <Label>Base Storage (GB)</Label>
                <Input
                  type="number"
                  value={plan.baseStorageGB}
                  onChange={(e) =>
                    updateField(
                      index,
                      "baseStorageGB",
                      parseInt(e.target.value) || 0
                    )
                  }
                />
              </div>

              <div>
                <Label>Extra Storage per 100GB ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={plan.extraStoragePricePer100GB}
                  onChange={(e) =>
                    updateField(
                      index,
                      "extraStoragePricePer100GB",
                      parseFloat(e.target.value) || 0
                    )
                  }
                />
              </div>

              <div>
                <Label>Extra Storage per GB ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={plan.extraStoragePricePerGB}
                  onChange={(e) =>
                    updateField(
                      index,
                      "extraStoragePricePerGB",
                      parseFloat(e.target.value) || 0
                    )
                  }
                />
              </div>

              {renderTotals(plan)}

              {/* Popular Badge */}
              <div className="flex items-center justify-between pt-2">
                <Label>Mark as Popular</Label>
                <Switch
                  checked={plan.isPopular}
                  onCheckedChange={(checked) =>
                    updateField(index, "isPopular", checked)
                  }
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Ticket className="h-5 w-5 text-primary" />
            Coupon codes
          </CardTitle>
          <CardDescription>
            Percentage or flat rate discounts, applied to the first month or
            every month.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <Label>Code</Label>
              <Input
                value={couponForm.code}
                disabled={couponEditing}
                placeholder="SUMMER20"
                onChange={(e) =>
                  setCouponForm({
                    ...couponForm,
                    code: e.target.value.toUpperCase(),
                  })
                }
              />
            </div>
            <div>
              <Label>Discount type</Label>
              <select
                className={SELECT_CLASS}
                value={couponForm.discountType}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, discountType: e.target.value })
                }
              >
                <option value="PERCENTAGE">Percentage off</option>
                <option value="AMOUNT_OFF">Flat rate amount off</option>
                <option value="FLAT_FEE">Flat fee (price becomes this)</option>
                <option value="FREE_TRIAL">Free trial</option>
              </select>
            </div>
            <div>
              <Label>Applies to</Label>
              <select
                className={SELECT_CLASS}
                value={couponForm.appliesTo}
                disabled={
                  couponForm.discountType === "FLAT_FEE" ||
                  couponForm.discountType === "FREE_TRIAL"
                }
                onChange={(e) =>
                  setCouponForm({ ...couponForm, appliesTo: e.target.value })
                }
              >
                <option value="FIRST_MONTH">First month only</option>
                <option value="EVERY_MONTH">Every month</option>
              </select>
            </div>

            {couponForm.discountType === "PERCENTAGE" ? (
              <div>
                <Label>Percent off (0-100)</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={couponForm.percentageOff}
                  onChange={(e) =>
                    setCouponForm({
                      ...couponForm,
                      percentageOff: e.target.value,
                    })
                  }
                />
              </div>
            ) : null}

            {couponForm.discountType === "AMOUNT_OFF" ? (
              <div>
                <Label>Amount off ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={couponForm.amountOff}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, amountOff: e.target.value })
                  }
                />
              </div>
            ) : null}

            {couponForm.discountType === "FLAT_FEE" ? (
              <div>
                <Label>Monthly price becomes ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={couponForm.flatFeeAmount}
                  onChange={(e) =>
                    setCouponForm({
                      ...couponForm,
                      flatFeeAmount: e.target.value,
                    })
                  }
                />
              </div>
            ) : null}

            {couponForm.discountType === "FREE_TRIAL" ? (
              <div>
                <Label>Free trial days</Label>
                <Input
                  type="number"
                  min="0"
                  value={couponForm.freeTrialDays}
                  onChange={(e) =>
                    setCouponForm({
                      ...couponForm,
                      freeTrialDays: e.target.value,
                    })
                  }
                />
              </div>
            ) : null}

            <div>
              <Label>Max uses (blank = unlimited)</Label>
              <Input
                type="number"
                min="1"
                value={couponForm.maxUses}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, maxUses: e.target.value })
                }
              />
            </div>
            <div>
              <Label>Expires (blank = never)</Label>
              <Input
                type="date"
                value={couponForm.expiresAt}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, expiresAt: e.target.value })
                }
              />
            </div>
            <div className="md:col-span-2 lg:col-span-3">
              <Label>Description</Label>
              <Input
                value={couponForm.description}
                placeholder="What the customer sees at checkout"
                onChange={(e) =>
                  setCouponForm({ ...couponForm, description: e.target.value })
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={saveCoupon} disabled={couponSaving || !couponForm.code}>
              {couponSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Save className="h-4 w-4 mr-1" />
                  {couponEditing ? "Update coupon" : "Create coupon"}
                </>
              )}
            </Button>
            {couponEditing ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setCouponEditing(false);
                  setCouponForm({ ...EMPTY_COUPON });
                }}
              >
                Cancel
              </Button>
            ) : null}
          </div>

          <div className="space-y-2">
            {coupons.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No coupon codes yet.
              </p>
            ) : (
              coupons.map((coupon) => (
                <div
                  key={coupon.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {coupon.code}{" "}
                      <span className="font-normal text-muted-foreground">
                        — {describeCoupon(coupon) ?? coupon.discountType}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {coupon.description || "No description"} · used{" "}
                      {coupon.timesUsed}
                      {coupon.maxUses !== null ? `/${coupon.maxUses}` : ""}
                      {coupon.expiresAt
                        ? ` · expires ${coupon.expiresAt.slice(0, 10)}`
                        : ""}
                      {coupon.isActive ? "" : " · inactive"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => editCoupon(coupon)}
                  >
                    Edit
                  </Button>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
        <p className="text-sm text-blue-900 dark:text-blue-100">
          <strong>Note:</strong> Changes take effect immediately across all
          pages including registration, select-plan, and settings pages. Users
          will see the updated pricing in real-time.
        </p>
      </div>
    </div>
  );
}
