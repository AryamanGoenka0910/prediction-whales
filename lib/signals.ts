// Server-side only: the API key never reaches the browser. Types are shared with client components.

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
  traders: Trader[];
}

export interface SignalsResponse {
  signals: Signal[];
  minutesAgo: number | null; // since the most recent market refresh
}

async function api<T>(path: string): Promise<T> {
  const base = process.env.SIGNALS_API_URL ?? "http://localhost:8080";
  const res = await fetch(`${base}${path}`, {
    headers: { "x-api-key": process.env.SIGNALS_API_KEY ?? "" },
  });
  if (!res.ok) throw new Error(`Signals API responded ${res.status}`);
  return res.json();
}

export async function getSignals(): Promise<SignalsResponse> {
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
  overall: Performance;
  byMarket: Performance[];
  byBand: Performance[];
  signals: TrackedSignal[];
}

export async function loadTrackRecord(): Promise<TrackRecord | null> {
  try {
    return await api<TrackRecord>("/api/track-record");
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
  minutesAgo: number; // filled in here so server and browser agree
}

export async function loadMoves(): Promise<Move[] | null> {
  try {
    const moves = await api<Omit<Move, "minutesAgo">[]>("/api/moves?hours=168&minUsd=500&limit=1500");
    const now = Math.floor(Date.now() / 1000);
    return moves.map((m) => ({ ...m, minutesAgo: Math.max(0, Math.floor((now - m.ts) / 60)) }));
  } catch {
    return null;
  }
}

export interface Flow {
  conditionId: string;
  outcome: string;
  title: string | null;
  eventSlug: string | null;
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

export async function loadAnalytics(hours: number): Promise<Analytics | null> {
  try {
    const data = await api<Omit<Analytics, "end">>(`/api/analytics?hours=${hours}`);
    return { ...data, end: Math.floor(Date.now() / 1000) };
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
}

export async function loadLeaderboard(period: string, category: string, sort: string): Promise<LeaderRow[] | null> {
  try {
    return await api<LeaderRow[]>(`/api/leaderboard?${new URLSearchParams({ period, category, sort })}`);
  } catch {
    return null;
  }
}
