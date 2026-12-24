import type { Metadata } from "next";
import { PageHeader, container } from "../ui";

export const metadata: Metadata = { title: "Methodology", description: "How Prediction Whale scores traders and builds signals." };

const WEIGHTS = [
  { pct: 40, name: "Recent win rate", body: "Share of the trader's last 50 finished bets that made money, counting losing bets that settled at $0 and leaving out break-even ones. Each older trade counts 5% less than the one after it." },
  { pct: 35, name: "Win size vs loss size", body: "Average winning trade divided by average win plus average loss. Rewards traders whose wins outweigh their losses." },
  { pct: 25, name: "Category focus", body: "Share of those closed trades that were in the same category as the signal. A crypto specialist counts for more on crypto." },
];

const STEPS = [
  { n: "1", title: "Start from the leaderboard", body: "For each of seven categories we take the 100 most profitable Polymarket traders of the past month: mentions, elections, crypto, sports, economics, politics and finance. Polymarket's own leaderboard credits some wallets with profits they never made, so we check each trader against their profit history and leave out the false ones." },
  { n: "2", title: "Score every trader", body: "Each trader gets a quality score from 0 to 1 built from three parts, shown below. Traders under 0.50 are dropped, and so are those with fewer than 10 wins and losses to judge." },
  { n: "3", title: "Find agreement", body: "We read the open positions of the traders who remain. When three or more hold the same side of the same market, that is a signal." },
  { n: "4", title: "Rank by conviction", body: "A signal's conviction is the sum of its traders' quality scores, so more traders and better traders both push it up." },
];

export default function MethodologyPage() {
  return (
    <div className={`${container} max-w-4xl py-6`}>
      <PageHeader
        title="Methodology"
        sub="How a signal is made, what the numbers mean, and where the approach falls short."
      />

      <ol className="grid gap-3 sm:grid-cols-2">
        {STEPS.map((s) => (
          <li key={s.n} className="rounded-lg border border-line bg-panel p-4">
            <div className="flex items-center gap-2.5">
              <span className="flex size-6 items-center justify-center rounded-full bg-accent/15 font-mono text-xs font-semibold text-accent">{s.n}</span>
              <h2 className="font-semibold">{s.title}</h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-dim">{s.body}</p>
          </li>
        ))}
      </ol>

      <section className="mt-8">
        <h2 className="text-lg font-semibold tracking-tight">The trader quality score</h2>
        <div className="mt-3 rounded-lg border border-line bg-panel p-4">
          <div aria-hidden className="flex h-2 overflow-hidden rounded-full">
            <div className="bg-accent" style={{ width: "40%" }} />
            <div className="bg-yes" style={{ width: "35%" }} />
            <div className="bg-dim" style={{ width: "25%" }} />
          </div>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            {WEIGHTS.map((w) => (
              <div key={w.name}>
                <dt className="font-semibold">
                  <span className="font-mono tabular-nums">{w.pct}%</span> {w.name}
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-dim">{w.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold tracking-tight">What counts as a position</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-dim">
          <li>Only open positions in markets that have not settled, up to two days past their listed end date.</li>
          <li>Only sides priced between 5¢ and 90¢, so lottery tickets and nearly settled markets do not show up.</li>
          <li>Only signals where the traders&rsquo; combined position is worth at least $1,000.</li>
          <li>&ldquo;Whale $&rdquo; is shares held multiplied by the current price, not what the trader paid.</li>
          <li>&ldquo;Whale entry&rdquo; is the average entry price across the traders, weighted by position size.</li>
          <li>We look for new trades about every 5 minutes and update the signals they change. Scores, prices and every position are reloaded about every 30 minutes.</li>
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold tracking-tight">Limits</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-dim">
          <li>A position can be a hedge against something we cannot see, not a directional bet.</li>
          <li>Three small positions count the same as three large ones. Check Whale $ before reading much into a signal.</li>
          <li>Rank and PnL are monthly, so a trader on a lucky streak can qualify.</li>
          <li>Agreement between good traders is evidence, not a forecast. Nothing here is financial advice.</li>
        </ul>
      </section>
    </div>
  );
}
