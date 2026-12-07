import Image from "next/image";

const LOGO_WIDTH = 834;
const LOGO_HEIGHT = 240;

/**
 * The OnTarget lockup. Both theme variants are rendered and CSS hides the one
 * that does not match the surrounding `.ot-root` theme, so the correct logo
 * paints on the first frame without waiting for a client theme read.
 */
export function BrandLogo({ className = "h-9" }: { className?: string }) {
  return (
    <span className="inline-flex items-center">
      <Image
        src="/brand/ontarget-logo-light.png"
        alt="OnTarget ERP"
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        priority
        className={`ot-only-light w-auto ${className}`}
      />
      <Image
        src="/brand/ontarget-logo-dark.png"
        alt="OnTarget ERP"
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        priority
        className={`ot-only-dark w-auto ${className}`}
      />
    </span>
  );
}

export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <span className="inline-flex items-center">
      <Image
        src="/brand/ontarget-mark-light.png"
        alt="OnTarget ERP"
        width={512}
        height={512}
        className={`ot-only-light ${className}`}
      />
      <Image
        src="/brand/ontarget-mark-dark.png"
        alt="OnTarget ERP"
        width={512}
        height={512}
        className={`ot-only-dark ${className}`}
      />
    </span>
  );
}
