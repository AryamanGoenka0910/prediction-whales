import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getViewer, safePath } from "@/lib/plan";
import { SignUpForm } from "../auth-forms";
import { AuthPage } from "../auth-page";

export const metadata: Metadata = { title: "Create an account", description: "Create a free Prediction Whales account." };

type Params = Promise<{ next?: string }>;

async function Form({ searchParams }: { searchParams: Params }) {
  const [{ user }, { next }] = await Promise.all([getViewer(), searchParams]);
  if (user) redirect(safePath(next, "/dashboard"));
  return <SignUpForm siteKey={process.env.TURNSTILE_SITE_KEY} next={safePath(next, "/dashboard")} />;
}

export default function SignUpPage({ searchParams }: { searchParams: Params }) {
  return <AuthPage title="Create an account" sub="Free, for individuals. No card needed."><Form searchParams={searchParams} /></AuthPage>;
}
