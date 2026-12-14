import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

const PROTECTED_PREFIXES = ["/journal", "/settings", "/reset-password/update"];
const AUTH_PAGES = ["/login", "/signup"];

function matches(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

// Refreshes the Supabase session cookie on every request and does the optimistic auth redirects.
// Pages and actions still check the user themselves; this is not the security boundary.
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([key, value]) => supabaseResponse.headers.set(key, value));
      },
    },
  });

  // Do not run code between createServerClient and getClaims(): getClaims refreshes the session.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;

  const redirectTo = (url: URL) => {
    const response = NextResponse.redirect(url);
    // Keep any refreshed session cookies on the redirect.
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };

  if (!signedIn && PROTECTED_PREFIXES.some((prefix) => matches(pathname, prefix))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/reset-password/update") {
      url.searchParams.set("next", `${pathname}${search}`);
    }
    return redirectTo(url);
  }

  if (signedIn && (pathname === "/" || AUTH_PAGES.some((prefix) => matches(pathname, prefix)))) {
    const url = request.nextUrl.clone();
    url.pathname = "/journal";
    url.search = "";
    return redirectTo(url);
  }

  return supabaseResponse;
}
