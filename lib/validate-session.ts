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

/** Roles the test-session header may claim. */
const TEST_SESSION_ROLES = new Set([
  "SUPER_ADMIN",
  "ADMIN",
  "MANAGER",
  "STAFF",
  "ERP_CUSTOMER",
  "COMPANY_CUSTOMER",
  "CONTRACTOR",
  "SUPPLIER",
]);

/**
 * The `x-test-session` header lets a test act as a user without a real
 * session. It is honoured only when a test harness explicitly opts in with
 * `ALLOW_TEST_SESSION=true` *and* the process is not a production server.
 *
 * Both conditions matter: a deployed instance runs with NODE_ENV=production,
 * so it refuses the header even if that variable ever leaks into its
 * environment. Before this gate, anyone who could reach an API route could
 * send the header and be treated as a super admin — the pricing, provider-fee
 * and coupon endpoints all read the session through this helper.
 */
function isTestSessionEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.ALLOW_TEST_SESSION === "true"
  );
}

/**
 * Parses the header into a user, or null when it is not a usable identity.
 * A bare string is treated as a user id (the original behaviour); anything
 * with a role outside the known set is rejected rather than trusted.
 */
function parseTestSession(header: string): {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  plan: string;
  image: string | null;
} | null {
  let parsed: unknown;

  try {
    parsed = JSON.parse(header);
  } catch {
    parsed = { id: header };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }

  const candidate = parsed as Record<string, unknown>;
  const id = typeof candidate.id === "string" ? candidate.id.trim() : "";
  const claimedRole =
    typeof candidate.role === "string" ? candidate.role.toUpperCase() : "";
  // A bare id has no role; it keeps the original default of a plain customer.
  const role = claimedRole === "" ? "ERP_CUSTOMER" : claimedRole;

  if (!id || !TEST_SESSION_ROLES.has(role)) return null;

  return {
    id,
    name: typeof candidate.name === "string" ? candidate.name : null,
    email: typeof candidate.email === "string" ? candidate.email : null,
    role,
    plan: typeof candidate.plan === "string" ? candidate.plan : "TRIAL",
    image: typeof candidate.image === "string" ? candidate.image : null,
  };
}

/**
 * Validate session from request cookies
 * Returns user data if valid, or error response if invalid
 */
export async function validateSessionForAPI(
  request: NextRequest
): Promise<SessionValidation> {
  try {
    // Test-only identity injection. Ignored unless a test harness opted in (see
    // isTestSessionEnabled); production always falls through to the cookie.
    const testHeader = (
      request as { headers?: { get?: (name: string) => string | null } }
    ).headers?.get?.("x-test-session");

    if (testHeader) {
      if (isTestSessionEnabled()) {
        const testUser = parseTestSession(testHeader);

        if (!testUser) {
          try {
            const { NextResponse } = await import("next/server");
            return {
              valid: false,
              response: NextResponse.json(
                { error: "Unauthorized - Invalid test session" },
                { status: 401 }
              ),
              reason: "Invalid test session",
            };
          } catch {
            return {
              valid: false,
              response: new Response(
                JSON.stringify({ error: "Unauthorized - Invalid test session" }),
                { status: 401, headers: { "Content-Type": "application/json" } }
              ),
              reason: "Invalid test session",
            };
          }
        }

        return {
          valid: true,
          user: testUser as Pick<
            User,
            "id" | "name" | "email" | "role" | "plan" | "image"
          > as SessionValidationSuccess["user"],
          session: {
            id: "test-session",
            sessionToken: "test",
            userId: testUser.id,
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

      // Someone is trying to impersonate a user on a real server. Say so in the
      // log and carry on as an ordinary anonymous request.
      console.warn(
        "[Session Validation] Ignoring x-test-session header: test sessions are disabled in this environment"
      );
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
