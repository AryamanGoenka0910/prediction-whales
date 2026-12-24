import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, container } from "../ui";
import { LEGAL } from "../legal";

export const metadata: Metadata = { title: "Terms of Service", description: "The terms for using Prediction Whales." };

const { BUSINESS_NAME: B, CONTACT_EMAIL: E, JURISDICTION: J } = LEGAL;

const SECTIONS: [string, React.ReactNode][] = [
  ["The service", `Prediction Whales is operated by ${B}. It shows signals derived from public Polymarket trader data, with optional Telegram alerts. By using the site you agree to these terms.`],
  ["Individuals only", "Accounts are for individuals aged 18 or over, for their own personal use. Investment funds, trading firms, companies and other organizations, and anyone who sells or supplies data, may not use the service, directly or through someone else's account."],
  ["Not affiliated with Polymarket", "Prediction Whales is independent. It is not affiliated with, endorsed by or sponsored by Polymarket. Polymarket's name is used only to say where the public data comes from."],
  ["Not financial advice", <>Everything on the site is information only. Read the <Link href="/disclaimer" className="underline hover:text-fg">disclaimer</Link>. You are responsible for your own trading decisions.</>],
  ["Accounts", "You sign in with an email and password, or with Google or Telegram. Keep your password and those accounts secure. You are responsible for activity under your account, and an email address you give must be real."],
  ["Subscriptions and renewal", "Paid plans are monthly or yearly and renew automatically each billing period until cancelled. Payments are sold through Link, a Stripe company, as merchant of record: it charges you, adds any sales tax, VAT or GST due, and sends your receipts. Prices before tax are shown on the pricing page, and the full amount at checkout."],
  ["Cancellation", "You can cancel at any time from the billing portal. You keep access until the end of the period you already paid for, and you will not be charged again."],
  ["Refunds", "We do not refund partial billing periods, unless the law where you live requires it. Link may also approve a refund request made to it. [Placeholder: confirm this policy before launch.]"],
  ["Acceptable use", "Do not share or sell your account, scrape, export or copy our data in bulk, or attack or overload the service. You may not resell or redistribute our data or signals as a product or feed. Personal use is fine."],
  ["Data accuracy, no warranty", "Data comes from third parties and may be late, incomplete or wrong. The service is provided as is, without warranties of any kind, and we do not promise it will be uninterrupted or error free."],
  ["Limitation of liability", `To the extent the law allows, ${B} is not liable for trading losses or indirect or consequential damages arising from use of the service. Our total liability is limited to the amount you paid us in the 12 months before the claim.`],
  ["Termination", "You can stop using the service at any time. We may suspend or end access if you break these terms or abuse the service. Cancelling does not by itself refund the current period."],
  ["Changes", "We may update these terms. Changes are posted here with a new date, and we ask you to agree again before you keep using your account."],
  ["Governing law", `These terms are governed by the laws of ${J}, and disputes go to the courts there, except where local consumer law says otherwise.`],
  ["Contact", `Questions: ${E}.`],
];

export default function TermsPage() {
  return (
    <div className={`${container} max-w-3xl py-6`}>
      <PageHeader title="Terms of Service" sub={`Last updated: ${LEGAL.LAST_UPDATED}`} />
      <dl className="space-y-5">
        {SECTIONS.map(([title, body]) => (
          <div key={title}>
            <dt className="font-semibold">{title}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-dim">{body}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
