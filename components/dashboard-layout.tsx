"use client";

import { LogOut, ChevronLeft, ChevronRight, Menu, X } from "lucide-react";
import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";

import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";
import { getRoleMenuItems } from "@/components/dashboard-menus/main-dashboard-menu";
import { getProxiedImageUrl } from "@/lib/image-proxy";
import { LogoImage } from "@/components/logo-image";
import { brandAssetsForTheme } from "@/components/stitch/brand-logo";
import { useCart } from "@/contexts/cart-context";

interface DashboardLayoutProps {
  children: React.ReactNode;
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string;
    plan?: string | null;
  };
  containerClassName?: string;
}

// Shell state that has to outlive a navigation.
//
// Every dashboard page renders <DashboardLayout> itself, so a client-side
// navigation unmounts and remounts this component. Without a cache the sidebar
// resets its collapsed state and refetches branding and the company count on
// every click, which shows up as the whole menu refreshing.
type DashboardBranding = {
  name: string;
  slogan: string;
  logo: string | null;
  logoLight: string | null;
  logoDark: string | null;
  /** True when a white-label customer's own branding is in use. */
  isWhiteLabel?: boolean;
};

const DEFAULT_BRANDING: DashboardBranding = {
  name: "OnTarget ERP",
  slogan: "People Driven & AI Insight",
  logo: null,
  logoLight: null,
  logoDark: null,
  isWhiteLabel: false,
};

let brandingCache: DashboardBranding | null = null;
let companyCountCache: number | null = null;
let companyRoleCache: string | null = null;
let sidebarCollapsed = false;

/** Cleared on sign-out so the next user never sees the previous session's menu. */
function resetDashboardShellCache() {
  brandingCache = null;
  companyCountCache = null;
  companyRoleCache = null;
  sidebarCollapsed = false;
}

export function DashboardLayout({
  children,
  user,
  containerClassName,
}: DashboardLayoutProps) {
  const [isCollapsed, setIsCollapsed] = React.useState(sidebarCollapsed);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  // Seeded from the previous mount, so a navigation cannot blank the badge.
  const [companyCount, setCompanyCount] = React.useState(
    () => companyCountCache ?? 0
  );
  const [userImage, setUserImage] = React.useState(user?.image);
  // Seeded from the previous mount, so the logo does not pop in again.
  const [branding, setBranding] =
    React.useState<DashboardBranding>(() => brandingCache ?? DEFAULT_BRANDING);
  const pathname = usePathname();
  const router = useRouter();
  const { theme, resolvedTheme } = useTheme();
  const { itemCount } = useCart();

  // Determine which logo to display based on theme
  const currentLogo = React.useMemo(() => {
    const activeTheme = theme === "system" ? resolvedTheme : theme;

    if (activeTheme === "dark" && branding.logoDark) {
      return branding.logoDark;
    }
    if (activeTheme === "light" && branding.logoLight) {
      return branding.logoLight;
    }
    // Fallback to general logo or null
    return branding.logo;
  }, [
    theme,
    resolvedTheme,
    branding.logoLight,
    branding.logoDark,
    branding.logo,
  ]);

  // Check if we're using theme-specific branding (image only) vs fallback (name+slogan+logo)
  const hasThemeLogo = React.useMemo(() => {
    const activeTheme = theme === "system" ? resolvedTheme : theme;
    return (
      (activeTheme === "dark" && branding.logoDark) ||
      (activeTheme === "light" && branding.logoLight)
    );
  }, [theme, resolvedTheme, branding.logoLight, branding.logoDark]);

  // Logos are usually drawn for one background only (light ink on a transparent
  // PNG, for example). When the same artwork is saved for both themes there is
  // no dedicated light-theme version, so keep it on the dark surface it was
  // designed for instead of rendering near-invisible ink on the white sidebar.
  const themeLogoNeedsDarkSurface = React.useMemo(() => {
    const activeTheme = theme === "system" ? resolvedTheme : theme;
    if (activeTheme !== "light" || !branding.logoLight) return false;
    return branding.logoLight === branding.logoDark;
  }, [theme, resolvedTheme, branding.logoLight, branding.logoDark]);

  // No uploaded logo means the shell must show the same lockup as the landing
  // page. The dashboard themes with next-themes (a `dark` class), so the file is
  // picked in JS here instead of with the marketing `data-ot-theme` CSS.
  const defaultBrandAssets = React.useMemo(() => {
    const activeTheme = theme === "system" ? resolvedTheme : theme;
    return brandAssetsForTheme(activeTheme);
  }, [theme, resolvedTheme]);

  const fetchCompanyCount = React.useCallback(async () => {
    try {
      const response = await fetch("/api/company/my-companies");
      if (response.ok) {
        const data = await response.json();
        const nextCount: number = data.count || 0;
        companyCountCache = nextCount;
        setCompanyCount(nextCount);
      }
    } catch (error) {
      console.error("Failed to fetch company count:", error);
    }
  }, []);

  const fetchBranding = React.useCallback(async () => {
    try {
      const response = await fetch("/api/branding?context=dashboard");
      if (response.ok) {
        const data = await response.json();
        brandingCache = data as DashboardBranding;
        setBranding(brandingCache);
      }
    } catch (error) {
      console.error("Failed to fetch branding:", error);
    }
  }, []);

  // Fetch branding on mount
  React.useEffect(() => {
    fetchBranding();

    // Listen for branding updates
    const handleBrandingUpdate = () => {
      fetchBranding();
    };

    window.addEventListener("branding-updated", handleBrandingUpdate);

    return () => {
      window.removeEventListener("branding-updated", handleBrandingUpdate);
    };
  }, [fetchBranding]);

  // Listen for profile image updates
  React.useEffect(() => {
    const handleProfileUpdate = (event: Event) => {
      const customEvent = event as CustomEvent;
      if (customEvent.detail?.imageUrl) {
        console.log(
          "🔔 Profile updated event received:",
          customEvent.detail.imageUrl
        );
        setUserImage(customEvent.detail.imageUrl);
      }
    };

    window.addEventListener("profile-updated", handleProfileUpdate);

    return () => {
      window.removeEventListener("profile-updated", handleProfileUpdate);
    };
  }, []);

  // Update local user image when prop changes
  React.useEffect(() => {
    setUserImage(user?.image);
  }, [user?.image]);

  // Fetch company count for menu
  React.useEffect(() => {
    if (
      user?.role &&
      (user.role === "SUPER_ADMIN" ||
        user.role === "ADMIN" ||
        user.role === "ERP_CUSTOMER")
    ) {
      fetchCompanyCount();
    }
  }, [user?.role, fetchCompanyCount]);

  // Get menu items based on user role, company count, and plan
  // Managers invited before the user role followed the company membership are
  // still STAFF on their user record, which hides Workforce, Orders and
  // Testimonials. Ask for the membership role once and show the manager menu.
  const [companyRole, setCompanyRole] = React.useState<string | null>(
    companyRoleCache
  );

  React.useEffect(() => {
    if (companyRoleCache !== null) return;
    const role = user?.role;
    if (role !== "STAFF" && role !== "CONTRACTOR") return;

    let cancelled = false;
    fetch("/api/auth/me")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const membershipRole = data?.user?.companyRole;
        if (cancelled || typeof membershipRole !== "string") return;
        companyRoleCache = membershipRole;
        setCompanyRole(membershipRole);
      })
      .catch(() => {
        // Falling back to the staff menu is safe.
      });

    return () => {
      cancelled = true;
    };
  }, [user?.role]);

  const menuRole =
    user?.role === "STAFF" && companyRole === "MANAGER"
      ? "MANAGER"
      : user?.role || "GUEST";

  const menuItems = getRoleMenuItems(menuRole, companyCount);

  const handleSignOut = async () => {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (response.ok) {
        // Redirect to home page after logout
        resetDashboardShellCache();
        router.push("/");
        router.refresh();
      }
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const getInitials = (name?: string | null) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const displayName = user?.name || user?.email || "User";

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile Menu Button */}
      <div className="fixed top-4 left-4 z-50 lg:hidden">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="h-10 w-10 bg-background shadow-md"
        >
          {isMobileMenuOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </Button>
      </div>

      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "flex flex-col border-r bg-muted/40 transition-all duration-300",
          "fixed lg:relative inset-y-0 left-0 z-40",
          "lg:translate-x-0",
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full",
          isCollapsed ? "w-16" : "w-64"
        )}
      >
        {/* Logo Section */}
        <div
          className={cn(
            "flex h-16 items-center border-b",
            hasThemeLogo ? "px-0" : "px-4"
          )}
        >
          {!isCollapsed ? (
            <Link
              href="/dashboard"
              className={cn(
                "flex items-center",
                hasThemeLogo ? "w-full" : "space-x-2"
              )}
            >
              {hasThemeLogo ? (
                // Theme-specific logo: Show ONLY the image (235px wide)
                <div className="relative w-full flex items-center justify-start px-4 py-3">
                  <div
                    className={cn(
                      "flex items-center",
                      themeLogoNeedsDarkSurface &&
                        "rounded-lg bg-slate-950 px-3 py-1.5"
                    )}
                  >
                    <LogoImage
                      src={currentLogo!}
                      alt={branding.name}
                      width={235}
                      height={65}
                      className="object-contain w-full max-w-[235px] h-auto"
                      style={{ aspectRatio: "auto" }}
                    />
                  </div>
                </div>
              ) : !branding.isWhiteLabel ? (
                // Default brand with no uploaded logo: the landing lockup.
                <Image
                  src={defaultBrandAssets.logo}
                  alt={branding.name}
                  width={834}
                  height={240}
                  priority
                  className="h-8 w-auto"
                />
              ) : (
                // White-label company without a logo: its own name and initial.
                <>
                  {currentLogo ? (
                    <div className="relative h-8 w-8 rounded-lg overflow-hidden shrink-0">
                      <LogoImage
                        src={currentLogo}
                        alt={branding.name}
                        fill
                        className="object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm shrink-0">
                      O
                    </div>
                  )}
                  <div className="flex flex-col">
                    <span className="font-bold text-sm leading-tight">
                      {branding.name}
                    </span>
                    <span className="text-[10px] dark:text-gray-200">
                      {branding.slogan}
                    </span>
                  </div>
                </>
              )}
            </Link>
          ) : (
            <Link
              href="/dashboard"
              className="flex items-center justify-center w-full"
            >
              {currentLogo ? (
                <div
                  className={cn(
                    "relative h-8 w-8 rounded-lg overflow-hidden",
                    themeLogoNeedsDarkSurface && "bg-slate-950"
                  )}
                >
                  <Image
                    src={currentLogo}
                    alt={branding.name}
                    fill
                    className="object-cover"
                  />
                </div>
              ) : !branding.isWhiteLabel ? (
                // Collapsed default brand: the mark, not a letter.
                <Image
                  src={defaultBrandAssets.mark}
                  alt={branding.name}
                  width={512}
                  height={512}
                  priority
                  className="h-8 w-8 object-contain"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
                  O
                </div>
              )}
            </Link>
          )}
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 overflow-y-auto p-2">
          <ul className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all hover:bg-accent hover:text-accent-foreground",
                      isActive
                        ? "bg-accent text-accent-foreground font-medium"
                        : "dark:text-gray-200",
                      isCollapsed && "justify-center"
                    )}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    {!isCollapsed && <span>{item.label}</span>}
                    {!isCollapsed && item.badge === "cart" && itemCount > 0 && (
                      <Badge variant="default" className="ml-auto">
                        {itemCount}
                      </Badge>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          <Separator className="my-4" />

          {/* Sign Out Button */}
          <Button
            variant="ghost"
            className={cn(
              "w-full justify-start dark:text-gray-200 hover:text-destructive hover:bg-destructive/10",
              isCollapsed && "justify-center px-2"
            )}
            onClick={handleSignOut}
          >
            <LogOut className="h-5 w-5 shrink-0" />
            {!isCollapsed && <span className="ml-3">Sign Out</span>}
          </Button>
          {/* Theme Toggle */}
          <div className={cn("mb-2", isCollapsed ? "flex justify-center" : "")}>
            <ThemeToggle />
          </div>
        </nav>

        {/* User Profile Section */}
        <div className="border-t p-4">
          {!isCollapsed ? (
            <div className="flex items-center gap-3">
              <Avatar className="h-9 w-9" key={userImage || "no-image"}>
                <AvatarImage
                  src={getProxiedImageUrl(userImage)}
                  alt={displayName}
                />
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                  {getInitials(user?.name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-sm font-medium truncate">
                  {displayName}
                </span>
                {user?.role && (
                  <span className="text-xs dark:text-gray-200 truncate">
                    {user.role.replace("_", " ")}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="flex justify-center">
              <Avatar
                className="h-9 w-9 mx-auto"
                key={userImage || "no-image-collapsed"}
              >
                <AvatarImage
                  src={getProxiedImageUrl(userImage)}
                  alt={displayName}
                />
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                  {getInitials(user?.name)}
                </AvatarFallback>
              </Avatar>
            </div>
          )}
        </div>

        {/* Collapse Toggle */}
        <div className="border-t p-2 hidden lg:block">
          <Button
            variant="outline"
            size="sm"
            className="w-full hover:bg-accent"
            onClick={() => {
              sidebarCollapsed = !isCollapsed;
              setIsCollapsed(sidebarCollapsed);
            }}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4 mr-2" />
                <span className="text-xs font-medium">Collapse</span>
              </>
            )}
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto">
        <div className={cn("container p-6 pt-20 lg:pt-6", containerClassName)}>
          {children}
        </div>
      </main>
    </div>
  );
}
