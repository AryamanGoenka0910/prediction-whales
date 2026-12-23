import type { Metadata } from "next";
import { Suspense } from "react";
import { loadSignals } from "@/lib/signals";
import { gateSignals, getViewer } from "@/lib/plan";
import { SignalsTable } from "../signals-table";
import { PageHeader, TableSkeleton, Unavailable, container } from "../ui";

export const metadata: Metadata = { title: "Signals", description: "Live Polymarket positions where the highest-ranked traders agree, scored by conviction." };

async function Signals() {
  const [data, viewer] = await Promise.all([loadSignals(), getViewer()]);
  if (!data) return <Unavailable />;
  // gate on the server, so hidden signals never reach the browser
  const { visible, hidden } = gateSignals(data.signals, viewer.pro);
  return <SignalsTable signals={visible} minutesAgo={data.minutesAgo} pro={viewer.pro} hidden={hidden} />;
}

export default function SignalsPage() {
  return (
    <div className={`${container} py-6`}>
      <PageHeader
        path="/signals"
        title="Signals"
        sub="Polymarket positions where three or more top-ranked traders are on the same side. Open a row to see who is in the trade."
      />
      <Suspense fallback={<TableSkeleton />}>
        <Signals />
      </Suspense>
    </div>
  );
}
