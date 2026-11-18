import { NextResponse, type NextRequest } from "next/server";
import { authEnabled, safePath, supabaseServer } from "@/lib/plan";

// The magic link lands here with a one-time code; swap it for a session cookie
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const target = safePath(request.nextUrl.searchParams.get("next"));

  if (authEnabled && code) {
    const { error } = await (await supabaseServer()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(target, request.url));
  }
  return NextResponse.redirect(new URL("/login?error=link", request.url));
}
