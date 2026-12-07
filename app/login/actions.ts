"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  getPassword,
  issueSession,
  safeEqual,
  sessionCookieOptions,
  SESSION_COOKIE,
} from "../../lib/admin-auth";

function safeNext(raw: FormDataEntryValue | null): string {
  const value = typeof raw === "string" ? raw : "";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

export async function login(formData: FormData): Promise<void> {
  const next = safeNext(formData.get("next"));
  const password = getPassword();

  if (!password) redirect(next);

  const attempt =
    typeof formData.get("password") === "string"
      ? (formData.get("password") as string)
      : "";
  if (!safeEqual(attempt, password)) {
    const target = new URL("/login", "http://localhost");
    target.searchParams.set("next", next);
    target.searchParams.set("error", "1");
    redirect(target.pathname + target.search);
  }

  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "http";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const url = new URL(`${proto}://${host}`);

  const session = issueSession(password);
  const store = await cookies();
  store.set(
    SESSION_COOKIE,
    session.value,
    sessionCookieOptions(session.expiresAt, url),
  );

  redirect(next);
}
