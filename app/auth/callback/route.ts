import { NextResponse, type NextRequest } from "next/server";
import { authEnabled, safePath, siteUrl, supabaseServer } from "@/lib/plan";

// Google, Telegram and password reset links land here with a one-time code; swap it for a session cookie
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const target = safePath(request.nextUrl.searchParams.get("next"), "/dashboard");

  // siteUrl(), not request.url: behind a proxy that one can say localhost
  if (authEnabled && code) {
    const { error } = await (await supabaseServer(true)).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(target, siteUrl()));
  }
  return NextResponse.redirect(new URL("/login?error=link", siteUrl()));
}
