import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const DASHBOARDS = [
  { path: "/owner", roles: ["owner", "platform_owner"] },
  { path: "/teacher-dashboard", roles: ["teacher"] },
  { path: "/student-dashboard", roles: ["student"] },
];

const isAuthCookie = (name: string) =>
  name.startsWith("sb-") && name.includes("-auth-token");

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // API routes must handle their own authentication and role checks
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Fast path: no auth cookie means no network call
  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => isAuthCookie(c.name));

  if (!hasAuthCookie) {
    if (pathname === "/login") return NextResponse.next();
    return NextResponse.redirect(new URL("/login", request.url));
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: {
            name: string;
            value: string;
            options?: CookieOptions;
          }[]
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Redirect while keeping any refreshed session cookies
  const redirectTo = (target: string) => {
    const redirect = NextResponse.redirect(new URL(target, request.url));
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  // Temporary failure: don't log the user out
  if (
    authError &&
    (!authError.status || authError.status >= 500 || authError.status === 429)
  ) {
    if (pathname === "/login") return response;
    return new NextResponse("Couldn't verify your session. Please retry.", {
      status: 503,
    });
  }

  // Invalid session: clear stale cookies
  if (authError || !user) {
    const res =
      pathname === "/login"
        ? response
        : NextResponse.redirect(new URL("/login", request.url));

    request.cookies.getAll().forEach((c) => {
      if (isAuthCookie(c.name)) res.cookies.delete(c.name);
    });
    return res;
  }

  // app_metadata can only be changed from the server
  const role = String(user.app_metadata?.role || "").toLowerCase();
  const home =
    DASHBOARDS.find((d) => d.roles.includes(role))?.path ?? "/";

  if (pathname === "/login") return redirectTo(home);

  // Send teachers, students and owners from "/" to their own dashboard
  if (pathname === "/" && home !== "/") return redirectTo(home);

  // Block other roles' dashboards
  const area = DASHBOARDS.find(
    (d) => pathname === d.path || pathname.startsWith(d.path + "/")
  );
  if (area && !area.roles.includes(role)) return redirectTo(home);

  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sw.js|manifest.json|icon-.*\\.png|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
  ],
};
