import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";

/**
 * Optimistischer Login-Check vor jeder Seite.
 * Die echte Prüfung passiert zusätzlich in jeder Seite / Server Action.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLogin = pathname === "/login";
  const valid = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  if (!valid && !isLogin) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (valid && isLogin) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Cron-Route hat eigenen Schutz (CRON_SECRET), statische Dateien brauchen keinen Login
  matcher: ["/((?!api/cron|_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
