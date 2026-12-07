import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/audit-log";
import { validateSessionForAPI } from "@/lib/validate-session";
import { decrypt } from "@/lib/encryption";
import { priceWithCoupon } from "@/lib/coupons";
import Stripe from "stripe";

const VALID_PLANS = ["ESSENTIAL", "GROWTH", "ENTERPRISE"];

// Extract client IP from request headers
function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1"
  );
}

export async function POST(req: NextRequest) {
  try {
    const { plan, paymentMethodId, billingCycle, promoCodeId } =
      await req.json();

    if (!plan || !VALID_PLANS.includes(plan)) {
      return NextResponse.json(
        { success: false, message: "Invalid plan selected" },
        { status: 400 }
      );
    }

    if (!paymentMethodId) {
      return NextResponse.json(
        { success: false, message: "Payment method is required" },
        { status: 400 }
      );
    }

    // Validate session
    const validation = await validateSessionForAPI(req);
    if (!validation.valid) {
      return validation.response;
    }

    const { user: sessionUser } = validation;

    // Get user and check if they need to select a plan
    const user = await db.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        email: true,
        name: true,
        plan: true,
        role: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    // If user already has a non-GUEST plan, don't allow changing
    // (This prevents abuse - plan changes should go through settings/billing)
    if (user.plan && user.plan !== "GUEST") {
      return NextResponse.json(
        { success: false, message: "Plan already selected" },
        { status: 400 }
      );
    }

    // Validate promo code if provided
    let promoCode = null;
    if (promoCodeId) {
      promoCode = await db.promoCode.findUnique({
        where: { id: promoCodeId },
      });

      if (!promoCode || !promoCode.isActive) {
        return NextResponse.json(
          { success: false, message: "Invalid or inactive promo code" },
          { status: 400 }
        );
      }

      // Check expiration
      if (promoCode.expiresAt && promoCode.expiresAt < new Date()) {
        return NextResponse.json(
          { success: false, message: "Promo code has expired" },
          { status: 400 }
        );
      }

      // Check usage limit
      if (
        promoCode.maxUses !== null &&
        promoCode.timesUsed >= promoCode.maxUses
      ) {
        return NextResponse.json(
          { success: false, message: "Promo code usage limit reached" },
          { status: 400 }
        );
      }
    }

    // Calculate pricing
    const planPricing = await db.planPricing.findUnique({
      where: { plan: plan },
    });

    if (!planPricing) {
      return NextResponse.json(
        { success: false, message: "Plan pricing not found" },
        { status: 404 }
      );
    }

    const cycle = billingCycle === "ANNUAL" ? "ANNUAL" : "MONTHLY";
    const listAmount =
      cycle === "ANNUAL" ? planPricing.annualPrice : planPricing.monthlyPrice;

    // Price the plan under the coupon. A legacy FLAT_FEE code replaces the
    // price; percentage and flat rate codes become a Stripe coupon below so
    // Stripe charges the first month (or every month) exactly as configured.
    const priced = priceWithCoupon(
      planPricing.monthlyPrice,
      planPricing.annualPrice,
      cycle,
      promoCode
        ? {
            discountType: promoCode.discountType,
            percentageOff: promoCode.percentageOff,
            amountOff: promoCode.amountOff ? promoCode.amountOff.toNumber() : null,
            flatFeeAmount: promoCode.flatFeeAmount
              ? promoCode.flatFeeAmount.toNumber()
              : null,
            appliesTo: promoCode.appliesTo,
            freeTrialDays: promoCode.freeTrialDays,
          }
        : null
    );

    const subscriptionAmount =
      priced.flatFee !== null ? priced.firstPeriod : listAmount;
    const couponRule = priced.rule;

    // Get Stripe secret key from database (GLOBAL scope)
    const rootCompany = await db.company.findFirst({
      where: { isRoot: true },
    });

    if (!rootCompany) {
      return NextResponse.json(
        {
          success: false,
          message: "System configuration error: No root company found",
        },
        { status: 500 }
      );
    }

    const stripeGateway = await db.paymentGateway.findFirst({
      where: {
        companyId: rootCompany.id,
        provider: "stripe",
        isEnabled: true,
      },
    });

    if (!stripeGateway || !stripeGateway.secretKey) {
      return NextResponse.json(
        { success: false, message: "Stripe payment gateway not configured" },
        { status: 500 }
      );
    }

    // Decrypt the secret key
    const stripeSecretKey = decrypt(stripeGateway.secretKey).trim();

    // Create Stripe subscription
    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2025-10-29.clover",
    });

    // Get client IP for tax calculation
    const clientIp = getClientIp(req) || "127.0.0.1";

    // Create Stripe customer if not exists
    const customers = await stripe.customers.list({
      email: user.email!,
      limit: 1,
    });

    let customerId: string;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    } else {
      const customer = await stripe.customers.create({
        email: user.email!,
        name: user.name || undefined,
        payment_method: paymentMethodId,
        invoice_settings: {
          default_payment_method: paymentMethodId,
        },
        metadata: {
          userId: user.id,
          plan: plan,
        },
        // Enable tax ID collection for business customers
        tax_id_data: undefined, // Users can add tax ID later in billing portal
      });
      customerId = customer.id;
    }

    // Update customer with IP address for tax calculation
    await stripe.customers.update(customerId, {
      metadata: {
        last_ip: clientIp,
      },
    });

    // Attach payment method to customer
    await stripe.paymentMethods.attach(paymentMethodId, {
      customer: customerId,
    });

    await stripe.customers.update(customerId, {
      invoice_settings: {
        default_payment_method: paymentMethodId,
      },
    });

    // Create a price for the subscription
    const price = await stripe.prices.create({
      currency: "usd",
      unit_amount: Math.round(subscriptionAmount * 100), // Convert to cents
      recurring: {
        interval: billingCycle === "ANNUAL" ? "year" : "month",
      },
      product_data: {
        name: `OnTarget ERP - ${plan} Plan`,
        metadata: {
          plan: plan,
          promoCode: promoCode?.code || "",
        },
      },
      // Enable tax calculation for this price
      tax_behavior: "exclusive", // Tax is added on top of the price
    });

    // Calculate tax before creating subscription
    let taxCalculation = null;
    try {
      taxCalculation = await stripe.tax.calculations.create({
        currency: "usd",
        line_items: [
          {
            amount: Math.round(subscriptionAmount * 100),
            reference: `${plan}_plan`,
            tax_code: "txcd_10000000", // SaaS tax code
          },
        ],
        customer_details: {
          address_source: "billing",
          ip_address: clientIp,
        },
        expand: ["line_items.data.tax_breakdown"],
      });

      console.log("Tax calculation:", {
        subtotal: taxCalculation.amount_total,
        tax: taxCalculation.tax_amount_exclusive,
        total:
          taxCalculation.amount_total + taxCalculation.tax_amount_exclusive,
        taxRate:
          taxCalculation.tax_breakdown?.[0]?.tax_rate_details
            ?.percentage_decimal,
      });
    } catch (taxError) {
      console.error("Tax calculation failed (continuing without):", taxError);
      // Continue without tax if calculation fails
    }

    // Turn a percentage or flat rate code into a Stripe coupon. Stripe owns
    // proration and first-invoice handling, so the discount lands on the right
    // invoice for monthly and annual billing alike.
    let stripeCouponId: string | null = null;
    if (promoCode && couponRule && couponRule.value > 0) {
      const forever = couponRule.appliesTo === "EVERY_MONTH";
      const percentAppliesToWholeInvoice =
        couponRule.discountType === "PERCENT" &&
        !(cycle === "ANNUAL" && !forever);

      if (percentAppliesToWholeInvoice) {
        const coupon = await stripe.coupons.create({
          percent_off: couponRule.value,
          duration: forever ? "forever" : "once",
          name: promoCode.code,
        });
        stripeCouponId = coupon.id;
      } else {
        // Flat amounts, and a one-month discount on an annual invoice, are a
        // fixed amount off the first invoice.
        const amountOffDollars =
          couponRule.discountType === "FLAT"
            ? couponRule.value * (forever ? 12 : 1)
            : planPricing.monthlyPrice * (couponRule.value / 100);
        const coupon = await stripe.coupons.create({
          amount_off: Math.max(1, Math.round(amountOffDollars * 100)),
          currency: "usd",
          duration: forever ? "forever" : "once",
          name: promoCode.code,
        });
        stripeCouponId = coupon.id;
      }
    }

    // Create subscription with the price and automatic tax
    // Note: automatic_tax disabled for test mode if Stripe Tax not configured
    const isTestMode = stripeSecretKey.includes("_test_");
    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: price.id }],
      payment_behavior: "default_incomplete",
      payment_settings: { payment_method_types: ["card"] },
      expand: ["latest_invoice.payment_intent"],
      ...(stripeCouponId ? { discounts: [{ coupon: stripeCouponId }] } : {}),
      ...(promoCode?.discountType === "FREE_TRIAL" &&
      promoCode.freeTrialDays &&
      promoCode.freeTrialDays > 0
        ? { trial_period_days: promoCode.freeTrialDays }
        : {}),
      // Only enable automatic tax in production or if configured
      ...(isTestMode
        ? {}
        : {
            automatic_tax: {
              enabled: true,
            },
          }),
      metadata: {
        userId: user.id,
        plan: plan,
        billingCycle: billingCycle || "MONTHLY",
        promoCodeId: promoCodeId || "",
        promoCode: promoCode?.code || "",
        clientIp: clientIp,
      },
    });

    // Update user's plan
    await db.user.update({
      where: { id: user.id },
      data: {
        plan: plan,
      },
    });

    // Increment promo code usage if used
    if (promoCode) {
      await db.promoCode.update({
        where: { id: promoCode.id },
        data: {
          timesUsed: { increment: 1 },
        },
      });
    }

    // Create audit log
    await createAuditLog({
      userId: user.id,
      action: "USER_PLAN_SELECTED",
      description: `User selected plan: ${plan} (${
        billingCycle || "MONTHLY"
      } billing)${promoCode ? ` with promo code: ${promoCode.code}` : ""}`,
      metadata: {
        plan,
        billingCycle,
        subscriptionAmount: subscriptionAmount.toString(),
        taxAmount: taxCalculation
          ? (taxCalculation.tax_amount_exclusive / 100).toString()
          : "0",
        totalAmount: taxCalculation
          ? (
              (taxCalculation.amount_total +
                taxCalculation.tax_amount_exclusive) /
              100
            ).toString()
          : subscriptionAmount.toString(),
        promoCode: promoCode?.code || null,
        stripeSubscriptionId: subscription.id,
        clientIp,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Plan selected successfully",
      plan: plan,
      subscriptionId: subscription.id,
    });
  } catch (error) {
    console.error("Error selecting plan:", error);
    return NextResponse.json(
      { success: false, message: "Failed to select plan" },
      { status: 500 }
    );
  }
}
