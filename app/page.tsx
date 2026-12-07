import Link from "next/link";
import { readFileSync } from "node:fs";
import path from "node:path";

function readReadme(): string {
  return readFileSync(path.join(process.cwd(), "docs/README.md"), "utf8");
}

function projectTitle(readme: string): string {
  const line = readme.split(/\r?\n/).find((item) => item.startsWith("# "));
  return line ? line.slice(2).trim() : "cleaning-co";
}

/** Первое предложение раздела «Что это». */
function whatIsIt(readme: string): string {
  const section = readme.match(
    /^## Что это\s*\r?\n+([\s\S]*?)(?=\r?\n## |\s*$)/m,
  );
  const text = (section?.[1] ?? "").replace(/\[|\]/g, "").trim();
  const sentence = text.split(/(?<=[.!?])\s+/)[0] ?? "";
  return sentence.trim();
}

export default function Home() {
  const readme = readReadme();

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-16">
      <h1 className="text-3xl font-semibold">{projectTitle(readme)}</h1>
      <p className="mt-3 text-lg leading-8 text-zinc-700">{whatIsIt(readme)}</p>
      <p className="mt-8">
        <Link className="underline" href="/admin">
          Админка
        </Link>
      </p>
    </main>
  );
}
