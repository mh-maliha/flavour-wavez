/**
 * Minimal static file server for tests and local development.
 *
 * Serves the project root at "/" and ALSO under SUBFOLDER_PREFIX
 * (e.g. /subfolder-test/pages/menu.html), so tests can verify that the site
 * works when hosted from a sub-path, not just a domain root.
 *
 * Run directly for local development:  npm run serve   (default port 5500)
 */
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const SUBFOLDER_PREFIX = "/subfolder-test";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

async function handle(req, res) {
  let urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  if (urlPath === SUBFOLDER_PREFIX || urlPath.startsWith(`${SUBFOLDER_PREFIX}/`)) {
    urlPath = urlPath.slice(SUBFOLDER_PREFIX.length) || "/";
  }
  if (urlPath.endsWith("/")) urlPath += "index.html";

  const filePath = path.join(PROJECT_ROOT, urlPath);
  // Never serve anything outside the project root.
  if (!filePath.startsWith(PROJECT_ROOT + path.sep)) {
    res.writeHead(403).end("Forbidden");
    return;
  }

  try {
    const body = await fs.readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath).toLowerCase()] ?? "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
  }
}

/**
 * Start the server. Port 0 picks a free port.
 * @returns {Promise<{ url: string, close: () => Promise<void> }>}
 */
export function startServer(port = 0, host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      handle(req, res).catch(() => res.writeHead(500).end("Server error"));
    });
    server.on("error", reject);
    server.listen(port, host, () => {
      const { port: actual } = server.address();
      resolve({
        url: `http://${host}:${actual}`,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}

// `node tests/support/server.mjs [port]` → long-running dev server.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] ?? process.env.PORT ?? 5500);
  const { url } = await startServer(port);
  console.log(`Serving ${PROJECT_ROOT}`);
  console.log(`  Root:      ${url}/`);
  console.log(`  Subfolder: ${url}${SUBFOLDER_PREFIX}/`);
  console.log("Press Ctrl+C to stop.");
}
