import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import AdminBody from "../app/admin/body";
import proxy from "../proxy";

/** Пароль из .env.local, а когда файла нет — из переменной окружения. */
function adminPassword(): string {
  const file = path.join(process.cwd(), ".env.local");
  if (existsSync(file)) {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*ADMIN_PASSWORD\s*=\s*(.*?)\s*$/);
      if (match && match[1]) return match[1].replace(/^["']|["']$/g, "");
    }
  }
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  throw new Error("ADMIN_PASSWORD не задан ни в .env.local, ни в окружении");
}

/** Первое решение журнала: имя после знака ⚖️ в первом заголовке ##. */
function firstDecisionName(): string {
  const journal = readFileSync(
    path.join(process.cwd(), "docs", "journal.md"),
    "utf8",
  );
  const heading = journal
    .split(/\r?\n/)
    .find((line) => line.startsWith("## ") && line.includes("⚖️"));
  expect(heading, "в журнале нет ни одного решения").toBeTruthy();
  return heading!
    .split("·")[2]!
    .trim()
    .replace(/^⚖️\s*/, "");
}

const password = adminPassword();
process.env.ADMIN_PASSWORD = password;

it("/admin без входа уводит на /login, а basic auth показывает первое решение", () => {
  // 1. Без входа — GET уводит на /login с адресом возврата.
  const response = proxy(new NextRequest("http://localhost:3000/admin"));
  expect(response, "proxy не ответил").toBeTruthy();
  expect(response!.status).toBeGreaterThanOrEqual(300);
  expect(response!.status).toBeLessThan(400);

  const location = new URL(response!.headers.get("location") ?? "");
  expect(location.pathname).toBe("/login");
  expect(location.searchParams.get("next")).toBe("/admin");

  // 2. С паролем в basic auth — страница рисует список решений.
  const authorization = `Basic ${Buffer.from(`admin:${password}`).toString("base64")}`;
  const html = renderToStaticMarkup(
    <AdminBody authorization={authorization} cookie={null} />,
  );

  const block = html.match(
    /<ul[^>]*data-testid="decisions"[^>]*>[\s\S]*?<\/ul>/,
  );
  expect(block, 'список data-testid="decisions" не найден').not.toBeNull();
  expect(block![0]).toContain(firstDecisionName());
});
