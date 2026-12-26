const HOUR_MS = 3600_000;
const EMAILED = new Set(["recovery", "otp", "magiclink"]);

// A new password needs an emailed reset link: this session must come from one, sent within the last hour. A browser
// left signed in is not enough, nor is a session from a sign-up code: it must have started after the reset email was
// sent. Checked again on saving, so a form left open past the hour can't be used.
export function mayResetPassword(amr: unknown, sentAt: string | undefined, now = Date.now()): boolean {
  const sent = Date.parse(sentAt ?? "");
  const since = Array.isArray(amr) && amr.some((a) => EMAILED.has(a?.method) && (a.timestamp + 1) * 1000 > sent); // whole seconds
  return since && now - sent < HOUR_MS; // NaN (never sent) compares false
}
