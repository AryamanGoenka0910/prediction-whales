import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { authKey, forwardedIp } from "@/lib/visitor-ip";
import { mustAgree } from "@/lib/terms";

// Refreshes the Supabase session on each request so signed-in users stay signed in past the
// one-hour token, and sends accounts that haven't agreed to the current terms to /welcome (server actions
// too, since they post to a page). What each plan may see is still decided by pages via getViewer().
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY && authKey(); // used for auth calls only
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    global: { headers: forwardedIp(request.headers) },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
  // A revoked session clears itself (session_not_found); a deleted user's cookies are cleared here
  const { data, error } = await supabase.auth.getUser();
  if (error?.code === "user_not_found") await supabase.auth.signOut({ scope: "local" });
  const { pathname, search } = request.nextUrl;
  if (data.user && mustAgree(pathname, data.user.app_metadata)) {
    const to = NextResponse.redirect(new URL(`/welcome?next=${encodeURIComponent(pathname + search)}`, request.url), 303);
    response.cookies.getAll().forEach((c) => to.cookies.set(c)); // keep a session refreshed just above
    return to;
  }
  return response;
}

export const config = {
  // skip static files and the Stripe webhook (which signs its own requests)
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/stripe|.*\\.(?:svg|png|jpg|ico)$).*)"],
};
