import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "./env";

const PUBLIC_PATHS = ["/", "/sign-in", "/about"];
const SIGNED_IN_HOME = "/today";

function isPublic(pathname: string): boolean {
  // Invite links open before sign-in, so the page can explain what they are.
  return PUBLIC_PATHS.includes(pathname) || pathname.startsWith("/auth/") || pathname.startsWith("/join/") || pathname.startsWith("/plan/");
}

/** Refreshes the sign-in session cookie and sends people to the right place. */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const env = supabaseEnv();
  // Before Supabase is set up, only the public pages work.
  if (!env) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname } = request.nextUrl;

  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    const r = NextResponse.redirect(url);
    for (const c of response.cookies.getAll()) r.cookies.set(c);
    return r;
  };

  if (!signedIn && !isPublic(pathname)) return redirectTo("/sign-in");
  if (signedIn && (pathname === "/" || pathname === "/sign-in")) return redirectTo(SIGNED_IN_HOME);
  return response;
}
