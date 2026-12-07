/**
 * Search-intent questions a buyer actually types, answered only with what the
 * code does. Every number here is enforced elsewhere: the seat/entity ladder in
 * lib/plan-limits.ts, the 30-day trial in app/api/auth/register/route.ts, the
 * monthly prices in lib/plan-prices.ts, and anchoring in lib/hedera/service.ts.
 *
 * The FAQPage JSON-LD is generated from these same pairs, so a rich result can
 * never say something the page does not.
 */

const FAQS = [
  {
    question: "What is a multi-company ERP?",
    answer:
      "An ERP that keeps separate books for each legal entity while one login manages all of them. In OnTarget ERP each company has its own staff, customers, ledger, invoices and storefront, and the plan sets how many companies you can run.",
  },
  {
    question: "Does OnTarget ERP handle payroll?",
    answer:
      "It records staff with pay rates, clock-in and time entries, and payroll runs grouped by jurisdiction. Each run posts to the company ledger, so payroll cost sits next to the invoices and expenses you report from. It does not file payroll taxes.",
  },
  {
    question: "Can a third party verify a record without seeing it?",
    answer:
      "Yes, when a company turns anchoring on. A SHA-256 digest of the record and a Hedera consensus timestamp are published; the invoice, payroll run or document itself stays in your database. Re-hashing the record later and comparing the digest shows whether it changed.",
  },
  {
    question: "What does the audit trail prove?",
    answer:
      "That a specific record existed at a specific time and has not been altered since. It is not a credit score, an audit opinion or a regulatory filing, and we do not publish one.",
  },
  {
    question: "How many companies and users do the plans allow?",
    answer:
      "Essential covers one company and 10 users, Growth three companies and 50 users, and Enterprise ten companies and 100 users.",
  },
  {
    question: "How much does OnTarget ERP cost?",
    answer:
      "Essential is $999 a month, Growth $3,499 and Enterprise $12,500. Paid annually you are charged for ten months instead of twelve.",
  },
  {
    question: "Is there a free trial?",
    answer:
      "Thirty days, with no credit card at signup. The trial tenant is empty on purpose so you set up your own company, staff and first invoice rather than exploring sample data.",
  },
];

export function Faq() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="scroll-mt-24 border-b border-ot-line bg-ot-surface py-16 md:py-24"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6">
        <div className="flex max-w-2xl flex-col gap-2">
          <p className="font-ot-display text-ot-label-sm text-ot-accent">
            QUESTIONS BUYERS ASK
          </p>
          <h2
            id="faq-heading"
            className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
          >
            Straight answers about the product and the ledger
          </h2>
        </div>

        <dl className="divide-y divide-ot-line border-y border-ot-line">
          {FAQS.map((item) => (
            <div key={item.question} className="py-5">
              <dt className="font-ot-display text-ot-title text-ot-fg">
                {item.question}
              </dt>
              <dd className="mt-2 max-w-prose font-ot-body text-ot-body text-ot-fg-muted">
                {item.answer}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </section>
  );
}
