import type { Metadata } from "next";
import { PageHeader, container } from "../ui";
import { LEGAL } from "../legal";

export const metadata: Metadata = { title: "Contact", description: "Get in touch with Prediction Whales support." };

export default function ContactPage() {
  return (
    <div className={`${container} max-w-3xl py-6`}>
      <PageHeader title="Contact" sub="Questions, billing help, or data deletion requests." />
      <p className="text-sm leading-relaxed text-dim">
        Email{" "}
        <a href={`mailto:${LEGAL.CONTACT_EMAIL}`} className="underline hover:text-fg">{LEGAL.CONTACT_EMAIL}</a>
        . We usually reply within a few business days.
      </p>
    </div>
  );
}
