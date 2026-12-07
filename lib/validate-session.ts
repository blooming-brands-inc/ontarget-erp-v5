/**
 * Session Validation Helper for API Routes
 *
 * Provides a simple way to validate sessions in API routes
 * and return standardized error responses.
 *
 * Usage:
 * ```typescript
 * import { validateSessionForAPI } from "@/lib/validate-session";
 *
 * export async function POST(request: NextRequest) {
 *   const validation = await validateSessionForAPI(request);
 *   if (!validation.valid) {
 *     return validation.response; // Returns appropriate error response
 *   }
 *
 *   const { user, session } = validation;
 *   // Continue with authenticated request
 * }
 * ```
 */

import type { NextRequest } from "next/server";
import type { User } from "@prisma/client";
import {
  validateSession,
  type ValidateSessionResult,
} from "./session-manager.ts";
import {
  DEMO_READ_ONLY_MESSAGE,
  isDemoEmail,
  isDemoReadOnlyRequest,
} from "./demo";

export interface SessionValidationSuccess {
  valid: true;
  user: NonNullable<ValidateSessionResult["user"]>;
  session: NonNullable<ValidateSessionResult["session"]>;
}

export interface SessionValidationError {
  valid: false;
  // Can be either a native Response (used by tests) or NextResponse in Next runtime
  response: Response | import("next/server").NextResponse;
  reason: string;
}

export type SessionValidation =
  | SessionValidationSuccess
  | SessionValidationError;

/**
 * Validate session from request cookies
 * Returns user data if valid, or error response if invalid
 */
export async function validateSessionForAPI(
  request: NextRequest
): Promise<SessionValidation> {
  try {
    // Test helper: allow tests to inject a fake user via header 'x-test-session' (JSON-encoded user object)
    const testHeader = (
      request as { headers?: { get?: (name: string) => string | null } }
    ).headers?.get?.("x-test-session");
    if (testHeader) {
      let testUser: Pick<
        User,
        "id" | "name" | "email" | "role" | "plan" | "image"
      > | null = null;
      try {
        testUser = JSON.parse(testHeader);
      } catch {
        testUser = {
          id: String(testHeader),
          name: null,
          email: null,
          role: "ERP_CUSTOMER" as const,
          plan: "TRIAL" as const,
          image: null,
        };
      }
      return {
        valid: true,
        user: testUser!,
        session: {
          id: "test-session",
          sessionToken: "test",
          userId: testUser!.id,
          expires: new Date(),
          sessionIpAddress: null,
          sessionIpv4: null,
          sessionIpv6: null,
          sessionCity: null,
          sessionState: null,
          sessionCountry: null,
          sessionCountryFlag: null,
          sessionUserAgent: null,
        },
      } as SessionValidationSuccess;
    }

    // Get session token from cookie (defer importing next headers at runtime so tests don't import next/server)
    const { cookies } = await import("next/headers");
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("sessionToken")?.value;

    if (!sessionToken) {
      try {
        const { NextResponse } = await import("next/server");
        return {
          valid: false,
          response: NextResponse.json(
            { error: "Unauthorized - No session token" },
            { status: 401 }
          ),
          reason: "No session token",
        };
      } catch {
        return {
          valid: false,
          response: new Response(
            JSON.stringify({ error: "Unauthorized - No session token" }),
            { status: 401, headers: { "Content-Type": "application/json" } }
          ),
          reason: "No session token",
        };
      }
    }

    // Get client IP for validation
    const clientIp =
      request.headers.get("x-forwarded-for") ||
      request.headers.get("x-real-ip") ||
      null;

    // Validate session
    const validation = await validateSession(sessionToken, {
      validateIp: false, // Set to true for stricter security
      currentIp: clientIp || undefined,
    });

    if (!validation.valid || !validation.user || !validation.session) {
      try {
        const { NextResponse } = await import("next/server");
        return {
          valid: false,
          response: NextResponse.json(
            {
              error: `Unauthorized - ${validation.reason || "Invalid session"}`,
            },
            { status: 401 }
          ),
          reason: validation.reason || "Invalid session",
        };
      } catch {
        return {
          valid: false,
          response: new Response(
            JSON.stringify({
              error: `Unauthorized - ${validation.reason || "Invalid session"}`,
            }),
            { status: 401, headers: { "Content-Type": "application/json" } }
          ),
          reason: validation.reason || "Invalid session",
        };
      }
    }

    // The public demo tenant is read-only. Refusing here covers every API route
    // that validates its session through this helper, which is the single place
    // a demo visitor could otherwise create, edit or delete seeded records.
    if (
      isDemoEmail(validation.user.email) &&
      isDemoReadOnlyRequest(request.method, new URL(request.url).pathname)
    ) {
      try {
        const { NextResponse } = await import("next/server");
        return {
          valid: false,
          response: NextResponse.json(
            { error: DEMO_READ_ONLY_MESSAGE, demo: true, readOnly: true },
            { status: 403 }
          ),
          reason: "Demo account is read-only",
        };
      } catch {
        return {
          valid: false,
          response: new Response(
            JSON.stringify({ error: DEMO_READ_ONLY_MESSAGE, demo: true }),
            {
              status: 403,
              headers: { "Content-Type": "application/json" },
            }
          ),
          reason: "Demo account is read-only",
        };
      }
    }

    return {
      valid: true,
      user: validation.user,
      session: validation.session,
    };
  } catch (error) {
    console.error("[Session Validation Error]:", error);
    try {
      const { NextResponse } = await import("next/server");
      return {
        valid: false,
        response: NextResponse.json(
          { error: "Session validation failed" },
          { status: 500 }
        ),
        reason: "Validation error",
      };
    } catch {
      return {
        valid: false,
        response: new Response(
          JSON.stringify({ error: "Session validation failed" }),
          { status: 500, headers: { "Content-Type": "application/json" } }
        ),
        reason: "Validation error",
      };
    }
  }
}

/**
 * Check if user has specific role
 */
export function hasRole(
  user: SessionValidationSuccess["user"],
  roles: string | string[]
): boolean {
  const roleArray = Array.isArray(roles) ? roles : [roles];
  return roleArray.includes(user.role);
}

/**
 * Validate session and check for specific role
 */
export async function validateSessionWithRole(
  request: NextRequest,
  requiredRoles: string | string[]
): Promise<SessionValidation> {
  const validation = await validateSessionForAPI(request);

  if (!validation.valid) {
    return validation;
  }

  if (!hasRole(validation.user, requiredRoles)) {
    const { NextResponse } = await import("next/server");
    return {
      valid: false,
      response: NextResponse.json(
        {
          error: `Forbidden - Requires ${
            Array.isArray(requiredRoles)
              ? requiredRoles.join(" or ")
              : requiredRoles
          } role`,
        },
        { status: 403 }
      ),
      reason: "Insufficient permissions",
    };
  }

  return validation;
}
