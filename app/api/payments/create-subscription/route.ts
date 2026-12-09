import { NextRequest, NextResponse } from "next/server";
import paymentsService from "@/lib/payments/service";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { validateSessionForAPI } from "@/lib/validate-session";
import { db } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const { user } = validation;

    const body = await request.json();
    const { customerId, plan, paymentMethodId } = body;
    if (!plan || !paymentMethodId) {
      return NextResponse.json(
        { error: "plan and paymentMethodId are required" },
        { status: 400 }
      );
    }

    // The billing customer is the one already linked to this account. A caller
    // must not name another customer: that would attach a card to, and start a
    // subscription on, somebody else's Stripe record.
    const storedCustomer = await db.customerPaymentProvider.findFirst({
      where: { userId: user.id, provider: "STRIPE" },
    });
    if (!storedCustomer) {
      return NextResponse.json(
        { error: "No payment profile found for this account" },
        { status: 400 }
      );
    }
    if (customerId && customerId !== storedCustomer.externalId) {
      return NextResponse.json(
        { error: "Forbidden - customer does not belong to this account" },
        { status: 403 }
      );
    }
    const resolvedCustomerId = storedCustomer.externalId;

    // Rate limiting: 10 subscription attempts per 15 minutes per account
    const rateLimit = checkRateLimit(user.id, RATE_LIMITS.PAYMENT_INTENT_CREATE);
    if (!rateLimit.success) {
      return NextResponse.json(
        {
          error: "Too many subscription attempts. Please try again later.",
          retryAfter: Math.ceil((rateLimit.resetTime - Date.now()) / 1000),
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.ceil((rateLimit.resetTime - Date.now()) / 1000)
            ),
          },
        }
      );
    }

    const gateway = await paymentsService.getRootGateway();
    if (!gateway) {
      return NextResponse.json(
        { error: "Payment gateway not configured" },
        { status: 400 }
      );
    }

    const priceId = paymentsService.getPriceIdForPlan(gateway, plan);
    if (!priceId) {
      return NextResponse.json(
        { error: "Price mapping not configured for plan" },
        { status: 400 }
      );
    }

    const provider =
      paymentsService.instantiateStripeProviderFromGateway(gateway);

    // Type guard to ensure we have a Stripe provider with required methods
    if (!("stripe" in provider) || !("createSubscription" in provider)) {
      return NextResponse.json(
        { error: "Provider does not support subscriptions" },
        { status: 400 }
      );
    }

    const stripeProvider = provider as any;

    // Attach payment method to customer and set as default
    try {
      await stripeProvider.stripe.paymentMethods.attach(paymentMethodId, {
        customer: resolvedCustomerId,
      });
      await stripeProvider.stripe.customers.update(resolvedCustomerId, {
        invoice_settings: { default_payment_method: paymentMethodId },
      });
    } catch (err) {
      console.error("Failed to attach payment method:", err);
      return NextResponse.json(
        { error: "Failed to attach payment method" },
        { status: 500 }
      );
    }

    const subRes = await stripeProvider.createSubscription({
      customerId: resolvedCustomerId,
      priceId,
      trialDays: 30,
      defaultPaymentMethod: paymentMethodId,
    });

    if (!subRes.success) {
      return NextResponse.json(
        { error: subRes.error || "Failed to create subscription" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      subscriptionId: subRes.subscriptionId,
      status: subRes.status,
    });
  } catch (error) {
    console.error("/api/payments/create-subscription error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
