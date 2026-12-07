/**
 * Google Tag Manager — container GTM-KBRWVC9V (GA4 tags live inside it).
 *
 * Installed with the standard container loader rather than a bare
 * `<script async src=".../gtm.js?id=...">`, because the loader also creates the
 * dataLayer and pushes the `gtm.js` event before the container downloads. A tag
 * that fires on page load otherwise runs against an undefined dataLayer, and
 * GTM drops the event.
 *
 * The gtag() shim from the original snippet is kept: tags inside the container
 * are configured to call it, and it costs nothing when unused.
 *
 * The container ID can be overridden per environment with NEXT_PUBLIC_GTM_ID.
 */
const DEFAULT_GTM_ID = "GTM-KBRWVC9V";

export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || DEFAULT_GTM_ID;

export function GoogleTagManager() {
  // Inline and synchronous on purpose: rendered in <head> so it runs before
  // hydration. A deferred script would let early events fire with no dataLayer.
  const snippet =
    `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});` +
    `var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';` +
    `j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);` +
    `})(window,document,'script','dataLayer','${GTM_ID}');` +
    `window.dataLayer=window.dataLayer||[];` +
    `function gtag(){window.dataLayer.push(arguments);}` +
    `gtag('js',new Date());`;

  return (
    <script id="gtm-container" dangerouslySetInnerHTML={{ __html: snippet }} />
  );
}

/**
 * GTM requires this next to <body>: without JavaScript the iframe is the only
 * way a page view is recorded.
 */
export function GoogleTagManagerNoScript() {
  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}
