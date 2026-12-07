import Link from "next/link";

import {
  LEGAL_BODY,
  LEGAL_HEADING,
  LEGAL_LIST,
  LEGAL_SECTION,
  LegalPage,
} from "@/components/stitch/legal-page";

export const metadata = {
  title: "Terms of Service · OnTarget ERP",
  description:
    "The terms that govern use of OnTarget ERP: accounts, billing and renewal, acceptable use, ownership of your data, the permanent audit ledger, availability and liability.",
};

const UPDATED = "December 7, 2026";

const SECTIONS = [
  { id: "agreement", heading: "This agreement" },
  { id: "the-service", heading: "The service" },
  { id: "accounts", heading: "Accounts and authority" },
  { id: "acceptable-use", heading: "Acceptable use" },
  { id: "fees", heading: "Plans, billing and renewal" },
  { id: "trials", heading: "Free trials" },
  { id: "your-data", heading: "Your data" },
  { id: "ledger", heading: "The ledger is permanent" },
  { id: "our-ip", heading: "Our intellectual property" },
  { id: "third-parties", heading: "Third-party services" },
  { id: "availability", heading: "Availability and support" },
  { id: "suspension", heading: "Suspension and termination" },
  { id: "disclaimers", heading: "Disclaimers" },
  { id: "liability", heading: "Limitation of liability" },
  { id: "law", heading: "Governing law" },
  { id: "changes", heading: "Changes to these terms" },
  { id: "contact", heading: "Contact" },
];

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="TERMS"
      title="The terms you agree to when you use OnTarget ERP."
      intro="These terms form the agreement between you and Blooming Brands Inc for the use of OnTarget ERP. They cover what the service is, what you may do with it, how billing works, who owns the data, and what happens if something goes wrong."
      updated={UPDATED}
      contents={SECTIONS}
    >
      <section id="agreement" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>This agreement</h2>
        <p className={LEGAL_BODY}>
          By creating an account, signing in, or using OnTarget ERP, you agree to
          these terms. If you are accepting on behalf of a company, you confirm you
          have authority to bind that company, and &ldquo;you&rdquo; means the
          company. If you do not agree, do not use the service.
        </p>
        <p className={LEGAL_BODY}>
          If a signed order form or master agreement with us says something
          different, that document controls for the customer it names.
        </p>
      </section>

      <section id="the-service" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>The service</h2>
        <p className={LEGAL_BODY}>
          OnTarget ERP is a multi-company business platform: inventory, workforce,
          CRM, projects, subscriptions, invoicing and white-label storefronts, with
          an optional audit ledger that anchors significant events to Hedera
          Consensus Service. We improve the service continuously, which means
          features may be added, changed or retired. We will not remove a feature
          you materially depend on without reasonable notice.
        </p>
      </section>

      <section id="accounts" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Accounts and authority</h2>
        <ul className={LEGAL_LIST}>
          <li>Give accurate account information and keep it current.</li>
          <li>Keep credentials confidential. You are responsible for activity under your users&apos; accounts.</li>
          <li>One person per seat; do not share logins to avoid paying for seats.</li>
          <li>Your administrators control roles, permissions and company access. We act on their instructions.</li>
          <li>Tell us promptly if you believe an account has been compromised.</li>
        </ul>
      </section>

      <section id="acceptable-use" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Acceptable use</h2>
        <p className={LEGAL_BODY}>You may not use the service to:</p>
        <ul className={LEGAL_LIST}>
          <li>Break the law, infringe someone&apos;s rights, or store data you have no right to hold.</li>
          <li>Attempt to access another company&apos;s workspace, probe our infrastructure, or bypass authentication and rate limits.</li>
          <li>Send unsolicited bulk email or run storefronts selling prohibited goods.</li>
          <li>Reverse engineer, scrape or resell the service except as a written agreement allows.</li>
          <li>Mine cryptocurrency, run unrelated compute workloads, or otherwise consume resources beyond normal use.</li>
          <li>Upload malware, or content that would make us liable to a third party.</li>
        </ul>
        <p className={LEGAL_BODY}>
          We may suspend an account that puts the platform or other customers at
          risk, and will tell you why and for how long as soon as we can.
        </p>
      </section>

      <section id="fees" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Plans, billing and renewal</h2>
        <ul className={LEGAL_LIST}>
          <li>Plans are billed in advance, monthly or annually, through Stripe.</li>
          <li>Subscriptions renew automatically until cancelled. Cancel from the billing page; access continues to the end of the paid period.</li>
          <li>Fees are exclusive of taxes, which are added where we are required to collect them.</li>
          <li>We may change prices with at least 30 days&apos; notice before your next renewal.</li>
          <li>Fees already paid are non-refundable except where the law requires a refund, or where we terminate for our own convenience.</li>
          <li>Failed payments may result in suspension after notice. We will not delete data over a failed payment without telling you first.</li>
        </ul>
      </section>

      <section id="trials" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Free trials</h2>
        <p className={LEGAL_BODY}>
          A trial gives you the service for the stated period at no charge. Unless
          you add payment details and choose a plan, a trial simply ends — we do not
          convert it silently into a paid subscription. We may limit trial length,
          seats or features, and may end a trial early for abuse.
        </p>
      </section>

      <section id="your-data" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Your data</h2>
        <p className={LEGAL_BODY}>
          You own the records you put into OnTarget ERP — customers, staff,
          inventory, invoices, storefront content. You grant us the licence needed
          to store, process, back up and transmit that data so we can run the
          service for you. We do not use your records for our own marketing, and we
          do not sell them.
        </p>
        <p className={LEGAL_BODY}>
          You can export your data at any time while the account is active. After
          cancellation we keep it available for 30 days, as described in the{" "}
          <Link href="/privacy" className="text-ot-accent underline-offset-4 hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <section id="ledger" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>The ledger is permanent</h2>
        <p className={LEGAL_BODY}>
          When a company enables the audit ledger, we submit a salted cryptographic
          digest of selected events to a public Hedera Consensus Service topic. That
          anchor is permanent and cannot be removed by us or by you, including after
          cancellation or an erasure request — it is the point of the feature. The
          digest does not contain the underlying record, but it does prove that the
          record existed at a point in time.
        </p>
        <p className={LEGAL_BODY}>
          Enabling the ledger is your decision as a company administrator. Ledger
          anchoring costs are part of the plan you select.
        </p>
      </section>

      <section id="our-ip" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Our intellectual property</h2>
        <p className={LEGAL_BODY}>
          The software, its source, design, documentation and marks belong to
          Blooming Brands Inc. You get a non-exclusive, non-transferable right to
          use the service while your subscription is active. Feedback you send us
          may be used to improve the product without obligation to you.
        </p>
      </section>

      <section id="third-parties" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Third-party services</h2>
        <p className={LEGAL_BODY}>
          The service relies on Stripe for payments, Prisma Postgres for the
          database, Netlify for hosting and Hedera for the public ledger. Those
          providers process data under their own terms, and we pass on only what
          each one needs. If you enable an integration that connects your own
          account with a third party — a payment provider, a domain, an accounting
          system — that provider&apos;s terms apply between you and them, and you
          are responsible for reviewing them before you connect it.
        </p>
      </section>

      <section id="availability" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Availability and support</h2>
        <p className={LEGAL_BODY}>
          We work to keep the service available and to fix faults quickly, but we
          do not promise an uptime percentage unless a signed order form states one.
          Planned maintenance is announced where it is likely to interrupt normal
          use. Support is provided by email to the address on your plan, during
          business hours in the Eastern time zone, with security issues handled
          first.
        </p>
      </section>

      <section id="suspension" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Suspension and termination</h2>
        <p className={LEGAL_BODY}>
          You may cancel at any time from the billing page. We may suspend or
          terminate an account for material breach of these terms, for non-payment
          after notice, or where continuing to serve the account would be unlawful.
          Where it is reasonable and lawful to do so, we give notice and a window to
          export data first.
        </p>
      </section>

      <section id="disclaimers" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Disclaimers</h2>
        <p className={LEGAL_BODY}>
          The service is provided &ldquo;as is&rdquo; and &ldquo;as
          available&rdquo;. To the extent the law allows, we disclaim implied
          warranties of merchantability, fitness for a particular purpose and
          non-infringement. We do not warrant that the service will be error-free or
          uninterrupted, and you are responsible for the decisions you make using
          reports it produces. OnTarget ERP is not accounting, tax or legal advice.
        </p>
      </section>

      <section id="liability" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Limitation of liability</h2>
        <p className={LEGAL_BODY}>
          To the extent the law allows, neither party is liable for indirect,
          incidental, special or consequential damages, or for lost profits or lost
          data, arising out of this agreement. Our total liability for any claim is
          limited to the fees you paid for the service in the twelve months before
          the event giving rise to the claim. Nothing here limits liability for
          fraud, wilful misconduct, or anything else that cannot lawfully be
          limited.
        </p>
      </section>

      <section id="law" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Governing law</h2>
        <p className={LEGAL_BODY}>
          These terms are governed by the laws of the Commonwealth of
          Massachusetts, without regard to its conflict-of-law rules. Disputes are
          heard in the state or federal courts sitting in Middlesex County,
          Massachusetts, and both parties consent to that jurisdiction. If a
          provision is unenforceable, the rest stays in force.
        </p>
      </section>

      <section id="changes" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Changes to these terms</h2>
        <p className={LEGAL_BODY}>
          We may update these terms as the service changes. Material changes are
          sent to account administrators by email at least 30 days before they take
          effect. Continuing to use the service after that date means you accept the
          new terms; if you do not, cancel before they take effect.
        </p>
      </section>

      <section id="contact" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Contact</h2>
        <p className={LEGAL_BODY}>
          Blooming Brands Inc · Mailing address: 303 Pawtucket Blvd Unit 23,
          Lowell, Massachusetts 01854 ·{" "}
          <a href="mailto:hello@blooming-brands.com" className="text-ot-accent underline-offset-4 hover:underline">
            hello@blooming-brands.com
          </a>{" "}
          ·{" "}
          <a href="tel:+18888988008" className="text-ot-accent underline-offset-4 hover:underline">
            1 888 898 8008
          </a>
        </p>
        <p className={LEGAL_BODY}>
          See also the{" "}
          <Link href="/privacy" className="text-ot-accent underline-offset-4 hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </section>
    </LegalPage>
  );
}
