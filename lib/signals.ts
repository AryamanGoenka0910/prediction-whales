// Server-side only: the API key never reaches the browser. Types are shared with client components.
import { cacheLife } from "next/cache";

export interface Trader {
  rank: number;
  username: string | null;
  wallet: string;
  pnl: number;
  accuracy: number;
  compositeScore?: number;
  avgPrice: number;
  size: number;
}

export interface Signal {
  market: string;
  conditionId: string;
  title: string;
  outcome: string;
  curPrice: number;
  icon?: string | null;
  endDate?: string | null;
  tradeUrl?: string | null;
  convictionScore?: number;
  firstFlaggedAt?: string | null;
  firstPrice?: number | null;
  flaggedHoursAgo?: number | null; // filled in by getSignals
  endsInDays?: number | null;     // filled in by getSignals
  priceHistory?: number[];        // price at each recent refresh, oldest first
  tradersDayAgo?: number | null;  // whales holding it 24h ago (or when first flagged, if newer)
  whaleBuyUsd24h?: number;        // this signal's whales, this side, last 24h
  whaleSellUsd24h?: number;
  traders: Trader[];
}

export interface SignalsResponse {
  signals: Signal[];
  minutesAgo: number | null; // since the most recent market refresh
}

export class ApiError extends Error {
  constructor(public status: number) {
    super(`Signals API responded ${status}`);
  }
}

// The one place that talks to the signals API. The timeout keeps a slow Polymarket from freezing pages:
// the page shows its "unavailable" state instead, and the API's own cache makes the retry fast.
export async function api<T>(path: string, body?: unknown, method?: "DELETE"): Promise<T> {
  const route = path.split("?")[0]; // for the log: the query can hold a user id
  const res = await fetch(`${process.env.SIGNALS_API_URL ?? "http://localhost:8080"}${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: {
      "x-api-key": process.env.SIGNALS_API_KEY ?? "",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  }).catch((e) => {
    // Next cancels leftover fetches when it finishes prerendering a page; that isn't the API failing
    if (e?.digest !== "HANGING_PROMISE_REJECTION") console.error(`[api] ${route} failed`, e);
    throw e;
  });
  if (!res.ok) {
    // 404 (no such market) and 409 (list full) are normal answers
    if (res.status !== 404 && res.status !== 409) console.error(`[api] ${route} responded ${res.status}`);
    throw new ApiError(res.status);
  }
  return res.json();
}

// Cached across requests for a few minutes: the API only rebuilds signals every 30 minutes, and several
// parts of a page (and every visitor) want the same list. Gating per viewer happens after this.
async function getSignals(): Promise<SignalsResponse> {
  "use cache";
  cacheLife("minutes");
  const { signals, updatedAt } = await api<{ signals: Signal[]; updatedAt: Record<string, string | null> }>("/api/signals");
  const times = Object.values(updatedAt).flatMap((t) => (t ? [Date.parse(t)] : []));
  const now = Date.now();
  return {
    signals: signals.map((s) => ({
      ...s,
      flaggedHoursAgo: s.firstFlaggedAt ? Math.max(0, Math.floor((now - Date.parse(s.firstFlaggedAt)) / 3_600_000)) : null,
      endsInDays: s.endDate && !Number.isNaN(Date.parse(s.endDate)) ? Math.ceil((Date.parse(s.endDate) - now) / 86_400_000) : null,
    })),
    minutesAgo: times.length ? Math.max(0, Math.round((now - Math.max(...times)) / 60_000)) : null,
  };
}

// For pages: null when the service is down, so each page can show its own fallback
export async function loadSignals(): Promise<SignalsResponse | null> {
  try {
    return await getSignals();
  } catch {
    return null;
  }
}

// For data shared by every visitor: at most a minute old while a page is in use, five minutes after a quiet spell.
// Errors are thrown out of the cached functions, never returned, so a failed call isn't remembered.
const briefly = { stale: 60, revalidate: 60, expire: 300 };

// ─── Track record ─────────────────────────────────────────────────────────────

export interface Performance {
  name: string;
  signals: number;
  resolved: number;
  wins: number;
  hitRate: number | null;
  avgReturn: number | null;
}

export interface TrackedSignal {
  conditionId: string;
  outcome: string;
  title: string | null;
  market: string;
  firstPrice: number;
  firstAt: string;
  firstScore: number;
  lastPrice: number;
  finalPrice: number | null;
  return: number;
}

export interface TrackRecord {
  since: string | null; // when the first signal was flagged; `signals` holds only the latest 500
  overall: Performance;
  byMarket: Performance[];
  byBand: Performance[];
  signals: TrackedSignal[];
}

async function getTrackRecord(): Promise<TrackRecord> {
  "use cache";
  cacheLife(briefly);
  return api("/api/track-record");
}

export async function loadTrackRecord(): Promise<TrackRecord | null> {
  try {
    return await getTrackRecord();
  } catch {
    return null;
  }
}

// ─── Whale moves, analytics, leaderboard ──────────────────────────────────────

export interface Move {
  tx: string;
  wallet: string;
  conditionId: string;
  outcome: string;
  side: "BUY" | "SELL";
  size: number;
  price: number;
  usd: number;
  ts: number;
  title: string | null;
  eventSlug: string | null;
  username: string | null;
  market: string;
  icon?: string | null;
  minutesAgo: number; // filled in here so server and browser agree
}

export const MOVES_LIMIT = 5000; // the API's maximum; if a page comes back full, older moves were cut off

// minutesAgo is as old as the cache, so a move can only look newer than it is: Free's delay never opens early
async function getMoves(): Promise<Move[]> {
  "use cache";
  cacheLife(briefly);
  const moves = await api<Omit<Move, "minutesAgo">[]>(`/api/moves?hours=168&minUsd=500&limit=${MOVES_LIMIT}`);
  const now = Math.floor(Date.now() / 1000);
  return moves.map((m) => ({ ...m, minutesAgo: Math.max(0, Math.floor((now - m.ts) / 60)) }));
}

export async function loadMoves(): Promise<Move[] | null> {
  try {
    return await getMoves();
  } catch {
    return null;
  }
}

export interface Flow {
  conditionId: string;
  outcome: string;
  title: string | null;
  eventSlug: string | null;
  icon?: string | null;
  buyUsd: number;
  sellUsd: number;
  net: number;
  trades: number;
  traders: number;
}

export interface Analytics {
  totals: { buyUsd: number; sellUsd: number; trades: number; markets: number };
  byCategory: { market: string; buyUsd: number; sellUsd: number; trades: number; traders: number }[];
  inflows: Flow[];
  outflows: Flow[];
  hourly: { t: number; buyUsd: number; sellUsd: number }[];
  activity: { dow: number; hour: number; trades: number; usd: number }[];
  end: number; // unix seconds when this was loaded; the right edge of the time charts
}

async function getAnalytics(hours: number, delayHours: number): Promise<Analytics> {
  "use cache";
  cacheLife(briefly);
  const data = await api<Omit<Analytics, "end">>(`/api/analytics?hours=${hours}&delayHours=${delayHours}`);
  return { ...data, end: Math.floor(Date.now() / 1000) - delayHours * 3600 };
}

// delayHours: the window ends this long ago (Free users see the same delay as on Moves)
export async function loadAnalytics(hours: number, delayHours: number): Promise<Analytics | null> {
  try {
    return await getAnalytics(hours, delayHours);
  } catch {
    return null;
  }
}

export interface LeaderRow {
  rank: number;
  proxyWallet: string;
  userName: string | null;
  pnl: number;
  vol: number;
  xUsername: string | null;
  profileImage: string | null;
  verifiedBadge: boolean;
  // from the trader's recent closed positions (up to 50); null until the API has fetched them
  stats: { winRate: number | null; wins: number; losses: number; gains: number; lost: number; closed: number } | null;
  score?: number | null; // our 0–1 quality score; null while stats load, or with too few finished bets to judge
}

export async function loadLeaderboard(period: string, category: string, sort: string): Promise<LeaderRow[] | null> {
  try {
    return await api<LeaderRow[]>(`/api/leaderboard?${new URLSearchParams({ period, category, sort })}`);
  } catch {
    return null;
  }
}

// ─── Trader profiles and market pages ─────────────────────────────────────────

export interface TraderTrade {
  tx: string;
  conditionId: string;
  outcome: string;
  side: "BUY" | "SELL";
  size: number;
  price: number;
  ts: number;
  title: string | null;
  eventSlug: string | null;
  icon?: string | null;
}

export interface TraderProfile {
  wallet: string;
  name: string | null;
  score: { score: number; accuracy: number; market: string } | null;
  markets: number | null;
  biggestWin: number | null;
  joinedAt: number | null;
  allTimePnl: number | null;
  volume: number | null;
  pnl: { t: number; v: number }[];
  positions: {
    conditionId: string; outcome: string; title: string | null; eventSlug: string | null; icon: string | null;
    size: number; avgPrice: number; curPrice: number; value: number; pnl: number; endDate: string | null;
  }[];
  trades: TraderTrade[];
  signals: { conditionId: string; outcome: string; title: string; market: string; convictionScore?: number }[];
  now: number; // unix seconds at load, so relative times agree between server and browser
}

// null: service down; "missing": no such trader or bad address
export async function loadTrader(wallet: string): Promise<TraderProfile | "missing" | null> {
  if (!/^0x[0-9a-fA-F]{40}$/.test(wallet)) return "missing";
  try {
    const t = await api<Omit<TraderProfile, "now">>(`/api/traders/${wallet}`);
    return { ...t, now: Math.floor(Date.now() / 1000) };
  } catch {
    return null;
  }
}

export interface MarketDetail {
  conditionId: string;
  title: string | null;
  eventSlug: string | null;
  closed: boolean;
  outcomes: {
    outcome: string;
    resolved: boolean;
    finalPrice: number | null;
    history: { t: number; v: number }[];
    holders: { wallet: string; name: string | null; shares: number; avgPrice: number | null; value: number | null; pnl: number | null }[];
  }[];
  moves: (Omit<Move, "minutesAgo"> & { icon?: string | null })[];
  signals: { outcome: string; market: string; convictionScore?: number; traders: Trader[] }[];
  now: number;
}

export async function loadMarket(conditionId: string): Promise<MarketDetail | "missing" | null> {
  if (!/^0x[0-9a-fA-F]{64}$/.test(conditionId)) return "missing";
  try {
    return { ...(await api<Omit<MarketDetail, "now">>(`/api/market/${conditionId}`)), now: Math.floor(Date.now() / 1000) };
  } catch (e) {
    return e instanceof ApiError && e.status === 404 ? "missing" : null;
  }
}

// ─── Dashboard: what one user follows ─────────────────────────────────────────

export interface Follows { traders: string[]; markets: { conditionId: string; outcome: string }[] }

export async function loadFollows(userId: string): Promise<Follows | null> {
  try {
    return await api<Follows>(`/api/follows?${new URLSearchParams({ userId })}`);
  } catch {
    return null;
  }
}

export interface Dashboard {
  // data is null when Polymarket didn't answer for that one
  traders: {
    wallet: string; score: number | null; winRate: number | null;
    data: { name: string | null; value: number | null; pnl30d: number | null; trades: TraderTrade[] } | null;
  }[];
  markets: {
    conditionId: string; outcome: string; startPrice: number | null; since: string; icon: string | null;
    moves: Omit<Move, "minutesAgo">[];
    data: { title: string | null; closed: boolean; finalPrice: number | null; price: number | null; priceDayAgo: number | null } | null;
    alert: { target: number; above: boolean } | null;
  }[];
  lastVisit: number | null; // unix seconds, null on the first visit
  telegram: { enabled: boolean; linked: boolean };
  now: number;
}

export async function loadDashboard(userId: string, max: number): Promise<Dashboard | null> {
  try {
    const d = await api<Omit<Dashboard, "now">>(`/api/dashboard?${new URLSearchParams({ userId, max: String(max) })}`);
    return { ...d, now: Math.floor(Date.now() / 1000) };
  } catch {
    return null;
  }
}
