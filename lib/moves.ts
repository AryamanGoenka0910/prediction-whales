import type { Move } from "./signals";
import { traderName } from "./format";

export const MOVES_SHOWN = 200;

export const SIZES = ["0", "500", "1000", "5000", "10000", "50000"];
export const WINDOWS = ["60", "360", "1440", "10080"]; // minutes
export const SIDES = ["all", "BUY", "SELL"];

export interface MoveFilters { size: string; window: string; side: string; category: string; q: string }
export const defaultFilters = (pro: boolean): MoveFilters => ({ size: "1000", window: pro ? "1440" : "10080", side: "all", category: "all", q: "" });

// The filters live in the URL, so a view can be shared; hand-edited junk falls back to the default
export function readFilters(params: Record<string, string | string[] | undefined>, pro: boolean): MoveFilters {
  const d = defaultFilters(pro);
  const pick = (key: keyof MoveFilters, allowed?: string[]) => {
    const v = params[key];
    return typeof v === "string" && (!allowed || allowed.includes(v)) ? v : d[key];
  };
  return { size: pick("size", SIZES), window: pick("window", WINDOWS), side: pick("side", SIDES), category: pick("category"), q: pick("q").slice(0, 100) };
}

export function movesHref(f: MoveFilters, pro: boolean): string {
  const d = defaultFilters(pro);
  const qs = new URLSearchParams(Object.entries(f).filter(([k, v]) => v !== d[k as keyof MoveFilters])).toString();
  return qs ? `/moves?${qs}` : "/moves";
}

// Runs on the server: the browser gets the rows it shows and the totals, not every trade of the week
export function viewMoves(moves: Move[], f: MoveFilters) {
  const q = f.q.trim().toLowerCase();
  const rows = moves.filter(
    (m) =>
      m.usd >= Number(f.size) &&
      m.minutesAgo <= Number(f.window) &&
      (f.side === "all" || m.side === f.side) &&
      (f.category === "all" || m.market === f.category) &&
      (!q || (m.title ?? "").toLowerCase().includes(q) || traderName(m.username, m.wallet).toLowerCase().includes(q))
  );
  const buys = rows.filter((m) => m.side === "BUY"), sells = rows.filter((m) => m.side === "SELL");
  const sum = (list: Move[]) => list.reduce((a, m) => a + m.usd, 0);
  return {
    rows: rows.slice(0, MOVES_SHOWN),
    total: rows.length,
    traders: new Set(rows.map((m) => m.wallet)).size,
    buys: buys.length,
    sells: sells.length,
    bought: sum(buys),
    sold: sum(sells),
    biggest: rows.reduce<Move | null>((b, m) => (!b || m.usd > b.usd ? m : b), null),
    markets: [...new Set(moves.map((m) => m.market))].sort(),
    oldest: moves.reduce((a, m) => Math.max(a, m.minutesAgo), 0),
  };
}
