/**
 * Shared helpers.
 *
 * Path strategy
 * -------------
 * SITE_ROOT is derived from this module's own URL (js/utils/helpers.js → ../../),
 * so it is correct whether a page lives at the root (index.html) or in a
 * sub-folder (pages/menu.html), and whether the site is hosted at a domain root
 * or under a sub-path (e.g. example.com/flavour-wavez/).
 */
export const SITE_ROOT = new URL("../../", import.meta.url);

/** Resolve a root-relative path ("pages/menu.html") to an absolute URL string. */
export function resolveFromRoot(path) {
  return new URL(path, SITE_ROOT).href;
}

/** True for paths that should be resolved against SITE_ROOT. */
function isRootRelative(value) {
  // Skip: absolute URLs/schemes (http:, mailto:, tel:), protocol-relative,
  // server-absolute ("/..."), fragments ("#...") and queries ("?...").
  return Boolean(value) && !/^(?:[a-z][a-z\d+.-]*:|\/|#|\?)/i.test(value);
}

/** Escape a value for safe insertion into HTML text or attribute content. */
export function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Build src/srcset/sizes attributes (as an HTML attribute string) for an image.
 * Unsplash URLs get resized variants; any other URL (e.g. Firebase Storage
 * later) is used as-is. Pass `height` to crop to a fixed aspect ratio.
 */
export function responsiveImageAttributes(url, { width, height, sizes, widths = [400, 600, 800] }) {
  if (!url.startsWith("https://images.unsplash.com/")) {
    return `src="${escapeHTML(url)}"`;
  }
  const at = (w) =>
    height
      ? `${url}?auto=format&fit=crop&w=${w}&h=${Math.round((w * height) / width)}&q=75`
      : `${url}?auto=format&w=${w}&q=75`;
  return [
    `src="${escapeHTML(at(width))}"`,
    `srcset="${widths.map((w) => `${escapeHTML(at(w))} ${w}w`).join(", ")}"`,
    `sizes="${escapeHTML(sizes)}"`,
  ].join(" ");
}

/** Normalise a pathname so "/" and "/index.html" compare as equal. */
export function normalisePath(pathname) {
  return pathname.replace(/\/index\.html$/, "/");
}

/**
 * Fetch an HTML partial, rewrite its root-relative links and inject it.
 *
 * @param {string} containerId  ID of the element to fill.
 * @param {string} partialPath  Root-relative path to the partial file.
 * @returns {Promise<HTMLElement|null>} The filled container, or null.
 */
export async function loadPartial(containerId, partialPath) {
  const container = document.getElementById(containerId);
  if (!container) return null;

  try {
    const response = await fetch(resolveFromRoot(partialPath));
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);

    const template = document.createElement("template");
    template.innerHTML = await response.text();

    template.content.querySelectorAll("[href], [src]").forEach((el) => {
      ["href", "src"].forEach((attr) => {
        const value = el.getAttribute(attr);
        if (isRootRelative(value)) el.setAttribute(attr, resolveFromRoot(value));
      });
    });

    container.replaceChildren(template.content);
    return container;
  } catch (error) {
    console.error(`Could not load partial "${partialPath}":`, error);
    renderPartialFallback(container);
    return null;
  }
}

/** Minimal fallback so the page stays navigable if a partial fails to load. */
function renderPartialFallback(container) {
  const p = document.createElement("p");
  p.className = "partial-error";

  const link = document.createElement("a");
  link.href = resolveFromRoot("index.html");
  link.textContent = "Flavour Wavez home";

  p.append("Part of this page could not be loaded. Return to ", link, ".");
  container.replaceChildren(p);
}
