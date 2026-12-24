import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getViewer, safePath } from "@/lib/plan";
import { signOut } from "../auth-actions";
import { AgreeForm } from "../auth-forms";
import { AuthPage } from "../auth-page";

export const metadata: Metadata = { title: "Before you continue", description: "Agree to the terms to use your account." };

type Params = Promise<{ next?: string }>;

async function Form({ searchParams }: { searchParams: Params }) {
  const [{ user }, { next }] = await Promise.all([getViewer(), searchParams]);
  if (!user) redirect("/login");
  return (
    <>
      <AgreeForm next={safePath(next, "/dashboard")} />
      <form action={signOut} className="mt-4">
        <button type="submit" className="cursor-pointer text-sm text-dim underline-offset-4 hover:text-fg hover:underline">No thanks, sign me out</button>
      </form>
    </>
  );
}

export default function WelcomePage({ searchParams }: { searchParams: Params }) {
  return <AuthPage title="Before you continue" sub="Please read and agree to our terms. We ask again only if they change."><Form searchParams={searchParams} /></AuthPage>;
}
