import { NextRequest, NextResponse } from "next/server";
import paymentsService from "@/lib/payments/service";
import { db } from "@/lib/db";
import { createAuditLog, AUDIT_ACTIONS } from "@/lib/audit-log";
import { validateSessionForAPI } from "@/lib/validate-session";

export async function POST(request: NextRequest) {
  try {
    // Linking a live Stripe subscription to a company grants that company a
    // paid plan, so only the platform super admin may do it.
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }
    if (validation.user.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Unauthorized - Super Admin only" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { subscriptionId, subscriberCompanyId } = body;
    if (!subscriptionId || !subscriberCompanyId) {
      return NextResponse.json(
        { error: "subscriptionId and subscriberCompanyId are required" },
        { status: 400 }
      );
    }

    const gateway = await paymentsService.getRootGateway();
    if (!gateway)
      return NextResponse.json(
        { error: "Payment gateway not configured" },
        { status: 400 }
      );

    const provider =
      paymentsService.instantiateStripeProviderFromGateway(gateway);

    // Retrieve subscription from Stripe
    const stripeSub = await (provider as any).stripe.subscriptions.retrieve(
      subscriptionId
    );
    if (!stripeSub)
      return NextResponse.json(
        { error: "Subscription not found" },
        { status: 404 }
      );

    // Determine priceId and plan
    const items = stripeSub.items?.data || [];
    const priceId = items[0]?.price?.id as string | undefined;
    const plan = priceId
      ? paymentsService.getPlanFromPriceId(gateway, priceId)
      : null;

    // Compose subscription record
    const statusMap: Record<string, string> = {
      trialing: "TRIAL",
      active: "ACTIVE",
      past_due: "PAST_DUE",
      canceled: "CANCELLED",
      unpaid: "PAST_DUE",
    };

    const status = statusMap[stripeSub.status] || "TRIAL";

    const trialEndsAt = stripeSub.trial_end
      ? new Date(stripeSub.trial_end * 1000)
      : null;
    const billingCycleStart = stripeSub.current_period_start
      ? new Date(stripeSub.current_period_start * 1000)
      : null;
    const billingCycleEnd = stripeSub.current_period_end
      ? new Date(stripeSub.current_period_end * 1000)
      : null;

    // Validate subscriber company exists
    const company = await db.company.findUnique({
      where: { id: subscriberCompanyId },
    });
    if (!company)
      return NextResponse.json(
        { error: "Subscriber company not found" },
        { status: 404 }
      );

    // The Stripe subscription must belong to the company it is being linked to.
    // The payer is the Stripe customer recorded for a user; that user must own
    // the company or be a member of it.
    const stripeCustomerId =
      typeof stripeSub.customer === "string"
        ? stripeSub.customer
        : stripeSub.customer?.id;
    const payer = stripeCustomerId
      ? await db.customerPaymentProvider.findFirst({
          where: { provider: "STRIPE", externalId: stripeCustomerId },
        })
      : null;
    const payerMembership = payer
      ? await db.companyMember.findUnique({
          where: {
            userId_companyId: {
              userId: payer.userId,
              companyId: subscriberCompanyId,
            },
          },
        })
      : null;
    const belongsToCompany =
      !!payer && (payer.userId === company.ownerId || !!payerMembership);
    if (!belongsToCompany) {
      return NextResponse.json(
        { error: "Subscription does not belong to this company" },
        { status: 403 }
      );
    }

    // Ensure no existing subscription for this root/subscriber pair
    const existing = await db.subscription.findFirst({
      where: { rootCompanyId: gateway.companyId, subscriberCompanyId },
    });
    if (existing) {
      // If exists, update externalSubscriptionId if missing
      const updated = await db.subscription.update({
        where: { id: existing.id },
        data: { externalSubscriptionId: subscriptionId },
      });

      await createAuditLog({
        action: AUDIT_ACTIONS.SUBSCRIPTION_PLAN_CHANGED,
        companyId: gateway.companyId,
        entityType: "Subscription",
        entityId: updated.id,
        description: `Linked Stripe subscription ${subscriptionId} to existing subscription ${updated.id}`,
        metadata: { stripeSubscriptionId: subscriptionId, subscriberCompanyId },
      });

      return NextResponse.json({
        success: true,
        subscriptionId: existing.id,
        updated: true,
      });
    }

    const created = await db.subscription.create({
      data: {
        rootCompanyId: gateway.companyId,
        subscriberCompanyId,
        plan: (plan as any) || "ESSENTIAL",
        status: status as "ACTIVE" | "PAST_DUE" | "CANCELLED" | "TRIAL",
        trialEndsAt,
        billingCycleStart,
        billingCycleEnd,
        externalSubscriptionId: subscriptionId,
      },
    });

    await createAuditLog({
      action: AUDIT_ACTIONS.SUBSCRIPTION_PLAN_CHANGED,
      companyId: gateway.companyId,
      entityType: "Subscription",
      entityId: created.id,
      description: `Created subscription for company ${subscriberCompanyId} from Stripe subscription ${subscriptionId}`,
      metadata: { stripeSubscriptionId: subscriptionId, subscriberCompanyId },
    });

    return NextResponse.json({
      success: true,
      subscriptionId: created.id,
      plan: created.plan,
    });
  } catch (error) {
    console.error("/api/payments/assign-subscription error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
