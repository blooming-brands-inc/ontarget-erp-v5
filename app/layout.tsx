import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "@/styles/theme-animations.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ConditionalNavbar } from "@/components/conditional-navbar";
import { Toaster } from "@/components/ui/sonner";
import { SWRProvider } from "@/lib/swr-provider";
import { VisitorTracker } from "@/components/visitor-tracker";
import {
  GoogleTagManager,
  GoogleTagManagerNoScript,
} from "@/components/google-tag-manager";

const montserrat = localFont({
  src: [
    {
      path: "../public/fonts/montserrat-100.ttf",
      weight: "100",
      style: "normal",
    },
    {
      path: "../public/fonts/montserrat-200.ttf",
      weight: "200",
      style: "normal",
    },
    {
      path: "../public/fonts/montserrat-300.ttf",
      weight: "300",
      style: "normal",
    },
    {
      path: "../public/fonts/montserrat-400.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/fonts/montserrat-500.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../public/fonts/montserrat-600.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../public/fonts/montserrat-700.ttf",
      weight: "700",
      style: "normal",
    },
    {
      path: "../public/fonts/montserrat-800.ttf",
      weight: "800",
      style: "normal",
    },
    {
      path: "../public/fonts/montserrat-900.ttf",
      weight: "900",
      style: "normal",
    },
  ],
  variable: "--font-montserrat",
  display: "swap",
});

/**
 * Brand split, as the founder set it: the product is OnTarget ERP, but every
 * share card, feed and search result is published under the parent company,
 * Blooming Brands Inc (blooming-brands.com), whose accounts carry the social
 * presence. The social URLs here are the ones linked from
 * blooming-brands.com's own footer - nothing invented.
 */
export const COMPANY_NAME = "Blooming Brands Inc";
export const COMPANY_URL = "https://blooming-brands.com";
export const COMPANY_SOCIAL = [
  "https://www.facebook.com/BloomingBrandsAgency",
  "https://www.linkedin.com/in/blooming-brands/",
  "https://www.youtube.com/@BostonBloomingBrands",
] as const;

export const metadata: Metadata = {
  title: "Multi-Company ERP: Payroll, Books, Storefront | OnTarget",
  description:
    "OnTarget ERP runs payroll, projects, invoices and your storefront in one database, with optional Hedera anchoring so any record can be verified without being exposed.",
  keywords: [
    "multi-company ERP",
    "ERP with payroll",
    "invoicing and ledger software",
    "project and time tracking",
    "Hedera audit trail",
    "verifiable business records",
    "ERP for small business",
    "Blooming Brands",
  ],
  authors: [{ name: COMPANY_NAME, url: COMPANY_URL }],
  creator: COMPANY_NAME,
  publisher: COMPANY_NAME,
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ),
  openGraph: {
    title: "Multi-Company ERP: Payroll, Books, Storefront | OnTarget",
    description:
      "OnTarget ERP runs payroll, projects, invoices and your storefront in one database, with optional Hedera anchoring so any record can be verified without being exposed.",
    url: "/",
    siteName: COMPANY_NAME,
    images: [
      {
        url: "/brand/ontarget-mark.png",
        width: 256,
        height: 256,
        alt: "OnTarget ERP",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  // Open Graph tags alone do not produce a card on X/Twitter; without this block
  // those shares fall back to a bare link. `summary` (not `summary_large_image`)
  // matches the square 256x256 mark, which would be cropped in a wide card.
  twitter: {
    card: "summary",
    title: "Multi-Company ERP: Payroll, Books, Storefront | OnTarget",
    description:
      "OnTarget ERP runs payroll, projects, invoices and your storefront in one database, with optional Hedera anchoring so any record can be verified without being exposed.",
    images: ["/brand/ontarget-mark.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: "/brand/ontarget-mark.png",
    apple: "/brand/ontarget-mark.png",
  },
  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": `${
        process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
      }/rss.xml`,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "OnTarget ERP v5",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    // Was price "0", which told Google the product was free while the card on
    // the same page charges $999 (lib/plan-prices.ts). Quote the real entry price.
    offers: {
      "@type": "Offer",
      price: "999",
      priceCurrency: "USD",
      url: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/register`,
    },
    description:
      "Multi-company ERP: payroll, projects, books, storefront and optional Hedera anchoring of record hashes.",
    url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    isAccessibleForFree: false,
    publisher: {
      "@type": "Organization",
      name: COMPANY_NAME,
      legalName: "Blooming Brands Inc",
      url: COMPANY_URL,
      sameAs: [...COMPANY_SOCIAL],
    },
    featureList: [
      "Enterprise Resource Planning",
      "Business Management",
      "Inventory Management",
      "Financial Management",
      "Customer Relationship Management",
      "Project Management",
      "Blockchain Integration",
    ],
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link rel="dns-prefetch" href="https://fonts.googleapis.com" />
        <meta name="theme-color" content="#0066CC" />
        {/* Applies the saved marketing theme before first paint. Kept on
            <html> (which already suppresses hydration warnings) and separate
            from the `dark` class next-themes owns. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem("ontarget-marketing-theme")==="dark"){document.documentElement.setAttribute("data-ot-theme","dark")}}catch(e){}})();`,
          }}
        />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=5"
        />
        <GoogleTagManager />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className={`bg-background ${montserrat.variable} antialiased`}>
        <GoogleTagManagerNoScript />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <SWRProvider>
            <VisitorTracker />
            <ConditionalNavbar />
            {children}
            <Toaster />
          </SWRProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
