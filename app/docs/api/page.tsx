import type { Metadata } from "next";
import Link from "next/link";
import { publicApiUrl } from "@/lib/plan";
import { PageHeader, container } from "../../ui";
import { Code } from "./code";

export const metadata: Metadata = {
  title: "API docs",
  description: "Live whale signals and the public track record as JSON, for bots and spreadsheets.",
};

type Row = [name: string, type: string, def: string, desc: string];

const MARKETS = "crypto, elections, politics, sports, economics, finance, mentions";

const SIGNAL: Row[] = [
  ["conditionId", "string", "", "Polymarket's id for the market"],
  ["title", "string", "", "The market's question"],
  ["outcome", "string", "", "The side the whales hold (\"Yes\", \"No\", a team or candidate)"],
  ["market", "string", "", `Our category: ${MARKETS}`],
  ["curPrice", "number", "", "Price of that side, 0 to 1 (0.42 = 42¢), as of the last refresh"],
  ["convictionScore", "number", "", "Signal strength: how many high-scoring whales hold it and how much. 2+ is notable, 4+ rare"],
  ["traders", "Trader[]", "", "The whales in the signal"],
  ["firstFlaggedAt", "string | null", "", "ISO time the signal first appeared"],
  ["firstPrice", "number | null", "", "Price when it first appeared"],
  ["priceHistory", "number[]", "", "Price at each refresh over the last 3 days, oldest first"],
  ["tradersDayAgo", "number | null", "", "Whales holding it 24 hours ago (or when first flagged, if newer)"],
  ["whaleBuyUsd24h", "number", "", "Dollars these whales bought of this side in 24 hours"],
  ["whaleSellUsd24h", "number", "", "Dollars they sold"],
  ["kalshi", "object | null", "", "The same bet on Kalshi: { ticker, price, url, quality }. quality is \"exact\" or \"close\""],
  ["endDate", "string | null", "", "When the market is scheduled to end"],
  ["tradeUrl", "string | null", "", "The market on Polymarket"],
  ["eventSlug, icon", "string | null", "", "Polymarket's event slug and image"],
];

const TRADER: Row[] = [
  ["wallet", "string", "", "Polymarket proxy wallet"],
  ["username", "string | null", "", "Polymarket display name"],
  ["rank", "number", "", "Leaderboard rank in the category"],
  ["pnl", "number", "", "Leaderboard profit in dollars"],
  ["accuracy", "number", "", "Share of recent closed positions that made money, 0 to 100"],
  ["compositeScore", "number", "", "Our 0 to 1 trader quality score"],
  ["avgPrice", "number", "", "Their average entry price on this side"],
  ["size", "number", "", "Shares held"],
];

const PERF: Row[] = [
  ["name", "string", "", "\"All signals\", a category, or a conviction band (\"4+\", \"3–4\", \"2–3\", \"Under 2\")"],
  ["signals", "number", "", "Signals ever flagged in the group"],
  ["resolved", "number", "", "How many have settled"],
  ["wins", "number", "", "Settled in the whales' favour"],
  ["hitRate", "number | null", "", "wins / resolved, 0 to 1; null until one settles"],
  ["avgReturn", "number | null", "", "Average return from the first-flagged price; 0.07 = +7%"],
];

const PAST: Row[] = [
  ["conditionId, outcome, title, market", "", "", "As in signals"],
  ["firstPrice, firstAt, firstScore", "", "", "Price, time and conviction score when first flagged"],
  ["lastPrice, lastAt", "", "", "The last time it was in the feed"],
  ["finalPrice", "number | null", "", "1 if it won, 0 if it lost, null while open"],
  ["resolvedAt", "string | null", "", "ISO time it settled"],
  ["return", "number", "", "Return from firstPrice, as in avgReturn"],
];

const SIGNALS_JSON = `{
  "updatedAt": { "crypto": "2026-11-27T06:39:45.370Z" },
  "signals": [
    {
      "conditionId": "0x024b68f7…6fee",
      "title": "Will Bitcoin dip to $45,000 by December 31, 2026?",
      "outcome": "Yes",
      "curPrice": 0.113,
      "eventSlug": "what-price-will-bitcoin-hit-before-2027",
      "icon": "https://polymarket-upload.s3.us-east-2.amazonaws.com/BTC+fullsize.png",
      "endDate": "2027-01-01",
      "tradeUrl": "https://polymarket.com/event/what-price-will-bitcoin-hit-before-2027",
      "market": "crypto",
      "traders": [
        {
          "rank": 3,
          "username": "0xf705fa04…453ca7",
          "wallet": "0xf705fa045201391d9632b7f3cde06a5e24453ca7",
          "pnl": 374780.69,
          "accuracy": 50,
          "compositeScore": 0.5781,
          "avgPrice": 0.1262,
          "size": 71216.2667
        }
      ],
      "convictionScore": 9.642,
      "firstFlaggedAt": "2026-11-17T05:41:25.470Z",
      "firstPrice": 0.0745,
      "priceHistory": [0.0745, 0.113],
      "tradersDayAgo": 14,
      "whaleBuyUsd24h": 4832.07,
      "whaleSellUsd24h": 0,
      "kalshi": null
    }
  ]
}`;

const TRACK_JSON = `{
  "overall": { "name": "All signals", "signals": 470, "resolved": 0, "wins": 0, "hitRate": null, "avgReturn": 0.0422 },
  "byMarket": [
    { "name": "politics", "signals": 22, "resolved": 0, "wins": 0, "hitRate": null, "avgReturn": 0.0081 }
  ],
  "byBand": [
    { "name": "4+", "signals": 5, "resolved": 0, "wins": 0, "hitRate": null, "avgReturn": 0.0155 }
  ],
  "signals": [
    {
      "conditionId": "0x1c4c6a69…421d",
      "outcome": "No",
      "title": "Israel x Iran ceasefire continues through December 31?",
      "market": "politics",
      "firstPrice": 0.265,
      "firstAt": "2026-11-27T06:41:30.543Z",
      "firstScore": 1.641,
      "lastPrice": 0.265,
      "lastAt": "2026-11-27T06:41:30.543Z",
      "finalPrice": null,
      "resolvedAt": null,
      "return": 0
    }
  ]
}`;

const NAV = [
  ["introduction", "Introduction"],
  ["authentication", "Authentication"],
  ["rate-limits", "Rate limits"],
  ["errors", "Errors"],
  ["get-signals", "GET /v1/signals"],
  ["get-track-record", "GET /v1/track-record"],
] as const;

const link = "text-fg underline";
const p = "mt-2 text-[15px] leading-relaxed text-dim";
const ic = "rounded bg-panel px-1 py-0.5 font-mono text-[13px] text-fg";

function Table({ head, rows, wide }: { head: string[]; rows: string[][]; wide?: number }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full border-collapse text-sm" style={{ minWidth: wide ?? 520 }}>
        <thead>
          <tr className="border-b border-line bg-panel text-left text-xs text-dim">
            {head.map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className="border-b border-line/60 last:border-0">
              {r.map((c, i) => (
                <td key={i} className={`px-3 py-2 align-top ${i === 0 ? "font-mono text-[13px]" : i === r.length - 1 ? "" : "text-xs text-dim"}`}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Fields = ({ rows }: { rows: Row[] }) => (
  <Table head={["Field", "Type", "Description"]} rows={rows.map(([n, t, , d]) => [n, t, d])} />
);

const Sub = ({ children }: { children: React.ReactNode }) => <h3 className="mb-2 mt-6 text-sm font-semibold">{children}</h3>;

function Section({ id, title, children }: { id: string; title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-line/60 py-8 first:border-0 first:pt-0">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

const Get = ({ path }: { path: string }) => (
  <span className="flex flex-wrap items-center gap-2">
    <span className="rounded bg-yes/15 px-2 py-0.5 text-xs font-semibold text-yes">GET</span>
    <span className="break-all font-mono text-lg">{path}</span>
  </span>
);

export default function ApiDocsPage() {
  const base = publicApiUrl();
  const curl = (path: string) => `curl "${base}${path}" \\\n  -H "Authorization: Bearer pw_your_key"`;
  const js = (path: string) => `const res = await fetch("${base}${path}", {
  headers: { Authorization: \`Bearer \${process.env.WHALES_API_KEY}\` },
});
if (!res.ok) throw new Error(\`API \${res.status}\`);
const data = await res.json();`;

  return (
    <div className={`${container} py-6`}>
      <PageHeader title="API docs" sub="Live whale signals and the public track record as JSON, for bots, alerts and spreadsheets." />

      <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <aside className="mb-6 lg:mb-0">
          <details className="rounded-lg border border-line bg-panel lg:hidden">
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium">On this page</summary>
            <nav className="flex flex-col border-t border-line/60 p-1">
              {NAV.map(([id, label]) => <a key={id} href={`#${id}`} className="rounded px-2 py-1.5 text-sm text-dim hover:text-fg">{label}</a>)}
            </nav>
          </details>
          <nav className="sticky top-20 hidden flex-col gap-0.5 lg:flex" aria-label="API sections">
            {NAV.map(([id, label], i) => (
              <a key={id} href={`#${id}`} className={`rounded px-2 py-1.5 text-sm text-dim hover:bg-panel hover:text-fg ${i === 4 ? "mt-3" : ""} ${i >= 4 ? "font-mono text-[13px]" : ""}`}>{label}</a>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 max-w-3xl">
          <Section id="introduction" title="Introduction">
            <p className={p}>
              A read-only JSON API over the signals and track record you see on this site. It comes with the{" "}
              <Link href="/pricing" className={link}>API plan</Link> ($29/month or $243.60/year, includes Pro). Data refreshes every
              30 minutes; the timestamps in each response say when.
            </p>
            <p className={p}>Base URL</p>
            <div className="mt-2"><Code tabs={[{ label: "URL", code: base }]} /></div>
          </Section>

          <Section id="authentication" title="Authentication">
            <p className={p}>
              Create up to 3 keys (they start with <code className={ic}>pw_</code>) on your{" "}
              <Link href="/account" className={link}>account page</Link>. A key is shown once, so store it right away. Send it as a
              bearer token, or in an <code className={ic}>x-api-key</code> header. Keep it server-side: anyone with it can spend
              your rate limit. Keys stop working when the API plan ends.
            </p>
            <div className="mt-3"><Code tabs={[{ label: "curl", code: curl("/v1/signals") }]} /></div>
          </Section>

          <Section id="rate-limits" title="Rate limits">
            <p className={p}>
              60 requests per minute per key, counted in a fixed one-minute window. Every successful response carries{" "}
              <code className={ic}>X-RateLimit-Limit</code> and <code className={ic}>X-RateLimit-Remaining</code>. Over the
              limit you get <code className={ic}>429</code> with a <code className={ic}>Retry-After</code> header in seconds.
              Data changes every 30 minutes, so polling faster gains nothing.
            </p>
          </Section>

          <Section id="errors" title="Errors">
            <p className={p}>Errors are JSON: <code className={ic}>{`{ "error": "message" }`}</code>.</p>
            <div className="mt-3">
              <Table head={["Status", "Meaning"]} wide={420} rows={[
                ["400", "Bad parameter, e.g. an unknown market"],
                ["401", "Missing, wrong or revoked key"],
                ["429", "Rate limit; wait Retry-After seconds"],
                ["500", "Our side; retry with backoff"],
              ]} />
            </div>
          </Section>

          <Section id="get-signals" title={<Get path="/v1/signals" />}>
            <p className={p}>
              Every live signal, strongest first. A signal is a market side that several of Polymarket&rsquo;s best-scoring
              traders hold at the same time. <Link href="/methodology" className={link}>How they are found</Link>. No
              pagination: all matching signals come back in one response.
            </p>
            <Sub>Query parameters</Sub>
            <Table head={["Name", "Type", "Default", "Description"]} rows={[
              ["market", "string", "all", `One category: ${MARKETS}. Anything else returns 400.`],
            ]} />
            <Sub>Request</Sub>
            <Code tabs={[
              { label: "curl", code: curl("/v1/signals?market=crypto") },
              { label: "JavaScript", code: js("/v1/signals?market=crypto") },
            ]} />
            <Sub>Response</Sub>
            <Code tabs={[{ label: "200 OK", code: SIGNALS_JSON }]} />
            <p className={p}>
              <code className={ic}>updatedAt</code> maps each requested category to the ISO time of its last refresh (or null).
              <code className={`${ic} ml-1`}>signals</code> is an array of Signal.
            </p>
            <Sub>Signal</Sub>
            <Fields rows={SIGNAL} />
            <Sub>Trader</Sub>
            <Fields rows={TRADER} />
          </Section>

          <Section id="get-track-record" title={<Get path="/v1/track-record" />}>
            <p className={p}>
              How every signal ever flagged has done since: overall, by category and by conviction band, plus the 500 most
              recent signals. Takes no parameters.
            </p>
            <Sub>Request</Sub>
            <Code tabs={[
              { label: "curl", code: curl("/v1/track-record") },
              { label: "JavaScript", code: js("/v1/track-record") },
            ]} />
            <Sub>Response</Sub>
            <Code tabs={[{ label: "200 OK", code: TRACK_JSON }]} />
            <p className={p}>
              <code className={ic}>overall</code> is a Performance; <code className={ic}>byMarket</code> and{" "}
              <code className={ic}>byBand</code> are Performance[]; <code className={ic}>signals</code> is PastSignal[].
            </p>
            <Sub>Performance</Sub>
            <Fields rows={PERF} />
            <Sub>PastSignal</Sub>
            <Fields rows={PAST} />
          </Section>

          <p className="border-t border-line/60 pt-6 text-xs text-dim">
            Signals describe what other traders hold, not advice. Prices and holdings come from Polymarket and Kalshi and can be
            late or wrong. See the <Link href="/disclaimer" className="underline">disclaimer</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
