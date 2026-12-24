import type { Metadata } from "next";
import { PageHeader, container } from "../ui";

export const metadata: Metadata = { title: "Disclaimer", description: "Prediction Whale is information, not financial advice." };

const POINTS = [
  ["Not financial advice", "Prediction Whale publishes information about what other traders hold. It is not a recommendation to buy or sell anything, and it does not take your circumstances into account."],
  ["You can lose your whole stake", "Prediction market positions settle at zero when they are wrong. Only trade money you can afford to lose."],
  ["Signals can be wrong", "Skilled traders lose often. A position may also be a hedge, a mistake, or already closed by the time you see it."],
  ["Data can be late or incomplete", "Positions come from Polymarket's public data. We check for new trades about every 5 minutes and reload everything about every 30, so a price shown can be half an hour old. Prices move in between, and the source can have gaps or errors."],
  ["Past results are not a forecast", "A trader's past profits and win rate say nothing certain about their next trade, or about the next signal."],
  ["Check that you are allowed to trade", "Prediction markets are restricted or unavailable in some places. Polymarket.com does not allow trading from the US, the UK, France, Germany, Australia and many other countries, and its rules ban using a VPN to get around that. Links to Polymarket are for reading about a market, not an invitation to trade. Whether you may trade is your responsibility."],
  ["No affiliation", "Prediction Whale is independent and is not affiliated with or endorsed by Polymarket."],
];

export default function DisclaimerPage() {
  return (
    <div className={`${container} max-w-3xl py-6`}>
      <PageHeader title="Disclaimer" sub="Read this before acting on anything shown on this site." />
      <dl className="space-y-5">
        {POINTS.map(([title, body]) => (
          <div key={title}>
            <dt className="font-semibold">{title}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-dim">{body}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
