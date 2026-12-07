"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Rocket,
  ShieldCheck,
  User,
} from "lucide-react";

import { BrandLogo } from "@/components/stitch/brand-logo";
import { StitchThemeToggle } from "@/components/stitch/theme-toggle";

const INPUT_CLASS =
  "w-full rounded-ot-sm border border-ot-line-strong bg-ot-surface-1 px-3 py-2 font-ot-body text-ot-body text-ot-fg transition-colors duration-[120ms] placeholder:text-ot-fg-muted/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ot-accent disabled:cursor-not-allowed disabled:opacity-60";

const ERROR_CLASS =
  "rounded-ot-sm border border-ot-danger/40 bg-ot-danger-soft px-3 py-2 font-ot-body text-ot-body text-ot-on-danger-soft";

type FieldProps = {
  id: string;
  label: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
};

function Field({ id, label, hint, required, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block font-ot-display text-ot-label text-ot-fg"
      >
        {label}
        {required ? (
          <span aria-hidden="true" className="ml-1 text-ot-accent">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint ? (
        <p className="font-ot-body text-ot-label-sm text-ot-fg-muted">{hint}</p>
      ) : null}
    </div>
  );
}

type StepProps = {
  icon: typeof User;
  title: string;
  description: string;
  children: ReactNode;
};

function Step({ icon: Icon, title, description, children }: StepProps) {
  return (
    <section className="flex flex-col gap-4 border-t border-ot-line pt-6 first:border-t-0 first:pt-0">
      <header className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-ot-sm bg-ot-accent-soft text-ot-accent-soft-fg">
          <Icon aria-hidden="true" className="h-4 w-4" />
        </span>
        <div>
          <h2 className="font-ot-display text-ot-title text-ot-fg">{title}</h2>
          <p className="font-ot-body text-ot-body text-ot-fg-muted">
            {description}
          </p>
        </div>
      </header>
      {children}
    </section>
  );
}

export default function SetupPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    systemName: "",
    companyName: "",
    companySlogan: "",
    jobTitle: "",
    payRate: "",
  });
  const [error, setError] = useState("");
  const [setupLocked, setSetupLocked] = useState(false);
  const [databaseNotice, setDatabaseNotice] = useState("");
  const [schemaState, setSchemaState] = useState<
    "ready" | "uninitialized" | "unavailable" | null
  >(null);

  // Check if setup is needed
  useEffect(() => {
    const checkSetup = async () => {
      try {
        const response = await fetch("/api/setup/check");
        const data = await response.json().catch(() => ({}));

        // A deployment that sets ADMIN_EMAIL and ADMIN_PASSWORD owns the super
        // admin: the wizard must not offer to create another one.
        if (data.setupLocked) {
          setSetupLocked(true);
          if (data.error) {
            setDatabaseNotice(String(data.error));
          }
          setIsChecking(false);
          return;
        }

        if (response.ok && data.hasSetup) {
          // Setup already complete, redirect to home
          router.push("/");
          return;
        }

        if (typeof data.schema === "string") {
          setSchemaState(data.schema);
        }
        if (data.error) {
          setDatabaseNotice(String(data.error));
        }
      } catch (error) {
        console.error("Failed to check setup status:", error);
      } finally {
        setIsChecking(false);
      }
    };
    checkSetup();
  }, [router]);

  const updateField = (field: keyof typeof formData, value: string) => {
    setFormData((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Validate passwords match
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    // Validate password strength
    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters long");
      return;
    }

    // Validate required fields
    if (!formData.name || !formData.email || !formData.companyName) {
      setError("Please fill in all required fields");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/setup/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          systemName: formData.systemName,
          companyName: formData.companyName,
          companySlogan: formData.companySlogan,
          jobTitle: formData.jobTitle,
          payRate: formData.payRate,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        // `detail` carries the underlying reason (database unreachable, schema
        // provisioning error) so a failed first run says what to fix.
        throw new Error(
          [data.error, data.detail].filter(Boolean).join(" — ") || "Setup failed"
        );
      }

      // Setup successful and cookie is already set by the API
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      setIsLoading(false);
    }
  };

  return (
    <div className="ot-root flex min-h-dvh flex-col bg-ot-surface">
      <header className="border-b border-ot-line bg-ot-surface-1">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
          <BrandLogo className="h-9" />
          <div className="flex items-center gap-3">
            <span className="hidden font-ot-display text-ot-label-sm text-ot-fg-muted sm:inline">
              FIRST-RUN SETUP
            </span>
            <StitchThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex flex-1 justify-center px-6 py-10 md:py-14">
        <div className="w-full max-w-2xl">
          {isChecking ? (
            <div className="flex flex-col items-center gap-4 py-24">
              <Loader2
                aria-hidden="true"
                className="h-6 w-6 animate-spin text-ot-accent"
              />
              <p className="font-ot-body text-ot-body text-ot-fg-muted">
                Checking setup status…
              </p>
            </div>
          ) : setupLocked ? (
            <div className="rounded-ot-md border border-ot-line bg-ot-surface-1 p-6">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-ot-sm bg-ot-accent-soft text-ot-accent-soft-fg">
                  <Lock aria-hidden="true" className="h-4 w-4" />
                </span>
                <div>
                  <h1 className="font-ot-display text-ot-title text-ot-fg">
                    Setup is managed by configuration
                  </h1>
                  <p className="mt-2 max-w-prose font-ot-body text-ot-body text-ot-fg-muted">
                    This installation provisions its Super Admin from{" "}
                    <code className="font-ot-mono text-ot-label">ADMIN_EMAIL</code>{" "}
                    and{" "}
                    <code className="font-ot-mono text-ot-label">ADMIN_PASSWORD</code>
                    . Sign in with those credentials. The first-run wizard is
                    disabled while both variables are set — remove them and
                    restart to run it instead.
                  </p>
                  {databaseNotice ? (
                    <p role="alert" className={`mt-4 ${ERROR_CLASS}`}>
                      {databaseNotice}
                    </p>
                  ) : null}
                  <p className="mt-3">
                    <a
                      href="/login"
                      className="inline-flex items-center gap-2 rounded-ot-sm bg-ot-accent px-4 py-2 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-inverse hover:text-ot-on-inverse focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ot-accent"
                    >
                      Continue to sign in
                    </a>
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              <p className="font-ot-display text-ot-label-sm text-ot-accent">
                SYSTEM INITIALIZATION
              </p>
              <h1 className="mt-2 font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline">
                Welcome to OnTarget ERP
              </h1>
              <p className="mt-2 max-w-prose font-ot-body text-ot-body-lg text-ot-fg-muted">
                Create your Super Admin account and configure the root company
                this instance runs under. You can add more users and companies
                later.
              </p>

              {schemaState === "uninitialized" ? (
                <p className="mt-4 rounded-ot-sm border border-ot-line bg-ot-accent-soft px-3 py-2 font-ot-body text-ot-body text-ot-accent-soft-fg">
                  This database is empty. Submitting creates every table and
                  records the migrations, so no manual migration step is needed —
                  the first run just takes a few seconds longer.
                </p>
              ) : null}

              {databaseNotice ? (
                <p role="alert" className={`mt-4 ${ERROR_CLASS}`}>
                  {databaseNotice}
                </p>
              ) : null}

              <form
                onSubmit={handleSubmit}
                className="mt-8 flex flex-col gap-6 rounded-ot-md border border-ot-line bg-ot-surface-1 p-6"
              >
                {error ? (
                  <div role="alert" className={ERROR_CLASS}>
                    {error}
                  </div>
                ) : null}

                <Step
                  icon={ShieldCheck}
                  title="System"
                  description="Names the instance itself. Changeable later in branding settings."
                >
                  <Field
                    id="systemName"
                    label="System name"
                    hint="Defaults to OnTarget ERP when left blank."
                  >
                    <input
                      id="systemName"
                      type="text"
                      autoComplete="organization"
                      className={INPUT_CLASS}
                      placeholder="OnTarget ERP"
                      value={formData.systemName}
                      onChange={(e) => updateField("systemName", e.target.value)}
                      disabled={isLoading}
                    />
                  </Field>
                </Step>

                <Step
                  icon={User}
                  title="Super Admin account"
                  description="This account owns the installation and has full administrative access."
                >
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field id="name" label="Full name" required>
                      <input
                        id="name"
                        type="text"
                        autoComplete="name"
                        className={INPUT_CLASS}
                        placeholder="John Doe"
                        value={formData.name}
                        onChange={(e) => updateField("name", e.target.value)}
                        required
                        disabled={isLoading}
                      />
                    </Field>

                    <Field id="email" label="Email" required>
                      <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        className={INPUT_CLASS}
                        placeholder="admin@company.com"
                        value={formData.email}
                        onChange={(e) => updateField("email", e.target.value)}
                        required
                        disabled={isLoading}
                      />
                    </Field>

                    <Field
                      id="jobTitle"
                      label="Job title"
                      required
                      hint="Your employee record in the root company."
                    >
                      <input
                        id="jobTitle"
                        type="text"
                        autoComplete="organization-title"
                        className={INPUT_CLASS}
                        placeholder="Chief Executive Officer"
                        value={formData.jobTitle}
                        onChange={(e) => updateField("jobTitle", e.target.value)}
                        required
                        disabled={isLoading}
                      />
                    </Field>

                    <Field
                      id="payRate"
                      label="Hourly pay rate"
                      required
                      hint="Used for payroll calculations."
                    >
                      <input
                        id="payRate"
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        className={INPUT_CLASS}
                        placeholder="75.00"
                        value={formData.payRate}
                        onChange={(e) => updateField("payRate", e.target.value)}
                        required
                        disabled={isLoading}
                      />
                    </Field>

                    <Field
                      id="password"
                      label="Password"
                      required
                      hint="Minimum 8 characters."
                    >
                      <div className="relative">
                        <input
                          id="password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          className={`${INPUT_CLASS} pr-10`}
                          placeholder="••••••••"
                          value={formData.password}
                          onChange={(e) =>
                            updateField("password", e.target.value)
                          }
                          required
                          minLength={8}
                          disabled={isLoading}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((value) => !value)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-ot-sm p-1 text-ot-fg-muted transition-colors duration-[120ms] hover:text-ot-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ot-accent"
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          disabled={isLoading}
                        >
                          {showPassword ? (
                            <EyeOff aria-hidden="true" className="h-4 w-4" />
                          ) : (
                            <Eye aria-hidden="true" className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </Field>

                    <Field id="confirmPassword" label="Confirm password" required>
                      <div className="relative">
                        <input
                          id="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          autoComplete="new-password"
                          className={`${INPUT_CLASS} pr-10`}
                          placeholder="••••••••"
                          value={formData.confirmPassword}
                          onChange={(e) =>
                            updateField("confirmPassword", e.target.value)
                          }
                          required
                          minLength={8}
                          disabled={isLoading}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setShowConfirmPassword((value) => !value)
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-ot-sm p-1 text-ot-fg-muted transition-colors duration-[120ms] hover:text-ot-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ot-accent"
                          aria-label={
                            showConfirmPassword
                              ? "Hide password confirmation"
                              : "Show password confirmation"
                          }
                          disabled={isLoading}
                        >
                          {showConfirmPassword ? (
                            <EyeOff aria-hidden="true" className="h-4 w-4" />
                          ) : (
                            <Eye aria-hidden="true" className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </Field>
                  </div>
                </Step>

                <Step
                  icon={Building2}
                  title="Root company"
                  description="The top-level company this installation bills and operates as."
                >
                  <div className="grid grid-cols-1 gap-4">
                    <Field id="companyName" label="Company name" required>
                      <input
                        id="companyName"
                        type="text"
                        autoComplete="organization"
                        className={INPUT_CLASS}
                        placeholder="OnTarget Brands Inc"
                        value={formData.companyName}
                        onChange={(e) =>
                          updateField("companyName", e.target.value)
                        }
                        required
                        disabled={isLoading}
                      />
                    </Field>

                    <Field
                      id="companySlogan"
                      label="Company slogan"
                      hint="A tagline or mission statement shown across the app."
                    >
                      <input
                        id="companySlogan"
                        type="text"
                        className={INPUT_CLASS}
                        placeholder="Innovating for tomorrow"
                        value={formData.companySlogan}
                        onChange={(e) =>
                          updateField("companySlogan", e.target.value)
                        }
                        disabled={isLoading}
                      />
                    </Field>
                  </div>
                </Step>

                <div className="border-t border-ot-line pt-6">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-ot-sm bg-ot-accent px-5 py-2.5 font-ot-display text-ot-label text-ot-on-accent transition-colors duration-[120ms] hover:bg-ot-inverse hover:text-ot-on-inverse focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ot-accent disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isLoading ? (
                      <>
                        <Loader2
                          aria-hidden="true"
                          className="h-4 w-4 animate-spin"
                        />
                        Initializing system…
                      </>
                    ) : (
                      <>
                        <Rocket aria-hidden="true" className="h-4 w-4" />
                        Initialize system &amp; sign in
                      </>
                    )}
                  </button>

                  <p className="mt-3 font-ot-body text-ot-label-sm text-ot-fg-muted">
                    Creating this account grants full administrative access to
                    the installation. Additional users and companies can be
                    added once setup completes.
                  </p>
                </div>
              </form>
            </>
          )}
        </div>
      </main>

      <footer className="border-t border-ot-line bg-ot-surface-1 py-4">
        <p className="mx-auto max-w-7xl px-6 font-ot-display text-ot-label-sm text-ot-fg-muted">
          © {new Date().getFullYear()} Blooming Brands Inc · OnTarget ERP.
          Boston, Massachusetts.
        </p>
      </footer>
    </div>
  );
}
