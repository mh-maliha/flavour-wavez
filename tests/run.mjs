/**
 * Browser regression test runner.
 *
 *   node tests/run.mjs                 run every suite
 *   node tests/run.mjs menu gallery    run only the named suites
 *   BASE_URL=https://example.com/site node tests/run.mjs
 *                                      test an already-running/deployed site
 *                                      (subfolder checks are skipped)
 *
 * Exits with code 1 if any check fails, so it can gate CI.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { startServer, SUBFOLDER_PREFIX } from "./support/server.mjs";
import { createContext, launchBrowser, OUTPUT_DIR } from "./support/harness.mjs";

const SUITES_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "suites");
const available = fs
  .readdirSync(SUITES_DIR)
  .filter((f) => f.endsWith(".test.mjs"))
  .map((f) => f.replace(".test.mjs", ""))
  .sort();

const requested = process.argv.slice(2);
const unknown = requested.filter((name) => !available.includes(name));
if (unknown.length) {
  console.error(`Unknown suite(s): ${unknown.join(", ")}\nAvailable: ${available.join(", ")}`);
  process.exit(2);
}
const suites = requested.length ? requested : available;

let server = null;
let baseUrl = process.env.BASE_URL?.replace(/\/$/, "");
let subfolderUrl = null;
if (!baseUrl) {
  server = await startServer();
  baseUrl = server.url;
  subfolderUrl = `${server.url}${SUBFOLDER_PREFIX}`;
}

console.log(`Testing ${baseUrl}${subfolderUrl ? ` (subfolder: ${subfolderUrl})` : " (subfolder checks skipped)"}`);
console.log(`Screenshots: ${path.relative(process.cwd(), OUTPUT_DIR) || OUTPUT_DIR}\n`);

const browser = await launchBrowser();
const summary = [];

try {
  for (const name of suites) {
    console.log(`▶ ${name}`);
    const ctx = createContext({ browser, baseUrl, subfolderUrl, suiteName: name });
    const started = Date.now();
    try {
      const { default: run } = await import(pathToFileURL(path.join(SUITES_DIR, `${name}.test.mjs`)).href);
      await run(ctx);
    } catch (error) {
      ctx.check(`suite crashed: ${error.message}`, false);
      console.error(error);
    }
    // Close any pages a crashed suite left open.
    for (const page of (await browser.pages()).slice(1)) await page.close().catch(() => {});
    summary.push({ name, ...ctx.results, seconds: ((Date.now() - started) / 1000).toFixed(1) });
    console.log();
  }
} finally {
  await browser.close();
  await server?.close();
}

console.log("Summary");
for (const s of summary) {
  console.log(`  ${s.failed ? "✗" : "✓"} ${s.name.padEnd(16)} ${String(s.passed).padStart(3)} passed, ${s.failed} failed  (${s.seconds}s)`);
}
const failed = summary.flatMap((s) => s.failures.map((f) => `${s.name}: ${f}`));
const total = summary.reduce((n, s) => n + s.passed, 0);
if (failed.length) {
  console.log(`\n${failed.length} failing check(s):`);
  failed.forEach((f) => console.log(`  - ${f}`));
  process.exit(1);
}
console.log(`\nAll ${total} checks passed.`);
