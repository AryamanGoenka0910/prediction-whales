"use server";

import { api } from "@/lib/signals";

export type WaitlistState = { ok: boolean; message: string } | null;

export async function joinWaitlist(_prev: WaitlistState, formData: FormData): Promise<WaitlistState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Enter a valid email address." };
  }
  try {
    await api("/api/waitlist", { email });
    return { ok: true, message: "You're on the list. We'll email you when Pro launches." };
  } catch {
    return { ok: false, message: "Could not save that just now. Try again in a minute." };
  }
}
