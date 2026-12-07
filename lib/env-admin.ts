/**
 * Deployment-level super admin credentials.
 *
 * When ADMIN_EMAIL and ADMIN_PASSWORD are both present the installation
 * provisions its own super admin on boot and the first-run wizard is closed —
 * setup only exists for deployments that have not configured an account.
 *
 * A half-configured pair (one set, one missing) is treated as *not* configured
 * on purpose: refusing setup on half a credential pair would leave the instance
 * with no way in and nothing able to fix it from the UI. It warns loudly instead.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Matches the minimum the wizard enforces, so both paths accept the same passwords. */
export const MIN_ADMIN_PASSWORD_LENGTH = 8;

const warned = new Set<string>();

function warnOnce(message: string) {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(`[setup] ${message}`);
}

export type EnvAdminCredentials = {
  email: string;
  password: string;
  /** Display name for the created user record. ADMIN_NAME, defaults to "Super Admin". */
  name: string;
  /** Root company name. ADMIN_COMPANY_NAME, defaults to "OnTarget ERP". */
  companyName: string;
  /** Employee record job title. ADMIN_JOB_TITLE, defaults to "Chief Executive Officer". */
  jobTitle: string;
};

function readEnv(name: string): string {
  return (process.env[name] ?? "").trim();
}

/**
 * The credentials to bootstrap with, or null when the environment does not
 * describe a usable admin account.
 */
export function getEnvAdminCredentials(): EnvAdminCredentials | null {
  const email = readEnv("ADMIN_EMAIL").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";

  if (!email && !password) return null;

  if (!email || !password) {
    warnOnce(
      "ADMIN_EMAIL and ADMIN_PASSWORD must be set together. Setup stays enabled because a partial pair cannot create an account."
    );
    return null;
  }

  if (!EMAIL_PATTERN.test(email)) {
    warnOnce(
      `ADMIN_EMAIL is not a valid email address ("${email}"). Setup stays enabled because the bootstrap account cannot be created.`
    );
    return null;
  }

  if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    warnOnce(
      `ADMIN_PASSWORD must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters. Setup stays enabled because the bootstrap account cannot be created.`
    );
    return null;
  }

  return {
    email,
    password,
    name: readEnv("ADMIN_NAME") || "Super Admin",
    companyName: readEnv("ADMIN_COMPANY_NAME") || "OnTarget ERP",
    jobTitle: readEnv("ADMIN_JOB_TITLE") || "Chief Executive Officer",
  };
}

/**
 * True when this deployment manages its own super admin. Every entry point that
 * could create an account checks this: the wizard is only available when it is
 * false.
 */
export function isEnvAdminConfigured(): boolean {
  return getEnvAdminCredentials() !== null;
}
