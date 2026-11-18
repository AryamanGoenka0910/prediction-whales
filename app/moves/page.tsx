import type { Metadata } from "next";
import { Suspense } from "react";
import { loadMoves } from "@/lib/signals";
import { MovesFeed } from "./moves-feed";
import { PageHeader, Skeleton, Unavailable, container } from "../ui";

export const metadata: Metadata = { title: "Whale moves" };

async function Moves() {
  const moves = await loadMoves();
  if (!moves) return <Unavailable />;
  return <MovesFeed moves={moves} />;
}

export default function MovesPage() {
  return (
    <div className={`${container} py-6`}>
      <PageHeader
        title="Whale moves"
        sub="Every trade of $500 or more by the traders who pass our scoring, newest first. Filter by size, time, side and category."
      />
      <Suspense fallback={<Skeleton />}>
        <Moves />
      </Suspense>
    </div>
  );
}
