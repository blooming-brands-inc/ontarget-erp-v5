"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { OnboardingCheck } from "@/components/onboarding-check";
import { CartProvider } from "@/contexts/cart-context";
import { isDemoEmail } from "@/lib/demo";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    const checkAccess = async () => {
      try {
        const response = await fetch("/api/auth/me");
        const data = await response.json();

        // Redirect if not authenticated or if user is GUEST
        if (!data.authenticated || data.user?.role === "GUEST") {
          router.push("/");
          return;
        }

        setIsDemo(isDemoEmail(data.user?.email));
        setIsChecking(false);
      } catch (error) {
        console.error("Failed to check access:", error);
        router.push("/");
      }
    };

    checkAccess();
  }, [router]);

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="text-lg">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <CartProvider>
      <OnboardingCheck />
      {isDemo ? (
        <div className="bg-ot-inverse px-4 py-2 text-center font-ot-body text-ot-body-sm text-ot-on-inverse">
          <span className="font-ot-display uppercase tracking-[0.12em] text-ot-on-inverse-muted">
            Read-only demo
          </span>{" "}
          <span className="text-ot-on-inverse-muted">
            — Ironbridge Mechanical sample data. Nothing you change is saved.{" "}
          </span>
          <a href="/register" className="underline hover:text-ot-accent">
            Start your own trial
          </a>
        </div>
      ) : null}
      {children}
    </CartProvider>
  );
}
