import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { marked } from "marked";
import {
  checkBasicAuth,
  getPassword,
  readSession,
  SESSION_COOKIE,
  CLOSED_MESSAGE,
} from "../../lib/admin-auth";

type CheckStatus = {
  ok: boolean;
  at: string;
  durationMs: number;
  failed?: string[];
};

type Decision = {
  date: string;
  name: string;
  title: string;
  body: string;
};

function readDoc(name: string): string {
  // Путь статически ограничен папкой docs/, чтобы трассировка не тянула весь проект.
  return readFileSync(path.join(process.cwd(), "docs", name), "utf8");
}

function markdownToHtml(source: string): string {
  return marked.parse(source, { async: false }) as string;
}

function projectTitle(readme: string): string {
  const line = readme.split(/\r?\n/).find((item) => item.startsWith("# "));
  return line ? line.slice(2).trim() : "cleaning-co";
}

/** Заголовки журнала со знаком ⚖️: дата и постоянное имя. */
function decisionsOf(journal: string): Decision[] {
  return journal
    .split(/^## /m)
    .slice(1)
    .map((section) => {
      const newline = section.indexOf("\n");
      const header = newline < 0 ? section : section.slice(0, newline);
      const body = newline < 0 ? "" : section.slice(newline + 1);
      if (!header.includes("⚖️")) return null;
      const parts = header.split("·").map((part) => part.trim());
      return {
        date: parts[0] ?? "",
        name: (parts[2] ?? "").replace(/^⚖️\s*/, ""),
        title: parts.slice(3).join(" · "),
        body,
      };
    })
    .filter((item): item is Decision => item !== null);
}

function checkStatus(): CheckStatus | null {
  const file = path.join(process.cwd(), "check-status.json");
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as CheckStatus;
  } catch {
    return null;
  }
}

function readCookieValue(
  cookieHeader: string | null,
  name: string,
): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export default function AdminBody({
  authorization,
  cookie,
}: {
  authorization: string | null;
  cookie: string | null;
}) {
  const password = getPassword();

  if (!password) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16">
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900">
          {CLOSED_MESSAGE}
        </p>
      </main>
    );
  }

  const entered =
    checkBasicAuth(authorization, password) ||
    readSession(readCookieValue(cookie, SESSION_COOKIE), password) !== null;

  if (!entered) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16">
        <p className="text-zinc-600">
          Вход не выполнен.{" "}
          <a className="underline" href="/login?next=/admin">
            Войти
          </a>
        </p>
      </main>
    );
  }

  const readme = readDoc("README.md");
  const journal = readDoc("journal.md");
  const status = checkStatus();
  const commit = process.env.VERCEL_GIT_COMMIT_SHA ?? "local";
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "local";
  const decisions = decisionsOf(journal);

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-3xl font-semibold">{projectTitle(readme)}</h1>
        <a className="text-sm text-zinc-600 underline" href="/logout">
          выйти
        </a>
      </header>

      <dl className="mt-6 grid grid-cols-1 gap-x-6 gap-y-2 rounded-lg border border-zinc-200 p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-zinc-500">Проверка</dt>
          <dd data-testid="check-status">
            {status ? (
              <span className={status.ok ? "text-green-700" : "text-red-600"}>
                {status.ok ? "зелёный" : "красный"}
              </span>
            ) : (
              <span className="text-zinc-500">ещё не запускалась</span>
            )}
            {status && (
              <span className="text-zinc-500">
                {" "}
                · {(status.durationMs / 1000).toFixed(1)} c · {status.at}
                {status.failed && status.failed.length > 0
                  ? ` · ${status.failed.join(", ")}`
                  : ""}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-zinc-500">Коммит</dt>
          <dd data-testid="commit-sha">{commit}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Продакшен</dt>
          <dd data-testid="production-url">
            {production === "local" ? (
              "local"
            ) : (
              <a className="underline" href={`https://${production}`}>
                {production}
              </a>
            )}
          </dd>
        </div>
      </dl>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">Решения</h2>
        <ul data-testid="decisions" className="mt-3 flex flex-col gap-3">
          {decisions.map((decision) => (
            <li
              key={decision.name}
              className="rounded-lg border border-zinc-200 p-4"
            >
              <p className="text-sm text-zinc-500">{decision.date}</p>
              <p className="font-medium">
                ⚖️ {decision.name}
                {decision.title ? ` — ${decision.title}` : ""}
              </p>
              <div
                className="prose-sm mt-2 text-sm text-zinc-700"
                dangerouslySetInnerHTML={{
                  __html: markdownToHtml(decision.body),
                }}
              />
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">README</h2>
        <article
          className="mt-3"
          dangerouslySetInnerHTML={{ __html: markdownToHtml(readme) }}
        />
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">Журнал</h2>
        <article
          className="mt-3"
          dangerouslySetInnerHTML={{ __html: markdownToHtml(journal) }}
        />
      </section>
    </main>
  );
}
