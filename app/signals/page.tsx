import type { Metadata } from "next";
import { Suspense } from "react";
import { loadSignals } from "@/lib/signals";
import { SignalsTable } from "../signals-table";
import { PageHeader, Skeleton, Unavailable, container } from "../ui";

export const metadata: Metadata = { title: "Signals" };

async function Signals() {
  const data = await loadSignals();
  if (!data) return <Unavailable />;
  return <SignalsTable signals={data.signals} minutesAgo={data.minutesAgo} />;
}

export default function SignalsPage() {
  return (
    <div className={`${container} py-6`}>
      <PageHeader
        title="Signals"
        sub="Polymarket positions where three or more top-ranked traders are on the same side. Open a row to see who is in the trade."
      />
      <Suspense fallback={<Skeleton />}>
        <Signals />
      </Suspense>
    </div>
  );
}
