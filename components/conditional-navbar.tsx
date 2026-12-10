"use client";

import { usePathname } from "next/navigation";
import { Navbar } from "@/components/navbar";

export function ConditionalNavbar() {
  const pathname = usePathname();
  const isHomepage = pathname === "/";
  // The open-source page renders the landing header, like the homepage, so the
  // app navbar would sit on top of it and hide it.
  const isOpenSource = pathname === "/open-source";
  const isSetup = pathname === "/hashora-corp";
  const isDashboard = pathname?.startsWith("/dashboard");
  const isStorefront = pathname?.startsWith("/store");

  // The homepage and the first-run wizard render their own headers.
  if (isHomepage || isOpenSource || isSetup || isDashboard || isStorefront) {
    return null;
  }

  return <Navbar />;
}
