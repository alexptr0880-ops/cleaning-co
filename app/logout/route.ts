import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "../../lib/admin-auth";

export function GET(request: NextRequest): NextResponse {
  const url = new URL("/login", request.url);
  const response = NextResponse.redirect(url);
  response.cookies.set(SESSION_COOKIE, "", {
    expires: new Date(0),
    httpOnly: true,
    secure: url.hostname !== "localhost" && url.hostname !== "127.0.0.1",
    sameSite: "lax",
    path: "/",
  });
  return response;
}
