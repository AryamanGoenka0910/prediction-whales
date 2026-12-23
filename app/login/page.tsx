import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { authEnabled, getViewer, safePath } from "@/lib/plan";
import { LoginForm } from "./login-form";
import { container } from "../ui";

export const metadata: Metadata = { title: "Sign in", description: "Sign in to manage your Prediction Whales account and alerts." };

async function Form({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const [{ user }, { next, error }] = await Promise.all([getViewer(), searchParams]);
  if (user) redirect(safePath(next, "/dashboard")); // already signed in
  return (
    <>
      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-no/40 bg-no/10 p-3 text-sm">
          That sign-in link didn&rsquo;t work. It may have expired or been used already. Request a new one below.
        </p>
      )}
      <LoginForm next={safePath(next)} />
    </>
  );
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  return (
    <div className={`${container} flex flex-1 justify-center py-16`}>
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1 text-sm text-dim">No password. We email you a link that signs you in.</p>
        <div className="mt-6">
          {authEnabled ? (
            <Suspense fallback={<div className="h-32" />}>
              <Form searchParams={searchParams} />
            </Suspense>
          ) : (
            <p className="rounded-lg border border-line bg-panel p-4 text-sm text-dim">
              Accounts aren&rsquo;t switched on for this server yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
