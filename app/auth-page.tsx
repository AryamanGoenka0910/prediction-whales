import { Suspense } from "react";
import { authEnabled } from "@/lib/plan";
import { container } from "./ui";

// The narrow page every sign-in step shares
export function AuthPage({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className={`${container} flex flex-1 justify-center py-16`}>
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm text-dim">{sub}</p>}
        <div className="mt-6">
          {authEnabled
            ? <Suspense fallback={<div className="h-80" />}>{children}</Suspense>
            : <p className="rounded-lg border border-line bg-panel p-4 text-sm text-dim">Accounts aren&rsquo;t switched on for this server yet.</p>}
        </div>
      </div>
    </div>
  );
}
