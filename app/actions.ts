"use server";

export type WaitlistState = { ok: boolean; message: string } | null;

export async function joinWaitlist(_prev: WaitlistState, formData: FormData): Promise<WaitlistState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Enter a valid email address." };
  }
  try {
    const res = await fetch(`${process.env.SIGNALS_API_URL ?? "http://localhost:8080"}/api/waitlist`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.SIGNALS_API_KEY ?? "" },
      body: JSON.stringify({ email }),
    });
    if (!res.ok) throw new Error(String(res.status));
    return { ok: true, message: "You're on the list. We'll email you when Pro launches." };
  } catch {
    return { ok: false, message: "Could not save that just now. Try again in a minute." };
  }
}
