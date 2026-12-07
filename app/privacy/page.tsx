import Link from "next/link";

import {
  LEGAL_BODY,
  LEGAL_HEADING,
  LEGAL_LIST,
  LEGAL_SECTION,
  LegalPage,
} from "@/components/stitch/legal-page";

export const metadata = {
  title: "Privacy Policy · OnTarget ERP",
  description:
    "How Blooming Brands Inc collects, uses and protects data in OnTarget ERP: what we store, what reaches the Hedera ledger, who we share it with, and how to exercise your rights.",
};

const UPDATED = "December 7, 2026";

const SECTIONS = [
  { id: "who-we-are", heading: "Who we are" },
  { id: "what-we-collect", heading: "What we collect" },
  { id: "how-we-use-it", heading: "How we use it" },
  { id: "cookies", heading: "Cookies and local storage" },
  { id: "the-ledger", heading: "The public ledger" },
  { id: "sharing", heading: "Who we share data with" },
  { id: "where-it-lives", heading: "Where data lives" },
  { id: "retention", heading: "How long we keep it" },
  { id: "security", heading: "Security" },
  { id: "your-rights", heading: "Your rights" },
  { id: "your-customers", heading: "Data about your customers" },
  { id: "children", heading: "Children" },
  { id: "changes", heading: "Changes to this policy" },
  { id: "contact", heading: "Contact" },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="PRIVACY"
      title="What we hold, why we hold it, and what you can do about it."
      intro="OnTarget ERP runs the operational record for a business: staff, customers, stock, invoices and subscriptions. That means we hold data that matters. This page explains what we collect, where it goes, and how to get it back or have it removed."
      updated={UPDATED}
      contents={SECTIONS}
    >
      <section id="who-we-are" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Who we are</h2>
        <p className={LEGAL_BODY}>
          OnTarget ERP is operated by Blooming Brands Inc, a Massachusetts
          corporation also operating as Nodes Unlimited Inc. Blooming Brands Inc
          is the controller of the personal data described here for our own
          accounts and marketing, and a processor of the business records our
          customers keep in their workspaces.
        </p>
        <p className={LEGAL_BODY}>
          This policy covers ontargetbrands.com, the application at that domain,
          and any storefront hosted for a customer on our platform. It does not
          cover third-party sites we link to.
        </p>
      </section>

      <section id="what-we-collect" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>What we collect</h2>
        <ul className={LEGAL_LIST}>
          <li>
            <strong className="text-ot-fg">Account data.</strong> Name, work
            email address, a hashed password, assigned role and company, and
            sign-in timestamps.
          </li>
          <li>
            <strong className="text-ot-fg">Workspace data.</strong> The records
            your team enters: customers and contacts, employees and shifts,
            products and stock movements, quotes, projects, invoices,
            subscriptions and storefront orders. This is your data; we store and
            process it on your instructions.
          </li>
          <li>
            <strong className="text-ot-fg">Billing data.</strong> Plan, billing
            contact, invoices and a payment-method reference. Card details are
            entered directly into Stripe and never reach our servers — we receive
            a token and the last four digits.
          </li>
          <li>
            <strong className="text-ot-fg">Technical data.</strong> IP address,
            browser and device type, requested pages, and error logs, kept to
            operate and secure the service.
          </li>
          <li>
            <strong className="text-ot-fg">Communications.</strong> Messages you
            send to support or sales, including any detail you include in them.
          </li>
        </ul>
        <p className={LEGAL_BODY}>
          We do not collect payment card numbers, government identifiers, or
          health information, and we ask that you do not put those into free-text
          fields.
        </p>
      </section>

      <section id="how-we-use-it" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>How we use it</h2>
        <ul className={LEGAL_LIST}>
          <li>To provide the service: store your records, run reports, send the notifications you configure.</li>
          <li>To authenticate users and enforce the permissions your administrators set.</li>
          <li>To anchor significant events to the audit ledger when a company enables it.</li>
          <li>To bill you, collect what is owed, and meet tax and accounting obligations.</li>
          <li>To investigate abuse, errors and security incidents.</li>
          <li>To improve the product, using aggregated figures and feedback — not by reading individual customer records for marketing.</li>
        </ul>
        <p className={LEGAL_BODY}>
          We do not sell personal data, and we do not share it with advertising
          networks.
        </p>
      </section>

      <section id="cookies" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Cookies and local storage</h2>
        <p className={LEGAL_BODY}>
          The marketing site and the application use only what is needed to work:
          a session cookie that keeps you signed in, a cookie recording which
          company you are working in, and a token that protects forms against
          cross-site request forgery. These are first-party and are not used for
          profiling.
        </p>
        <p className={LEGAL_BODY}>
          We do not run advertising or behavioural analytics scripts on this site.
          Stripe may set its own cookies on checkout pages it hosts, under its own
          policy. Storefronts operated by a customer may include analytics that
          customer configured; that is their processing, disclosed under their
          policy.
        </p>
      </section>

      <section id="the-ledger" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>The public ledger</h2>
        <p className={LEGAL_BODY}>
          When a company enables the trust chain, significant events — an invoice
          issued, a stock adjustment, a permission change — are reduced to a
          salted cryptographic digest and submitted to a Hedera Consensus Service
          topic. The digest and a reference to the company and event type are
          public and permanent on that network.
        </p>
        <p className={LEGAL_BODY}>
          The underlying record is not written to the ledger: no names, addresses,
          email addresses or amounts leave our database. The digest is salted per
          company, so it cannot be used to guess record contents by brute force.
          Because the ledger is append-only, an anchored entry cannot be deleted —
          see <em>Your rights</em> for what that means for erasure requests.
        </p>
      </section>

      <section id="sharing" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Who we share data with</h2>
        <p className={LEGAL_BODY}>
          Only with providers that are needed to run the service, and only the
          data each one requires:
        </p>
        <ul className={LEGAL_LIST}>
          <li><strong className="text-ot-fg">Netlify</strong> — application hosting and delivery.</li>
          <li><strong className="text-ot-fg">Prisma Postgres</strong> — the managed PostgreSQL database holding workspace data.</li>
          <li><strong className="text-ot-fg">Stripe</strong> — payment processing and subscription billing.</li>
          <li><strong className="text-ot-fg">Hedera</strong> — the public consensus network that stores ledger digests.</li>
          <li><strong className="text-ot-fg">Email delivery</strong> — transactional messages such as invitations, password resets and invoice notices.</li>
        </ul>
        <p className={LEGAL_BODY}>
          We may also disclose data where the law requires it, in response to a
          valid legal request, or to protect the rights and safety of our
          customers and the service — and to a successor if the business is sold
          or merged, under the same terms. We publish the current list of
          subprocessors on request, so you can check it against your own
          obligations.
        </p>
      </section>

      <section id="where-it-lives" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Where data lives</h2>
        <p className={LEGAL_BODY}>
          Application data is hosted in the United States. If you use the service
          from the European Economic Area or the United Kingdom, your data is
          transferred to the United States for processing; we rely on standard
          contractual clauses with our providers where required. Tell us before
          signing up if you need processing to stay in a specific region.
        </p>
      </section>

      <section id="retention" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>How long we keep it</h2>
        <ul className={LEGAL_LIST}>
          <li>Workspace data stays while your account is active, and for 30 days after cancellation so it can be exported.</li>
          <li>After that window it is deleted from the live database, and from backups as those backups expire.</li>
          <li>Invoices and billing records are kept for as long as tax and accounting law requires.</li>
          <li>Security and access logs are kept for 90 days.</li>
          <li>Ledger digests are permanent, as described above.</li>
        </ul>
      </section>

      <section id="security" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Security</h2>
        <p className={LEGAL_BODY}>
          Traffic is served over TLS. Passwords are stored as salted hashes, never
          as plain text. Every query that touches workspace data is scoped to the
          company it belongs to, and access is checked against the role the
          account holds. Administrative actions are written to an audit log that
          records who did what and when. We keep dependency and platform patching
          current and review security advisories as they are published.
        </p>
        <p className={LEGAL_BODY}>
          No system is perfect. If we become aware of a breach affecting your
          data, we will notify affected account holders without undue delay and
          describe what happened and what we did about it. Report a suspected
          vulnerability to{" "}
          <a href="mailto:abuse@blooming-brands.com" className="text-ot-accent underline-offset-4 hover:underline">
            abuse@blooming-brands.com
          </a>
          .
        </p>
      </section>

      <section id="your-rights" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Your rights</h2>
        <p className={LEGAL_BODY}>
          Depending on where you live, you may have the right to see the personal
          data we hold about you, correct it, export it, delete it, restrict or
          object to certain processing, and withdraw consent where consent was the
          basis. Account holders can export workspace data from inside the
          application at any time; an account administrator can also delete
          users and close a workspace.
        </p>
        <p className={LEGAL_BODY}>
          To make a request, email{" "}
          <a href="mailto:hello@blooming-brands.com" className="text-ot-accent underline-offset-4 hover:underline">
            hello@blooming-brands.com
          </a>{" "}
          with the subject line <em>Privacy request</em>, from the address on the
          account. We respond within 30 days and may ask you to confirm control of
          the account first. If your data sits in a customer&apos;s workspace, we
          will forward the request to that customer and support them in answering
          it — they decide what happens to their records.
        </p>
        <p className={LEGAL_BODY}>
          One limit worth stating plainly: an erasure request cannot remove a
          digest already anchored to the public ledger. The digest on its own does
          not reveal the record, and deleting the record from our database makes it
          unrecoverable by anyone, but the anchor itself stays.
        </p>
      </section>

      <section id="your-customers" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Data about your customers</h2>
        <p className={LEGAL_BODY}>
          When you keep your own customers&apos; details in OnTarget ERP, you are
          the controller of that data and we process it on your instructions. That
          means you are responsible for having a lawful basis, for the notices you
          give them, and for answering their requests. We will help where we can,
          and we can provide a data processing addendum on request.
        </p>
      </section>

      <section id="children" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Children</h2>
        <p className={LEGAL_BODY}>
          OnTarget ERP is business software. It is not directed to children, and
          accounts are not available to anyone under 18. If you believe a child has
          created an account, contact us and we will remove it.
        </p>
      </section>

      <section id="changes" className={LEGAL_SECTION}>
        <h2 className={LEGAL_HEADING}>Changes to this policy</h2>
        <p className={LEGAL_BODY}>
          We update this page when what we do changes. Material changes are
          announced to account administrators by email at least 30 days before they
          take effect, and the date at the top of this page always reflects the
          current version.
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
          <Link href="/terms" className="text-ot-accent underline-offset-4 hover:underline">
            Terms of Service
          </Link>
          .
        </p>
      </section>
    </LegalPage>
  );
}
