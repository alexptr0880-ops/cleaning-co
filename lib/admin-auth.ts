import { createHmac, timingSafeEqual } from "node:crypto";

/** Долгота входа, дней. */
export const SESSION_DAYS = 90;
/** Заход в последние N дней продлевает вход ещё на SESSION_DAYS. */
export const RENEW_WINDOW_DAYS = 30;
export const SESSION_COOKIE = "sdc_admin";

export function getPassword(): string | null {
  const value = process.env.ADMIN_PASSWORD;
  return value && value.length > 0 ? value : null;
}

function sign(expiresAt: number, password: string): string {
  return createHmac("sha256", password).update(String(expiresAt)).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** Значение куки: срок + HMAC-SHA256 этого срока ключом ADMIN_PASSWORD. */
export function issueSession(
  password: string,
  now: number = Date.now(),
): { value: string; expiresAt: number } {
  const expiresAt = now + SESSION_DAYS * 24 * 60 * 60 * 1000;
  return { value: `${expiresAt}.${sign(expiresAt, password)}`, expiresAt };
}

export function readSession(
  value: string | null | undefined,
  password: string,
  now: number = Date.now(),
): { expiresAt: number } | null {
  if (!value) return null;
  const dot = value.indexOf(".");
  if (dot < 0) return null;
  const expiresAt = Number(value.slice(0, dot));
  if (!Number.isFinite(expiresAt)) return null;
  const expected = sign(expiresAt, password);
  const given = value.slice(dot + 1);
  if (given.length !== expected.length) return null;
  if (!safeEqual(given, expected)) return null;
  if (expiresAt <= now) return null;
  return { expiresAt };
}

export function shouldRenew(
  expiresAt: number,
  now: number = Date.now(),
): boolean {
  return expiresAt - now < RENEW_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}

/** HTTP basic auth с тем же паролем — для скриптов и тестов. */
export function checkBasicAuth(
  header: string | null | undefined,
  password: string,
): boolean {
  if (!header || !header.startsWith("Basic ")) return false;
  let decoded: string;
  try {
    decoded = Buffer.from(header.slice("Basic ".length), "base64").toString(
      "utf8",
    );
  } catch {
    return false;
  }
  const colon = decoded.indexOf(":");
  if (colon < 0) return false;
  return safeEqual(decoded.slice(colon + 1), password);
}

/** Secure везде, кроме localhost. */
export function isLocalHost(url: URL): boolean {
  return (
    url.hostname === "localhost" ||
    url.hostname === "127.0.0.1" ||
    url.hostname === "[::1]" ||
    url.hostname === "::1"
  );
}

export function sessionCookieOptions(
  expiresAt: number,
  url: URL,
): {
  expires: Date;
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: string;
} {
  return {
    expires: new Date(expiresAt),
    httpOnly: true,
    secure: !isLocalHost(url),
    sameSite: "lax",
    path: "/",
  };
}

export const CLOSED_MESSAGE = "закрыто: задай ADMIN_PASSWORD";
