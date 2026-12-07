/**
 * Short answers to the questions a buyer actually asks. Every number comes from
 * code: plan limits (lib/plan-limits.ts), prices (lib/plan-prices.ts), the
 * 30-day trial (app/api/auth/register/route.ts) and anchoring (lib/hedera).
 *
 * Written to be understood without reading anything else on the page, and the
 * FAQPage JSON-LD is generated from this same array so a rich result can never
 * promise more than the page does.
 */

const FAQS = [
  {
    question: "What is a multi-company ERP?",
    answer:
      "One system for a business that owns more than one company. Each company keeps its own staff, customers, books and shop, and you reach all of them with one login.",
  },
  {
    question: "Does it do payroll?",
    answer:
      "You add staff and their pay details, they clock in and out, and pay runs are grouped by the state or country they work in. The cost lands in your books by itself. It does not file payroll taxes for you.",
  },
  {
    question: "Can someone check a record without seeing it?",
    answer:
      "Yes, if you turn the ledger on. The invoice or pay run stays with you. Only a fingerprint of it, plus the time, goes to a public ledger. Change the record and the fingerprint stops matching.",
  },
  {
    question: "What does the ledger actually prove?",
    answer:
      "That the record existed at that time and has not been edited since. It does not prove the numbers are right, and it is not a credit score or an audit.",
  },
  {
    question: "How many companies and people can I have?",
    answer:
      "Essential is one company and 10 people. Growth is three companies and 50 people. Enterprise is ten companies and 100 people.",
  },
  {
    question: "What does it cost?",
    answer:
      "Essential is $999 a month, Growth $3,499 and Enterprise $12,500. Pay a year up front and you are charged for ten months, not twelve.",
  },
  {
    question: "What happens in the free trial?",
    answer:
      "You get 30 days and you do not enter a card. The account starts empty on purpose, so you set up your real company and send a real invoice. If you do nothing, it simply ends.",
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
            QUESTIONS
          </p>
          <h2
            id="faq-heading"
            className="text-balance font-ot-display text-ot-headline-sm text-ot-fg md:text-ot-headline"
          >
            The answers, without the sales voice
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
