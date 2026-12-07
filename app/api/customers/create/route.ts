import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { validateSessionForAPI } from "@/lib/validate-session";
import { PLAN_LIMITS } from "@/lib/plan-limits";

const customerCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be less than 100 characters"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Email is required")
    .email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100, "Password must be less than 100 characters"),
  companyId: z.string().min(1, "Company selection is required"),
  role: z.string().optional().default("COMPANY_CUSTOMER"),
  address: z
    .object({
      addressLine1: z.string().optional(),
      addressLine2: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
      countryCode: z.string().optional(),
      postalCode: z.string().optional(),
      latitude: z.number().optional(),
      longitude: z.number().optional(),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const validation = await validateSessionForAPI(request);
    if (!validation.valid) {
      return validation.response;
    }

    const user = validation.user;

    // Only certain roles can create customers
    const allowedRoles = ["SUPER_ADMIN", "ADMIN", "MANAGER"];
    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();

    // Validate and sanitize with Zod
    const validationResult = customerCreateSchema.safeParse(body);

    if (!validationResult.success) {
      const errors = validationResult.error.issues.map((err) => ({
        field: err.path.join("."),
        message: err.message,
      }));

      return NextResponse.json(
        {
          error: "Validation failed",
          errors,
          message: errors[0]?.message || "Invalid input",
        },
        { status: 400 }
      );
    }

    const { name, email, password, companyId, address } = validationResult.data;

    // Verify the company exists and user has access to it
    const company = await db.company.findUnique({
      where: { id: companyId },
      include: {
        owner: true,
        members: {
          where: { userId: user.id },
        },
      },
    });

    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    // Check if user is owner or member of the company
    const isOwner = company.ownerId === user.id;
    const isMember = company.members.length > 0;

    if (!isOwner && !isMember) {
      return NextResponse.json(
        { error: "You don't have access to this company" },
        { status: 403 }
      );
    }

    // Check customer limit (skip for SUPER_USER)
    if (company.owner.plan !== "SUPER_USER") {
      // Get company's subscription plan
      const subscription = await db.subscription.findFirst({
        where: {
          subscriberCompanyId: companyId,
          status: { in: ["TRIAL", "ACTIVE"] },
        },
        orderBy: { createdAt: "desc" },
      });

      const plan = subscription?.plan || "ESSENTIAL";
      const planLimits = PLAN_LIMITS[plan];

      // Count existing customers (users with COMPANY_CUSTOMER role)
      const customerCount = await db.companyMember.count({
        where: {
          companyId,
          user: { role: "COMPANY_CUSTOMER" },
        },
      });

      if (
        planLimits.customers !== Infinity &&
        customerCount >= planLimits.customers
      ) {
        return NextResponse.json(
          {
            error: `Customer limit reached. Your ${plan} plan allows ${planLimits.customers} customers. Upgrade to add more.`,
            limit: planLimits.customers,
            current: customerCount,
          },
          { status: 403 }
        );
      }
    }

    // Check if email already exists
    const existingUser = await db.user.findUnique({
      where: { email: email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "A user with this email already exists" },
        { status: 400 }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // A customer is a user plus its company membership. Writing them one at a
    // time left an orphan account whenever the membership insert failed: the
    // login existed, but every customer list reads memberships, so the customer
    // was invisible and the admin saw a failure on top of it.
    const customer = await db.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          name: name,
          email: email,
          password: hashedPassword,
          role: "COMPANY_CUSTOMER",
          plan: "COMPANY_CUSTOMER", // Company customers don't have subscription plans
          emailVerified: new Date(), // Auto-verify customers created by company admins
          addressLine1: address?.addressLine1,
          addressLine2: address?.addressLine2,
          city: address?.city,
          state: address?.state,
          country: address?.country,
          countryCode: address?.countryCode,
          postalCode: address?.postalCode,
          latitude: address?.latitude,
          longitude: address?.longitude,
        },
      });

      await tx.companyMember.create({
        data: {
          userId: createdUser.id,
          companyId: companyId,
          role: "STAFF", // Default company role for customers
        },
      });

      return createdUser;
    });

    // An audit write is not allowed to turn a successful create into an error.
    try {
      await db.auditLog.create({
        data: {
          userId: user.id,
          action: "CREATE_CUSTOMER",
          entityType: "User",
          entityId: customer.id,
          description: `Created customer: ${customer.name} (${customer.email})`,
          metadata: JSON.stringify({
            customerName: customer.name,
            customerEmail: customer.email,
            customerId: customer.id,
            companyId: companyId,
            companyName: company.name,
          }),
          companyId: companyId,
          ipAddress:
            request.headers.get("x-forwarded-for") ||
            request.headers.get("x-real-ip") ||
            "unknown",
        },
      });
    } catch (auditError) {
      console.error("Failed to write CREATE_CUSTOMER audit log:", auditError);
    }

    return NextResponse.json({
      success: true,
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        role: customer.role,
        companyId: companyId,
        createdAt: customer.createdAt,
      },
    });
  } catch (error) {
    console.error("Error creating customer:", error);
    return NextResponse.json(
      { error: "Failed to create customer" },
      { status: 500 }
    );
  }
}
