import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Gauge, Trophy, Users } from "lucide-react";
import { loadSignals } from "@/lib/signals";
import { gateSignals, getViewer } from "@/lib/plan";
import { usd } from "@/lib/format";
import { TopBoard } from "./top-board";
import { CATEGORY_ICONS, CATEGORY_TONES, Pulse, Side, Skeleton, Unavailable, container } from "./ui";
import market from "@/public/screens/market.jpg";
import signalsShot from "@/public/screens/signals.jpg";
import whaleShot from "@/public/screens/whale.jpg";
import methodologyShot from "@/public/screens/methodology.jpg";

async function Board() {
  const [data, viewer] = await Promise.all([loadSignals(), getViewer()]);
  if (!data) return <Unavailable />;
  return <TopBoard signals={gateSignals(data.signals, viewer.pro).visible} total={data.signals.length} pro={viewer.pro} minutesAgo={data.minutesAgo} />;
}

const CATEGORIES = Object.keys(CATEGORY_TONES);
const STAT_NAMES = ["Live signals", "Whales in play", "Whale capital", "Market categories covered"];

async function LiveStats() {
  const data = await loadSignals();
  if (!data) return <StatBand values={["n/a", "n/a", "n/a"]} />;
  const { signals } = data;
  const wallets = new Set(signals.flatMap((s) => s.traders.map((t) => t.wallet)));
  const capital = signals.reduce((a, s) => a + s.traders.reduce((b, t) => b + t.size, 0) * s.curPrice, 0);
  return <StatBand values={[String(signals.length), String(wallets.size), usd(capital)]} />;
}

// Figures: the live counts set in type, parted by vertical hairlines
// No values yet: grey bars
function StatBand({ values }: { values?: string[] }) {
  return (
    <dl className="grid grid-cols-2 gap-y-10 lg:grid-cols-4">
      {STAT_NAMES.map((name, i) => (
        <div key={name} className="flex flex-col-reverse gap-2 border-line px-6 first:pl-0 max-lg:odd:pl-0 lg:border-l lg:first:border-l-0">
          <dt className="text-sm text-dim">{name}</dt>
          <dd className={`font-mono text-display-s font-semibold tabular-nums ${i === 1 || i === 2 ? "text-whale" : ""}`}>
            {i === 3 ? (
              <span className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {CATEGORIES.length}
                <span aria-hidden className="flex flex-wrap gap-2.5">
                  {CATEGORIES.map((c) => { const Icon = CATEGORY_ICONS[c]; return <Icon key={c} className={`size-5 ${CATEGORY_TONES[c]}`} />; })}
                </span>
              </span>
            ) : values?.[i] ?? <Pulse className="h-12 w-28" />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const tenths = (price: number) => (price * 100).toFixed(1);

// The strongest signals that are the same bet on both sites, priced side by side
async function KalshiCompare() {
  const [data, viewer] = await Promise.all([loadSignals(), getViewer()]);
  if (!data) return <Unavailable />;
  const total = data.signals.filter((s) => s.kalshi).length;
  const seen = new Set<string>(); // Yes and No of one market would be the same comparison twice
  const matched = gateSignals(data.signals, viewer.pro).visible
    .filter((s) => s.kalshi?.quality === "exact")
    .sort((a, b) => (b.convictionScore ?? 0) - (a.convictionScore ?? 0))
    .filter((s) => !seen.has(s.conditionId) && seen.add(s.conditionId));
  // each category's strongest first, then the rest, so one busy category doesn't fill the list
  const leads = matched.filter((s, i) => matched.findIndex((x) => x.market === s.market) === i);
  const rows = [...new Set([...leads, ...matched])].slice(0, 5);
  return (
    <div>
      {rows.length > 0 && (
        <table className="w-full text-left">
          <thead className="border-b border-line text-sm text-dim">
            <tr>
              <th scope="col" className="pb-3 font-normal">Whales are on</th>
              <th scope="col" className="pb-3 pl-4 text-right font-normal">Polymarket</th>
              <th scope="col" className="pb-3 pl-4 text-right font-normal text-accent">Kalshi</th>
              <th scope="col" className="pb-3 pl-6 text-right font-normal max-sm:hidden">Lower price</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const gap = Number((Number(tenths(s.kalshi!.price)) - Number(tenths(s.curPrice))).toFixed(1)); // from the prices as shown
              return (
                <tr key={s.conditionId} className="border-b border-line">
                  <td className="py-4">
                    <Link href={`/markets/${s.conditionId}?outcome=${encodeURIComponent(s.outcome)}`} className="font-medium underline-offset-4 hover:underline">{s.title}</Link>
                    <div className="mt-1.5 text-xs"><Side outcome={s.outcome} /></div>
                  </td>
                  <td className="py-4 pl-4 text-right font-mono tabular-nums">{tenths(s.curPrice)}¢</td>
                  <td className="py-4 pl-4 text-right font-mono tabular-nums">
                    <a href={s.kalshi!.url} target="_blank" rel="noopener noreferrer" className="text-accent underline-offset-4 hover:underline">{tenths(s.kalshi!.price)}¢<span className="sr-only"> on Kalshi (opens in a new tab)</span></a>
                  </td>
                  <td className="whitespace-nowrap py-4 pl-6 text-right text-sm text-dim max-sm:hidden">
                    {gap === 0 ? "Same" : `${gap < 0 ? "Kalshi" : "Polymarket"} by ${Math.abs(gap).toFixed(1)}¢`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <Link href="/signals/kalshi" className={`${primaryCta} mt-8`}>
        See signals on Kalshi
      </Link>
      {total > 0 && <p className="mt-4 text-sm text-dim">{total} of {data.signals.length} live signals are on Kalshi right now. Prices are before fees.</p>}
    </div>
  );
}

const PRODUCTS = [
  {
    href: "/signals",
    title: "Signals",
    body: "Every market where three or more top traders hold the same side, ranked by conviction, with price, whale entry and capital in one row.",
    cta: "Open the feed",
    shot: signalsShot,
    alt: "The signals table: markets ranked by conviction with price, whale entry and capital",
  },
  {
    href: "/whales",
    title: "Whales",
    body: "The traders behind the signals: monthly PnL, win rate, quality score, and where each one has the most money right now.",
    cta: "See who is in play",
    shot: whaleShot,
    alt: "A trader profile with all-time P&L, a 30-day P&L chart and the live signals they are in",
  },
  {
    href: "/methodology",
    title: "Methodology",
    body: "Exactly how traders are scored and how a signal is built. No black box: every number on the site is explained.",
    cta: "Read how it works",
    shot: methodologyShot,
    alt: "The methodology page: four steps from leaderboard to conviction, and the quality score's three parts",
  },
];

const STEPS = [
  { title: "Rank", icon: Trophy, tone: "text-accent", body: "Take the 100 most profitable Polymarket traders of the month in each category." },
  { title: "Score", icon: Gauge, tone: "text-whale", body: "Grade each on recent win rate, win size against loss size, and category focus." },
  { title: "Agree", icon: Users, tone: "text-yes", body: "Flag every market where three or more of the qualifiers hold the same side." },
];

const primaryCta =
  "inline-flex h-12 items-center whitespace-nowrap rounded-md bg-brand px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand/85 active:bg-brand/75";
const secondaryCta =
  "inline-flex h-12 items-center whitespace-nowrap rounded-md border border-dim/55 px-6 text-sm font-semibold transition-colors duration-150 hover:bg-raised active:bg-panel";

// A product capture, unframed: the theme's radius and a hairline inset outline
const shotClass = "w-full rounded-lg object-cover object-top outline outline-1 -outline-offset-1 outline-line";

export default function Home() {
  return (
    <>
      {/* Hero, Stage: the head on five columns, the live board on seven */}
      <section className="border-b border-line">
        <div className={`${container} grid grid-cols-1 items-center gap-12 py-14 lg:min-h-[calc(100svh-3.5rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20 lg:py-16`}>
          <div>
            <h1 className="max-w-[12ch] text-display font-semibold">See where the best prediction traders agree.</h1>
            <p className="mt-6 max-w-[36ch] text-lead text-dim">Every Polymarket market where several top traders hold the same side, with Kalshi&rsquo;s price for the same bet when there is one.</p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/signals" className={primaryCta}>
                View live signals
              </Link>
              <Link href="/methodology" className={secondaryCta}>
                How scoring works
              </Link>
            </div>
          </div>
          <Suspense fallback={<Skeleton className="h-[520px] rounded-lg" />}>
            <Board />
          </Suspense>
        </div>
      </section>

      {/* Kalshi: the same bets priced on both sites */}
      <section aria-labelledby="kalshi" className="border-b border-line bg-panel/50 py-24 lg:py-30">
        <div className={`${container} grid gap-12 lg:grid-cols-12`}>
          <div className="lg:col-span-4">
            <h2 id="kalshi" className="text-section font-semibold">Trade on Kalshi? Follow the whales there too.</h2>
            <p className="mt-6 max-w-[40ch] text-lead text-dim">We find the same bet on Kalshi and show both prices, so you can see which is lower.</p>
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            <Suspense fallback={<Skeleton className="h-[480px] rounded-lg" />}>
              <KalshiCompare />
            </Suspense>
          </div>
        </div>
      </section>

      {/* Figures */}
      <section aria-label="Live numbers" className="py-24 lg:py-30">
        <div className={container}>
          <Suspense fallback={<StatBand />}>
            <LiveStats />
          </Suspense>
        </div>
      </section>

      {/* Showcase: one captured market page across the width */}
      <section aria-labelledby="traders" className="border-t border-line bg-panel/50 py-24 lg:py-36">
        <div className={container}>
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <h2 id="traders" className="text-section font-semibold lg:col-span-6">
              The traders behind every signal
            </h2>
            <p className="max-w-[44ch] text-lead text-dim lg:col-span-5 lg:col-start-8">
              Who they are, what they paid and how much they hold.
            </p>
          </div>
          <figure className="mt-16">
            <Image src={market} alt="A live market page: the Yes price over 30 days with whale trades marked, then each whale in the signal with size and entry" sizes="(min-width: 1400px) 1352px, 100vw" className={shotClass} />
            <figcaption className="mt-5 flex flex-wrap items-center justify-between gap-4 text-sm text-dim">
              <span>A market page, captured from the live site: every whale on one side, with size and entry price.</span>
              <Link href="/signals" className={primaryCta}>
                View live signals
              </Link>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Rows: the method, head beside an ordered list */}
      <section aria-labelledby="how" className="py-24 lg:py-44">
        <div className={`${container} grid gap-12 lg:grid-cols-12`}>
          <h2 id="how" className="text-section font-semibold lg:col-span-4">
            How a signal is made
          </h2>
          <ol className="border-t border-line lg:col-span-8">
            {STEPS.map((s) => (
              <li key={s.title} className="grid gap-2 border-b border-line py-8 sm:grid-cols-[minmax(0,2fr)_minmax(0,5fr)] sm:gap-8">
                <h3 className="flex items-center gap-3 text-title font-semibold"><s.icon aria-hidden className={`size-6 ${s.tone}`} />{s.title}</h3>
                <p className="max-w-[52ch] text-dim">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Grid: three ways in, each led by its own screen */}
      <section aria-labelledby="products" className="border-t border-line py-24 lg:py-36">
        <div className={container}>
          <h2 id="products" className="text-section font-semibold">
            One dataset, three ways in
          </h2>
          <ul className="mt-16 grid gap-x-8 gap-y-14 md:grid-cols-3">
            {PRODUCTS.map((p) => (
              <li key={p.href} className="flex flex-col">
                <Link href={p.href} className="group flex flex-1 flex-col rounded-lg">
                  <Image src={p.shot} alt={p.alt} sizes="(min-width: 768px) 33vw, 100vw" className={`${shotClass} aspect-[16/10] transition-opacity duration-150 group-hover:opacity-85`} />
                  <h3 className="mt-6 text-title font-semibold">{p.title}</h3>
                  <p className="mt-2 flex-1 text-dim">{p.body}</p>
                  <span className="mt-5 text-sm font-semibold text-accent underline-offset-4 group-hover:underline">{p.cta}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-16">
            <Link href="/signals" className={primaryCta}>
              View live signals
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
