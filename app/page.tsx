import { SiteHeader } from "@/components/stitch/site-header";
import { Hero } from "@/components/stitch/hero";
import { TrustChain } from "@/components/stitch/trust-chain";
import { Pillars } from "@/components/stitch/pillars";
import { Story } from "@/components/stitch/story";
import { VerificationLog } from "@/components/stitch/verification-log";
import { Faq } from "@/components/stitch/faq";
import { FinalCta } from "@/components/stitch/final-cta";
import { SiteFooter } from "@/components/stitch/site-footer";

export const dynamic = "force-dynamic";

/**
 * The plan comparison and prices are intentionally not rendered while the
 * ladder is being decided. The footer, header and hero do not link to a
 * pricing section either. `components/stitch/pricing.tsx` is kept so the
 * section can be restored once the numbers are settled.
 */
export default function Homepage() {
  return (
    <div className="ot-root min-h-screen">
      <SiteHeader />
      <main>
        <Hero />
        <TrustChain />
        <Pillars />
        <Story />
        <VerificationLog />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
