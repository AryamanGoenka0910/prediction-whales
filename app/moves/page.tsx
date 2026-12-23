import type { Metadata } from "next";
import { Suspense } from "react";
import { MOVES_LIMIT, loadMoves } from "@/lib/signals";
import { FREE_DELAY_HOURS, getViewer } from "@/lib/plan";
import { MovesFeed } from "./moves-feed";
import { PageHeader, TableSkeleton, Unavailable, container } from "../ui";

export const metadata: Metadata = { title: "Whale moves", description: "Recent buys and sells by top Polymarket traders, as they happen." };

async function Moves() {
  const [moves, viewer] = await Promise.all([loadMoves(), getViewer()]);
  if (!moves) return <Unavailable />;
  // free: only moves older than the delay, filtered on the server so newer ones never reach the browser
  const visible = viewer.pro ? moves : moves.filter((m) => m.minutesAgo >= FREE_DELAY_HOURS * 60);
  // a full page means older moves in the 7-day window were cut off; the feed says so next to its totals
  return <MovesFeed moves={visible} pro={viewer.pro} hidden={moves.length - visible.length} truncated={moves.length >= MOVES_LIMIT} />;
}

export default function MovesPage() {
  return (
    <div className={`${container} py-6`}>
      <PageHeader
        path="/moves"
        title="Whale moves"
        sub="Every trade of $500 or more by the traders who pass our scoring, newest first. Filter by size, time, side and category."
      />
      <Suspense fallback={<TableSkeleton />}>
        <Moves />
      </Suspense>
    </div>
  );
}
