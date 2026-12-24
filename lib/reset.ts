const HOUR_MS = 3600_000;
const EMAILED = new Set(["recovery", "otp", "magiclink"]);

// A new password needs an emailed reset link: this session must come from one, sent within the last hour. A browser
// left signed in is not enough. Checked again on saving, so a form left open past the hour can't be used.
export function mayResetPassword(amr: unknown, sentAt: string | undefined, now = Date.now()): boolean {
  const methods = Array.isArray(amr) ? amr.map((a) => (typeof a === "string" ? a : a?.method)) : [];
  const age = now - Date.parse(sentAt ?? "");
  return methods.some((m) => EMAILED.has(m)) && age < HOUR_MS; // NaN (never sent) compares false
}
