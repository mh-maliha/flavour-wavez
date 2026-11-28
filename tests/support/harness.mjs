/**
 * Shared test harness: browser launch, page helpers and assertions.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
import { PROJECT_ROOT } from "./server.mjs";

export { PROJECT_ROOT };
export const OUTPUT_DIR = path.join(PROJECT_ROOT, "tests", "output");
export const WIDTHS = [360, 390, 768, 1024, 1280, 1440];

/** Locations tried when CHROME_PATH isn't set. */
const CHROME_CANDIDATES = {
  win32: [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  ],
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ],
  linux: ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"],
};

export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const found = (CHROME_CANDIDATES[process.platform] ?? []).find((p) => fs.existsSync(p));
  if (!found) {
    throw new Error("No Chrome/Chromium/Edge found. Set CHROME_PATH to your browser executable (see tests/README.md).");
  }
  return found;
}

export function launchBrowser() {
  return puppeteer.launch({ executablePath: findChrome(), headless: true });
}

/** Import a project module (e.g. "js/data/menu-data.js") from Node. */
export function importProjectModule(relativePath) {
  return import(pathToFileURL(path.join(PROJECT_ROOT, relativePath)).href);
}

export function readProjectFile(relativePath) {
  return fs.readFileSync(path.join(PROJECT_ROOT, relativePath), "utf8");
}

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Create the per-suite context passed to every suite.
 * @param {object} options
 * @param {import("puppeteer-core").Browser} options.browser
 * @param {string} options.baseUrl       Site root, e.g. http://127.0.0.1:5500
 * @param {string|null} options.subfolderUrl  Same site under a sub-path, or null to skip
 * @param {string} options.suiteName
 */
export function createContext({ browser, baseUrl, subfolderUrl, suiteName }) {
  const results = { passed: 0, failed: 0, failures: [] };
  const outDir = path.join(OUTPUT_DIR, suiteName);
  fs.mkdirSync(outDir, { recursive: true });

  function check(name, condition, detail = "") {
    const ok = Boolean(condition);
    if (ok) results.passed++;
    else {
      results.failed++;
      results.failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    }
    console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
  }

  /**
   * Open a page and record console errors/warnings, page errors, failed
   * requests and HTTP >= 400 responses in `errors`.
   */
  async function openPage(url, { width = 1280, height = 900, mobile = false, block, ignoreFailed } = {}) {
    const page = await browser.newPage();
    const errors = [];
    page.on("console", (m) => {
      if (["error", "warning"].includes(m.type())) errors.push(`console ${m.type()}: ${m.text()}`);
    });
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("requestfailed", (r) => {
      if (!ignoreFailed?.(r.url())) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`);
    });
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`);
    });
    if (block) {
      await page.setRequestInterception(true);
      page.on("request", (r) => (block(r.url()) ? r.abort() : r.continue()));
    }
    await page.setViewport({ width, height, isMobile: mobile, hasTouch: mobile });
    await page.goto(url, { waitUntil: "networkidle0", timeout: 60000 });
    return { page, errors };
  }

  return {
    browser,
    baseUrl,
    subfolderUrl,
    outDir,
    results,
    check,
    openPage,
    url: (p) => `${baseUrl}/${p}`,
    shot: (name) => path.join(outDir, name),
  };
}

/** Scroll through the page so lazy images load, then wait for all images. */
export async function loadAllImages(page, selector = "img") {
  await page.evaluate(async (sel) => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    await Promise.all(
      [...document.querySelectorAll(sel)].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))
    );
    window.scrollTo(0, 0);
  }, selector);
  await wait(400);
}

/** Shared check: page has no horizontal overflow. */
export async function horizontalOverflow(page) {
  return page.evaluate(() => ({
    docW: document.documentElement.scrollWidth,
    vw: document.documentElement.clientWidth,
  }));
}

/** Shared check: keyboard-operated mobile nav opens, then Escape closes it and returns focus. */
export async function mobileNavWorks(page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.focus("#navToggle");
  await page.keyboard.press("Enter");
  await wait(300);
  const opened = await page.evaluate(() => ({
    expanded: document.querySelector("#navToggle").getAttribute("aria-expanded"),
    label: document.querySelector("[data-nav-toggle-label]")?.textContent,
    display: getComputedStyle(document.querySelector("#primaryMenu")).display,
    focused: document.activeElement.textContent.trim(),
  }));
  await page.keyboard.press("Escape");
  await wait(100);
  const closed = await page.evaluate(() => ({
    expanded: document.querySelector("#navToggle").getAttribute("aria-expanded"),
    display: getComputedStyle(document.querySelector("#primaryMenu")).display,
    focused: document.activeElement.id,
  }));
  const ok =
    opened.expanded === "true" && opened.display === "flex" && opened.label === "Close menu" &&
    closed.expanded === "false" && closed.display === "none" && closed.focused === "navToggle";
  return { ok, detail: `open=${JSON.stringify(opened)} closed=${JSON.stringify(closed)}` };
}

/** Internal links (same origin) on the page, de-duplicated, without fragments. */
export async function internalLinks(page, origin) {
  const links = await page.$$eval("a[href]", (a) => a.map((x) => x.href.split("#")[0]));
  return [...new Set(links.filter((h) => h.startsWith(origin)))];
}
