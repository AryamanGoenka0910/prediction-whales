import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/plan";
import { mayResetPassword } from "@/lib/reset";
import { NewPasswordForm } from "../auth-forms";
import { AuthPage } from "../auth-page";

export const metadata: Metadata = { title: "Set a new password", description: "Choose a new password." };

async function Form() {
  await connection();
  const { auth } = await supabaseServer(true);
  const [{ data: session }, { data: { user }, error: down }] = await Promise.all([auth.getClaims(), auth.getUser()]);
  if (isAuthRetryableFetchError(down)) return <NewPasswordForm />; // Supabase is unreachable: saving checks again
  // the emailed link signs them in first; anyone else has to ask for one
  if (!user || !mayResetPassword(session?.claims.amr, user.recovery_sent_at)) redirect("/forgot-password");
  return <NewPasswordForm />;
}

export default function ResetPasswordPage() {
  return <AuthPage title="Set a new password"><Form /></AuthPage>;
}
