import Link from "next/link";
import { Suspense } from "react";
import { loadSignals } from "@/lib/signals";
import { gateSignals, getViewer } from "@/lib/plan";
import { usd } from "@/lib/format";
import { TopBoard } from "./top-board";
import { Waitlist } from "./waitlist";
import { Skeleton, Unavailable, container } from "./ui";

async function Board() {
  const [data, viewer] = await Promise.all([loadSignals(), getViewer()]);
  if (!data) return <Unavailable />;
  return <TopBoard signals={gateSignals(data.signals, viewer.pro).visible} total={data.signals.length} pro={viewer.pro} minutesAgo={data.minutesAgo} />;
}

const STAT_NAMES = ["Live signals", "Whales in play", "Whale capital behind them", "Market categories covered"];

async function LiveStats() {
  const data = await loadSignals();
  if (!data) return <StatBand values={["—", "—", "—", "7"]} />;
  const { signals } = data;
  const wallets = new Set(signals.flatMap((s) => s.traders.map((t) => t.wallet)));
  const capital = signals.reduce((a, s) => a + s.traders.reduce((b, t) => b + t.size, 0) * s.curPrice, 0);
  return <StatBand values={[String(signals.length), String(wallets.size), usd(capital), "7"]} />;
}

function StatBand({ values }: { values: string[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-4">
      {STAT_NAMES.map((name, i) => (
        <div key={name} className="flex flex-col-reverse bg-panel px-5 py-4">
          <dt className="text-sm text-dim">{name}</dt>
          <dd className="font-mono text-2xl font-semibold tabular-nums">{values[i]}</dd>
        </div>
      ))}
    </dl>
  );
}

const PRODUCTS = [
  {
    href: "/signals",
    title: "Signals",
    body: "Every market where three or more top traders hold the same side, ranked by conviction, with price, whale entry and capital in one row.",
    cta: "Open the feed",
    icon: "M3 17l5-5 4 4 8-9M15 7h5v5",
  },
  {
    href: "/whales",
    title: "Whales",
    body: "The traders behind the signals: monthly PnL, win rate, quality score, and where each one has the most money right now.",
    cta: "See who is in play",
    icon: "M15 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-4A3.5 3.5 0 0 0 4 17.5V19M9.5 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM20 19v-1.5a3.5 3.5 0 0 0-2.5-3.350M15 4.650a3 3 0 0 1 0 5.700",
  },
  {
    href: "/methodology",
    title: "Methodology",
    body: "Exactly how traders are scored and how a signal is built. No black box: every number on the site is explained.",
    cta: "Read how it works",
    icon: "M9 4h6M10 4v5.5L5 18a1.5 1.5 0 0 0 1.300 2.250h11.400A1.5 1.5 0 0 0 19 18l-5-8.5V4M7.5 14.5h9",
  },
];

const STEPS = [
  { n: "01", title: "Rank", body: "Take the 100 most profitable Polymarket traders of the month in each category." },
  { n: "02", title: "Score", body: "Grade each on recent win rate, win size against loss size, and category focus." },
  { n: "03", title: "Agree", body: "Flag every market where three or more of the qualifiers hold the same side." },
];

const primaryCta =
  "inline-flex h-11 items-center rounded-md bg-yes px-5 text-sm font-semibold text-bg transition-colors duration-150 hover:bg-yes/85";

export default function Home() {
  return (
    <>
      {/* Hero, with the live board as its visual */}
      <section className="hero-glow border-b border-line">
        <div className={`${container} grid grid-cols-1 items-center gap-10 py-12 md:py-20 lg:grid-cols-[1fr_minmax(0,520px)]`}>
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1 text-xs font-medium text-dim">
              <span aria-hidden className="size-1.5 rounded-full bg-yes" />
              Live Polymarket data
            </p>
            <h1 className="mt-5 max-w-xl text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl">
              See where the best prediction traders <span className="text-accent">agree</span>.
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-dim md:text-lg">
              Prediction Whales tracks Polymarket&rsquo;s most profitable traders and flags every market where
              several of them hold the same side. Signals you can check, down to each trader&rsquo;s entry.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/signals" className={primaryCta}>
                View live signals
              </Link>
              <Link
                href="/methodology"
                className="inline-flex h-11 items-center rounded-md border border-line bg-panel px-5 text-sm font-semibold transition-colors duration-150 hover:bg-raised"
              >
                How scoring works
              </Link>
            </div>
          </div>
          <Suspense fallback={<Skeleton className="h-[460px] rounded-xl" />}>
            <Board />
          </Suspense>
        </div>
      </section>

      <div className={`${container} space-y-16 py-12 md:space-y-24 md:py-16`}>
        <section aria-label="Live numbers" className="reveal">
          <Suspense fallback={<StatBand values={["—", "—", "—", "7"]} />}>
            <LiveStats />
          </Suspense>
        </section>

        <section aria-labelledby="products" className="reveal">
          <h2 id="products" className="text-2xl font-semibold tracking-tight">
            One dataset, three ways in
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {PRODUCTS.map((p) => (
              <Link
                key={p.href}
                href={p.href}
                className="group flex flex-col rounded-xl border border-line bg-panel p-5 transition duration-200 hover:-translate-y-1 hover:border-accent/50 hover:bg-raised"
              >
                <svg aria-hidden viewBox="0 0 24 24" className="size-9 rounded-lg bg-accent/15 p-2 text-accent">
                  <path d={p.icon} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <h3 className="mt-4 text-lg font-semibold">{p.title}</h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-dim">{p.body}</p>
                <span className="mt-4 text-sm font-semibold text-accent">
                  {p.cta}{" "}
                  <span aria-hidden className="inline-block transition-transform duration-200 group-hover:translate-x-1">
                    →
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section aria-labelledby="how" className="reveal">
          <h2 id="how" className="text-2xl font-semibold tracking-tight">
            How a signal is made
          </h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="border-t-2 border-accent/60 pt-4">
                <span className="font-mono text-sm text-accent">{s.n}</span>
                <h3 className="mt-1 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-dim">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="reveal rounded-xl border border-line bg-panel px-6 py-10 text-center md:py-14">
          <p className="mx-auto max-w-2xl text-xl font-medium leading-snug tracking-tight md:text-2xl">
            Every signal shows the traders behind it: who they are, what they paid and how much they hold.
          </p>
          <Link href="/signals" className={`${primaryCta} mt-6`}>
            View live signals
          </Link>
        </section>

        <section aria-labelledby="pro" className="reveal text-center">
          <h2 id="pro" className="text-2xl font-semibold tracking-tight">
            Alerts are coming with Pro
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-dim">
            Get a message the moment a new signal forms or a whale exits. Leave your email and we will tell you when
            it launches. No other email.
          </p>
          <Waitlist />
        </section>
      </div>
    </>
  );
}
