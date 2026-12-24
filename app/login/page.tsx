import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getViewer, safePath } from "@/lib/plan";
import { SignInForm } from "../auth-forms";
import { AuthPage } from "../auth-page";

export const metadata: Metadata = { title: "Sign in", description: "Sign in to your Prediction Whales account." };

type Params = Promise<{ next?: string; error?: string }>;

async function Form({ searchParams }: { searchParams: Params }) {
  const [{ user }, { next, error }] = await Promise.all([getViewer(), searchParams]);
  if (user) redirect(safePath(next, "/dashboard")); // already signed in
  return (
    <>
      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-no/40 bg-no/10 p-3 text-sm">
          That didn&rsquo;t sign you in. The link may be old, already used, or opened in a different browser. If you were confirming your email, try signing in below.
        </p>
      )}
      <SignInForm siteKey={process.env.TURNSTILE_SITE_KEY} next={safePath(next, "/dashboard")} />
    </>
  );
}

export default function LoginPage({ searchParams }: { searchParams: Params }) {
  return <AuthPage title="Sign in"><Form searchParams={searchParams} /></AuthPage>;
}
