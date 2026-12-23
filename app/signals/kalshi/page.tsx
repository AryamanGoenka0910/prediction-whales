import type { Metadata } from "next";
import { Suspense } from "react";
import { loadSignals } from "@/lib/signals";
import { gateSignals, getViewer } from "@/lib/plan";
import { SignalsTable } from "../../signals-table";
import { PageHeader, TableSkeleton, Unavailable, container } from "../../ui";

export const metadata: Metadata = { title: "Signals on Kalshi", description: "Polymarket whale signals you can also trade on Kalshi, with both prices side by side." };

async function KalshiSignals() {
  const [data, viewer] = await Promise.all([loadSignals(), getViewer()]);
  if (!data) return <Unavailable />;
  // gate first, so Free sees the same signals here as on the main tab
  const signals = gateSignals(data.signals, viewer.pro).visible.filter((s) => s.kalshi);
  const hidden = data.signals.filter((s) => s.kalshi).length - signals.length;
  return <SignalsTable signals={signals} minutesAgo={data.minutesAgo} pro={viewer.pro} hidden={hidden} kalshiOnly />;
}

export default function KalshiSignalsPage() {
  return (
    <div className={`${container} py-6`}>
      <PageHeader
        path="/signals/kalshi"
        title="Signals on Kalshi"
        sub="Whale signals from Polymarket that you can also trade on Kalshi. The blue tag is Kalshi's price for the same side; ≈ means the deadline or price source differs slightly."
      />
      <Suspense fallback={<TableSkeleton />}>
        <KalshiSignals />
      </Suspense>
    </div>
  );
}
