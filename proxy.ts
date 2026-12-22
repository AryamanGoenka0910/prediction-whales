import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Refreshes the Supabase session on each request so signed-in users stay signed in past the
// one-hour token. Does no access control: pages decide what to show via getViewer().
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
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
  const { error } = await supabase.auth.getUser();
  if (error?.code === "user_not_found") await supabase.auth.signOut({ scope: "local" });
  return response;
}

export const config = {
  // skip static files and the Stripe webhook (which signs its own requests)
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/stripe|.*\\.(?:svg|png|jpg|ico)$).*)"],
};
