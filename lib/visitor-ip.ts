// Supabase limits sign-in attempts per IP address. Our server makes those calls, so without this every visitor would
// share one limit and a single bot could lock everyone out. Needs a secret key (sb_secret_…) and
// "Enable IP address forwarding" under Authentication → Rate Limits in Supabase.
// shortcut: trusts only the header the host sets itself (Vercel, else Cloudflare); add yours if you host elsewhere
export function forwardedIp(h: Headers): Record<string, string> {
  const ip = process.env.VERCEL ? h.get("x-vercel-forwarded-for") : h.get("cf-connecting-ip");
  return ip ? { "sb-forwarded-for": ip } : {};
}

// The key auth calls use: only a secret key may forward an IP. For auth calls only, never for reading data.
export const authKey = () =>
  process.env.SUPABASE_SERVICE_ROLE_KEY?.startsWith("sb_secret_") ? process.env.SUPABASE_SERVICE_ROLE_KEY : process.env.SUPABASE_ANON_KEY;
