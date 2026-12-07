import { NextRequest, NextResponse } from "next/server";
import {
  checkBasicAuth,
  getPassword,
  issueSession,
  readSession,
  sessionCookieOptions,
  shouldRenew,
  SESSION_COOKIE,
} from "./lib/admin-auth";

/**
 * Проверка входа для всего приложения.
 * GET без входа уводит на /login?next=<путь>, любой другой запрос без входа получает 401.
 */
export default function proxy(request: NextRequest): NextResponse {
  const url = new URL(request.url);

  // Страница входа и выхода сами управляют кукой.
  if (url.pathname === "/login" || url.pathname === "/logout") {
    return NextResponse.next();
  }

  const password = getPassword();
  // Пароля нет — страница сама ответит «закрыто: задай ADMIN_PASSWORD».
  if (!password) return NextResponse.next();

  const viaBasic = checkBasicAuth(
    request.headers.get("authorization"),
    password,
  );
  const session = readSession(
    request.cookies.get(SESSION_COOKIE)?.value,
    password,
  );

  if (viaBasic || session) {
    const response = NextResponse.next();
    if (!viaBasic && session && shouldRenew(session.expiresAt)) {
      const renewed = issueSession(password);
      response.cookies.set(
        SESSION_COOKIE,
        renewed.value,
        sessionCookieOptions(renewed.expiresAt, url),
      );
    }
    return response;
  }

  if (request.method === "GET" || request.method === "HEAD") {
    const login = new URL("/login", url);
    login.searchParams.set("next", url.pathname + url.search);
    return NextResponse.redirect(login);
  }

  return new NextResponse(null, { status: 401 });
}

export const config = {
  // Закрыта админка: остальное, включая витрину /, читается без входа.
  matcher: ["/admin", "/admin/:path*"],
};
