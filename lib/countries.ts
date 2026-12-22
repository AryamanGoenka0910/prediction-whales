import { headers } from "next/headers";

// Where Stripe Managed Payments files the sales tax, VAT or GST for us. Elsewhere we would have to, so we don't sell there.
// Copied 2026-12-21 from https://docs.stripe.com/payments/managed-payments/tax-compliance
const TAX_COVERED = new Set((
  "CM EG GH KE NG UG ZA ZM ZW " +
  "AM AU AZ BN GE HK ID IL IN JP KG KR KW KZ LA MO MY NP NZ PH QA SA SG TH TJ TR TW VN " +
  "AL BY CH GB GI IS LI MD NO RS UA " +
  "AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK " +
  "BB BM KY MX VG CA US"
).split(" "));

// shortcut: location comes from the host's IP header (Vercel or Cloudflare) and an unknown location is allowed;
// on another host, set one of these headers or nobody is blocked
export async function visitorCountry(): Promise<string | null> {
  const h = await headers();
  return h.get("x-vercel-ip-country") ?? h.get("cf-ipcountry");
}

export const canSellTo = (country: string | null) => !country || TAX_COVERED.has(country);
