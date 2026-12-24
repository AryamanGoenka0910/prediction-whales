import type { Metadata } from "next";
import { PageHeader, container } from "../ui";
import { LEGAL } from "../legal";

export const metadata: Metadata = { title: "Privacy Policy", description: "What data Prediction Whales collects and why." };

const { BUSINESS_NAME: B, CONTACT_EMAIL: E } = LEGAL;

const SECTIONS: [string, string][] = [
  ["Who we are", `${B} runs Prediction Whales and is responsible for the data described here. Contact: ${E}.`],
  ["What we collect", "Your email address, for sign-in and the waitlist. If you set a password, only a hash of it is stored. If you sign in with Google or Telegram, the name, picture and account ID they share, plus your email from Google. When you agreed to our terms, and which version. A Stripe customer ID if you subscribe; card details go straight to Stripe and never reach us. The traders and markets you follow. Your Telegram chat ID if you link alerts. Basic server logs such as IP address, browser and requested pages. A session cookie to keep you signed in; we use no advertising cookies."],
  ["How we use it", "To sign you in, take payment, send the alerts and emails you asked for, keep the service secure, and fix problems. We do not sell your data."],
  ["Who processes it", "Supabase (accounts and database), Stripe and its company Link (payments, tax and receipts), Google (if you sign in with it), Cloudflare (checks that sign-ins come from people, not bots), Telegram (sign-in and alerts), and our hosting provider."],
  ["Retention", "We keep account data while your account is active and for a reasonable period after, as needed for billing records and legal duties. Server logs are kept for a short period. Waitlist emails are kept until you ask us to remove them."],
  ["Deletion requests", `Delete your account and data from your account page at any time, or email ${E}. Deleting cancels any subscription immediately. We keep only what the law requires, such as payment records.`],
  ["Your rights", "Depending on where you live (for example under GDPR or CCPA) you may have the right to access, correct, delete or export your data, to object to or restrict processing, and to opt out of the sale or sharing of personal data (we do neither). Email us to use these rights, and you may also complain to your local data protection authority."],
  ["Children", "The service is not for anyone under 18, and we do not knowingly collect data from children."],
  ["Changes", "We will post updates here with a new date."],
];

export default function PrivacyPage() {
  return (
    <div className={`${container} max-w-3xl py-6`}>
      <PageHeader title="Privacy Policy" sub={`Last updated: ${LEGAL.LAST_UPDATED}`} />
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
