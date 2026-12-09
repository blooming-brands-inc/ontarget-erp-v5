/**
 * The public read-only demo tenant.
 *
 * A single seeded ERP_CUSTOMER tenant ("Ironbridge Mechanical") with three
 * seats — admin, manager, staff — that anyone can sign into from /demo without
 * a password. Everything these accounts can reach is seeded sample data, and
 * every write is refused server side, so a visitor can click around a populated
 * ERP without a sales call and without touching a real customer's records.
 *
 * Keep these values in sync with `prisma/seed-demo.mjs`, which creates the
 * accounts, and with the read-only guard in `lib/validate-session.ts`.
 */

/** Every demo account lives on this domain; nothing else may use it. */
export const DEMO_EMAIL_DOMAIN = "demo.ontargetbrands.com";

/** Slug of the seeded tenant, used by the seed and the demo login route. */
export const DEMO_COMPANY_SLUG = "demo";

/**
 * Shared password, only needed if someone signs in through the normal form.
 * This is a public demo tenant, so the default is safe to publish. Deployments
 * that want a different one set DEMO_PASSWORD and re-run prisma/seed-demo.mjs.
 */
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "DemoAccess2026!";

export type DemoRole = "admin" | "manager" | "staff";

export interface DemoAccount {
  role: DemoRole;
  email: string;
  name: string;
  title: string;
  summary: string;
}

export const DEMO_ACCOUNTS: Record<DemoRole, DemoAccount> = {
  admin: {
    role: "admin",
    email: `admin@${DEMO_EMAIL_DOMAIN}`,
    name: "Marcus Bell",
    title: "Owner / Administrator",
    summary:
      "Company-wide view: revenue, staff, invoices, projects, payroll and settings.",
  },
  manager: {
    role: "manager",
    email: `manager@${DEMO_EMAIL_DOMAIN}`,
    name: "Priya Nandakumar",
    title: "Operations Manager",
    summary:
      "Dispatch and delivery: projects, teams, tasks, timesheets and service orders.",
  },
  staff: {
    role: "staff",
    email: `staff@${DEMO_EMAIL_DOMAIN}`,
    name: "Luis Ferreira",
    title: "Field Service Technician",
    summary:
      "The day-to-day seat: assigned work, clock in and out, catalog and documents.",
  },
};

export const DEMO_ROLES: DemoRole[] = ["admin", "manager", "staff"];

/**
 * True for the seeded demo accounts. This is what makes the demo read-only, so
 * it must be based on the account, never on a cookie or header a visitor can
 * set, drop or forge.
 */
export function isDemoEmail(email?: string | null): boolean {
  if (typeof email !== "string") return false;
  return email.trim().toLowerCase().endsWith(`@${DEMO_EMAIL_DOMAIN}`);
}

/**
 * Paths a demo session is still allowed to POST to. Logout and the demo login
 * itself must keep working; everything else is refused.
 */
const DEMO_SAFE_WRITE_PATHS = [
  "/api/auth/logout",
  "/api/auth/me",
  "/api/demo/login",
];

/**
 * A demo account may read anything it can see and write nothing, except for the
 * session routes above.
 */
export function isDemoReadOnlyRequest(
  method: string,
  pathname: string
): boolean {
  const verb = method.toUpperCase();
  if (verb === "GET" || verb === "HEAD" || verb === "OPTIONS") return false;

  const path = pathname.replace(/\/+$/, "") || "/";
  return !DEMO_SAFE_WRITE_PATHS.some(
    (allowed) => path === allowed || path.startsWith(`${allowed}/`)
  );
}

export const DEMO_READ_ONLY_MESSAGE =
  "The demo is read-only. Create a free account to make changes with your own data.";
