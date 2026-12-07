#!/usr/bin/env node
/**
 * Проверка проекта: форматтер → линтер → типы → тесты, в этом порядке.
 * Форматтер и линтер берут только файлы под git (git ls-files), чтобы кеши
 * сборщика не считались. Типы требуют сгенерированных типов раутов Next,
 * поэтому `next typegen` запускается внутри check перед шагом типов.
 * Результат (зелёный/красный и время) пишется в check-status.json — его
 * показывает страница /admin.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const statusFile = path.join(root, "check-status.json");
const startedAt = new Date();
const startedMs = Date.now();
const steps = [];

const PRETTIER_EXTENSIONS = new Set([
  ".cjs",
  ".css",
  ".htm",
  ".html",
  ".js",
  ".jsx",
  ".json",
  ".md",
  ".markdown",
  ".mjs",
  ".ts",
  ".tsx",
  ".yaml",
  ".yml",
]);
const LINT_EXTENSIONS = new Set([".cjs", ".js", ".jsx", ".mjs", ".ts", ".tsx"]);

/** Путь до бинарника пакета — так check не зависит от .cmd-шимов Windows. */
function binaryOf(packageName) {
  const manifest = path.join(root, "node_modules", packageName, "package.json");
  const parsed = JSON.parse(readFileSync(manifest, "utf8"));
  const entry =
    typeof parsed.bin === "string" ? parsed.bin : Object.values(parsed.bin)[0];
  return path.join(path.dirname(manifest), entry);
}

function trackedFiles() {
  const out = execFileSync("git", ["ls-files"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  return out.split(/\r?\n/).filter(Boolean);
}

function run(label, args) {
  const before = Date.now();
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    stdio: "inherit",
    env: process.env,
  });
  const ms = Date.now() - before;
  const ok = result.status === 0 && !result.error;
  steps.push({ label, ok, ms });
  process.stdout.write(
    `${ok ? "✓" : "✗"} ${label} (${(ms / 1000).toFixed(1)} c)\n`,
  );
  return ok;
}

function withFiles(files, label, makeArgs) {
  if (files.length === 0) {
    steps.push({ label, ok: true, ms: 0 });
    process.stdout.write(`✓ ${label} (нет файлов)\n`);
    return true;
  }
  return run(label, makeArgs(files));
}

const files = trackedFiles();
const prettierFiles = files.filter((file) =>
  PRETTIER_EXTENSIONS.has(path.extname(file).toLowerCase()),
);
const lintFiles = files.filter((file) =>
  LINT_EXTENSIONS.has(path.extname(file).toLowerCase()),
);

process.stdout.write(`check: ${files.length} файлов под git\n`);

const formatOk = withFiles(prettierFiles, "format", (list) => [
  binaryOf("prettier"),
  "--check",
  ...list,
]);
const lintOk = withFiles(lintFiles, "lint", (list) => [
  binaryOf("eslint"),
  // Сгенерированные файлы в игнорах ESLint: не варчим, что они игнорированы.
  "--no-warn-ignored",
  ...list,
]);

const typegenOk = run("typegen", [binaryOf("next"), "typegen"]);
const typesOk = run("types", [binaryOf("typescript"), "--noEmit"]);
const testsOk = run("tests", [binaryOf("vitest"), "run", "--reporter=dot"]);

const ok = formatOk && lintOk && typegenOk && typesOk && testsOk;
const durationMs = Date.now() - startedMs;

writeFileSync(
  statusFile,
  `${JSON.stringify(
    {
      ok,
      result: ok ? "green" : "red",
      at: startedAt.toISOString(),
      durationMs,
      failed: steps.filter((step) => !step.ok).map((step) => step.label),
    },
    null,
    2,
  )}\n`,
  "utf8",
);

const verdict = ok ? "\x1b[32mзелёный\x1b[0m" : "\x1b[31mкрасный\x1b[0m";
process.stdout.write(
  `${verdict} · check ${(durationMs / 1000).toFixed(1)} c · ${startedAt.toISOString()}\n`,
);

process.exit(ok ? 0 : 1);
