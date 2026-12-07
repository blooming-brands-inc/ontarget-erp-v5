import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { z } from "zod";
import { createAuditLog, AUDIT_ACTIONS } from "@/lib/audit-log";
import { sendEmail, getWelcomeCustomerEmail } from "@/lib/email-service";

// Zod schema for registration validation
const registerSchema = z.object({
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
    .max(100, "Password must be less than 100 characters")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Password must contain at least one uppercase letter, one lowercase letter, and one number"
    ),
  plan: z
    .enum(["ESSENTIAL", "GROWTH", "ENTERPRISE"])
    .optional()
    .default("ESSENTIAL"),
  billingCycle: z.enum(["MONTHLY", "ANNUAL"]).optional().default("MONTHLY"),
  paymentMethodId: z.string().optional(), // Payment method from Stripe
  stripeCustomerId: z.string().optional(), // Stripe customer ID from setup intent
  isTrial: z.boolean().optional().default(false), // Free trial mode (30 days, no payment required)
  billingAddress: z
    .object({
      addressLine1: z.string(),
      addressLine2: z.string().optional(),
      city: z.string(),
      state: z.string(),
      country: z.string(),
      countryCode: z.string(),
      postalCode: z.string(),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate and sanitize input with Zod
    const validationResult = registerSchema.safeParse(body);

    if (!validationResult.success) {
      const errors = validationResult.error.issues.map((err) => ({
        field: err.path.join("."),
        message: err.message,
      }));

      return NextResponse.json(
        { error: "Validation failed", errors },
        { status: 400 }
      );
    }

    const {
      name,
      email,
      password,
      plan,
      billingCycle,
      paymentMethodId,
      stripeCustomerId,
      isTrial,
      billingAddress,
    } = validationResult.data;

    // Check if user already exists
    const existingUser = await db.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "User with this email already exists" },
        { status: 400 }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Generate email verification token (expires in 10 minutes)
    const verificationToken = crypto.randomBytes(32).toString("hex");
    const verificationTokenExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Trial length is 30 days whether or not a payment method was collected at
    // signup, so trial and paid signups end on the same day.
    const trialEndsAt = new Date();
    const trialDays = 30;
    trialEndsAt.setDate(trialEndsAt.getDate() + trialDays);

    // Create user (emailVerified = null until verified)
    const user = await db.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: "ERP_CUSTOMER", // Default role
        plan: plan,
        billingCycle: billingCycle, // Store billing cycle preference
        trialEndsAt: trialEndsAt,
        verificationToken,
        verificationTokenExpires,
        // Store billing address if provided
        ...(billingAddress && {
          addressLine1: billingAddress.addressLine1,
          addressLine2: billingAddress.addressLine2,
          city: billingAddress.city,
          state: billingAddress.state,
          country: billingAddress.country,
          postalCode: billingAddress.postalCode,
        }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        plan: true,
        billingCycle: true,
        createdAt: true,
      },
    });

    // Get user's geolocation for audit log
    let geoData = null;
    try {
      const geoResponse = await fetch(
        `${request.nextUrl.origin}/api/get-location`,
        {
          headers: {
            "x-forwarded-for": request.headers.get("x-forwarded-for") || "",
            "x-real-ip": request.headers.get("x-real-ip") || "",
          },
        }
      );
      if (geoResponse.ok) {
        geoData = await geoResponse.json();
      }
    } catch (error) {
      console.error("Error fetching geolocation:", error);
    }

    // Persist payment provider external id if provided (e.g., Stripe customer id)
    try {
      if (stripeCustomerId) {
        await db.customerPaymentProvider.create({
          data: {
            userId: user.id,
            provider: "STRIPE",
            externalId: stripeCustomerId,
          },
        });
      }
    } catch (providerErr) {
      // Log but don't fail registration — this is non-critical
      console.error("Failed to store payment provider info:", providerErr);
    }

    // Create audit log for user registration
    try {
      await createAuditLog({
        action: AUDIT_ACTIONS.ERP_CUSTOMER_REGISTERED,
        userId: user.id,
        companyId: null, // No company association yet
        description: `New OnTarget ERP customer registered: ${name}`,
        metadata: {
          userRole: "ERP_CUSTOMER",
          userName: name,
          userEmail: email,
          plan: plan,
          billingCycle: billingCycle,
          isTrial: isTrial,
          trialDays: trialDays,
          hasPaymentMethod: !!stripeCustomerId || !!paymentMethodId,
        },
        ipAddress: geoData?.ip || null,
        ipv4: geoData?.ipv4 || null,
        ipv6: geoData?.ipv6 || null,
        city: geoData?.city || null,
        state: geoData?.region || null,
        country: geoData?.country_name || null,
        countryFlag: geoData?.flag || null,
      });
    } catch (auditError) {
      console.error("Failed to create audit log:", auditError);
      // Don't fail registration if audit logging fails
    }

    // Send welcome email to new customer
    try {
      const { subject, html } = await getWelcomeCustomerEmail(
        user.name || email,
        email
      );
      await sendEmail({
        to: email,
        subject,
        html,
      });

      // Log welcome email sent
      await createAuditLog({
        action: AUDIT_ACTIONS.WELCOME_EMAIL_SENT,
        userId: user.id,
        entityType: "User",
        entityId: user.id,
        description: `Welcome email sent to new ERP customer: ${email}`,
        metadata: {
          email,
          userName: user.name,
          provider: "credentials",
          subject,
        },
      });
    } catch (emailError) {
      console.error("Failed to send welcome email:", emailError);

      // Log email failure
      await createAuditLog({
        action: AUDIT_ACTIONS.EMAIL_FAILED,
        userId: user.id,
        entityType: "User",
        entityId: user.id,
        description: `Failed to send welcome email to: ${email}`,
        metadata: {
          email,
          provider: "credentials",
          error:
            emailError instanceof Error
              ? emailError.message
              : String(emailError),
        },
      }).catch(console.error);
      // Don't fail registration if email fails
    }

    // Send verification email with token link
    try {
      const verificationLink = `${request.nextUrl.origin}/api/auth/verify-email?token=${verificationToken}`;
      const verificationHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Verify Your Email Address</h2>
          <p>Hi ${user.name || "there"},</p>
          <p>Please verify your email address to complete your registration and access OnTarget ERP.</p>
          <p>Click the button below to verify your email:</p>
          <a href="${verificationLink}" style="display: inline-block; padding: 12px 24px; background-color: #0070f3; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0;">Verify Email Address</a>
          <p>Or copy and paste this link into your browser:</p>
          <p style="color: #666; word-break: break-all;">${verificationLink}</p>
          <p style="color: #999; font-size: 14px; margin-top: 30px;"><strong>This link will expire in 10 minutes.</strong></p>
          <p style="color: #999; font-size: 14px;">If you didn't create an account, you can safely ignore this email.</p>
        </div>
      `;

      await sendEmail({
        to: email,
        subject: "Verify Your Email - OnTarget ERP",
        html: verificationHtml,
      });
    } catch (emailError) {
      console.error("Failed to send verification email:", emailError);
      // Don't fail registration if email fails, but user won't be able to login
    }

    return NextResponse.json(
      {
        success: true,
        message:
          "Account created successfully. Please check your email to verify your account.",
        user,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 }
    );
  }
}
