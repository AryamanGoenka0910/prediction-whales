import type { Metadata } from "next";
import { ForgotForm } from "../auth-forms";
import { AuthPage } from "../auth-page";

export const metadata: Metadata = { title: "Reset your password", description: "Get a link to set a new password." };

export default function ForgotPasswordPage() {
  return <AuthPage title="Reset your password" sub="We email you a link to set a new one. It works for 1 hour."><ForgotForm siteKey={process.env.TURNSTILE_SITE_KEY} /></AuthPage>;
}
