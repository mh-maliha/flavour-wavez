/**
 * Menu page — category filters, live search, signature spotlight.
 *
 * Data comes from js/services/menu-service.js (sample data now, Firestore
 * later). State is mirrored to the URL (?category=coffee&q=latte) so filtered
 * views can be shared and survive a reload.
 */
import { getMenuItems, getMenuCategories, getSignatureItemId } from "../services/menu-service.js";
import { escapeHTML } from "../utils/helpers.js";

const ALL = "all";

const priceFormatter = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 0 });

const STAR_ICON =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true" focusable="false"><path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6-4.5-4.2 6.1-.7L12 3Z"/></svg>';

/* --- DOM ------------------------------------------------------------------ */

const dom = {
  section: document.querySelector("#menu"),
  input: document.querySelector("#menuSearch"),
  clear: document.querySelector("[data-search-clear]"),
  filters: document.querySelector("[data-menu-filters]"),
  status: document.querySelector("[data-menu-status]"),
  results: document.querySelector("[data-menu-results]"),
  empty: document.querySelector("[data-menu-empty]"),
  emptyTitle: document.querySelector("[data-menu-empty-title]"),
  emptyText: document.querySelector("[data-menu-empty-text]"),
  emptyClear: document.querySelector('[data-action="clear-search"]'),
  emptyShowAll: document.querySelector('[data-action="show-all"]'),
  signature: document.querySelector("[data-signature]"),
};

/* --- State ---------------------------------------------------------------- */

const state = {
  items: [],
  categories: [],
  category: ALL,
  query: "",
};

/* --- Pure helpers --------------------------------------------------------- */

/** Returns HTML: the ৳ sign is wrapped so it can use a font that includes the glyph. */
function formatPrice(amount) {
  return `<span class="currency">৳</span>${priceFormatter.format(amount)}`;
}

/** Lower-case and strip accents so "jalapeno" matches "jalapeño". */
function normalise(text) {
  return String(text).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function tokenize(query) {
  return normalise(query).trim().split(/\s+/).filter(Boolean);
}

/** Every search term must appear in the item's name or description. */
function matchesSearch(item, terms) {
  if (!terms.length) return true;
  const haystack = normalise(`${item.name} ${item.description}`);
  return terms.every((term) => haystack.includes(term));
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Escape text for HTML and wrap search-term matches in <mark>. */
function highlight(text, terms) {
  if (!terms.length) return escapeHTML(text);
  const pattern = new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "gi");
  return String(text)
    .split(pattern)
    .map((part, i) => (i % 2 ? `<mark>${escapeHTML(part)}</mark>` : escapeHTML(part)))
    .join("");
}

/** Responsive image attributes; adds sizing params for Unsplash URLs only. */
function imageAttributes(url, { width, height, sizes }) {
  if (!url.startsWith("https://images.unsplash.com/")) {
    return `src="${escapeHTML(url)}"`;
  }
  const at = (w) => `${url}?auto=format&fit=crop&w=${w}&h=${Math.round((w * height) / width)}&q=75`;
  return [
    `src="${escapeHTML(at(width))}"`,
    `srcset="${[400, 600, 800].map((w) => `${escapeHTML(at(w))} ${w}w`).join(", ")}"`,
    `sizes="${sizes}"`,
  ].join(" ");
}

function categoryLabel(id) {
  return state.categories.find((c) => c.id === id)?.label ?? id;
}

function pluralise(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/* --- Rendering ------------------------------------------------------------ */

function renderFilters() {
  const buttons = [{ id: ALL, label: "All" }, ...state.categories].map(
    ({ id, label }) => `
      <button type="button" class="filter-chip" data-category="${escapeHTML(id)}" aria-pressed="false">
        ${escapeHTML(label)}
        <span class="filter-count" data-count-for="${escapeHTML(id)}"></span>
      </button>`
  );
  dom.filters.innerHTML = buttons.join("");
}

function cardHTML(item, terms) {
  const classes = ["menu-card", "menu-item"];
  if (item.featured) classes.push("menu-item--featured");
  if (!item.available) classes.push("is-unavailable");

  const headingId = `item-${escapeHTML(item.id)}`;
  const image = item.image
    ? `<img ${imageAttributes(item.image, {
        width: 600,
        height: 450,
        sizes: "(max-width: 600px) 90vw, (max-width: 1100px) 45vw, 360px",
      })} width="600" height="450" loading="lazy" decoding="async" alt="${escapeHTML(item.imageAlt || item.name)}">`
    : "";

  const badge = item.featured
    ? `<span class="menu-item-badge">${STAR_ICON}Featured</span>`
    : "";

  const status = item.available
    ? `<p class="menu-item-status"><span class="status-dot" aria-hidden="true"></span>Available</p>`
    : `<p class="menu-item-status menu-item-status--off"><span class="status-dot" aria-hidden="true"></span>Currently unavailable</p>`;

  return `
    <li>
      <article class="${classes.join(" ")}" aria-labelledby="${headingId}">
        <div class="menu-card-media${item.image ? "" : " is-missing"}">
          ${image}
          ${badge}
        </div>
        <div class="menu-card-body">
          <p class="menu-card-category">${escapeHTML(categoryLabel(item.category))}</p>
          <div class="menu-item-heading">
            <h4 id="${headingId}" class="menu-item-name">${highlight(item.name, terms)}</h4>
            <p class="menu-item-price"><span class="visually-hidden">Price: </span>${formatPrice(item.price)}</p>
          </div>
          <p class="menu-card-desc">${highlight(item.description, terms)}</p>
          ${status}
        </div>
      </article>
    </li>`;
}

function groupHTML(category, items, terms) {
  return `
    <section class="menu-group" aria-labelledby="group-${escapeHTML(category.id)}">
      <header class="menu-group-header">
        <h3 id="group-${escapeHTML(category.id)}" class="menu-group-title">${escapeHTML(category.label)}</h3>
        <span class="menu-group-count">${pluralise(items.length, "item")}</span>
      </header>
      <ul class="menu-grid" role="list">
        ${items.map((item) => cardHTML(item, terms)).join("")}
      </ul>
    </section>`;
}

function render() {
  const terms = tokenize(state.query);
  const searchMatches = state.items.filter((item) => matchesSearch(item, terms));
  const visible =
    state.category === ALL
      ? searchMatches
      : searchMatches.filter((item) => item.category === state.category);

  // Filter buttons: pressed state + per-category counts for the current search.
  dom.filters.querySelectorAll("[data-category]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.category === state.category));
  });
  dom.filters.querySelectorAll("[data-count-for]").forEach((el) => {
    const id = el.dataset.countFor;
    const count = id === ALL ? searchMatches.length : searchMatches.filter((i) => i.category === id).length;
    el.innerHTML = `<span class="visually-hidden">, </span>${count}<span class="visually-hidden"> ${count === 1 ? "item" : "items"}</span>`;
    el.closest("button").classList.toggle("is-empty", count === 0);
  });

  // Grouped results, in category order.
  dom.results.innerHTML = state.categories
    .map((category) => {
      const items = visible.filter((item) => item.category === category.id);
      return items.length ? groupHTML(category, items, terms) : "";
    })
    .join("");

  renderStatus(visible.length);
  renderEmptyState(visible.length, searchMatches.length);

  dom.clear.hidden = state.query.length === 0;
  keepActiveChipVisible();
}

/** On narrow screens the chips scroll horizontally; keep the active one in view. */
function keepActiveChipVisible() {
  const row = dom.filters;
  if (row.scrollWidth <= row.clientWidth) return;
  const active = row.querySelector('[aria-pressed="true"]');
  if (!active) return;
  const rowBox = row.getBoundingClientRect();
  const chipBox = active.getBoundingClientRect();
  if (chipBox.left < rowBox.left || chipBox.right > rowBox.right) {
    const offset = chipBox.left - rowBox.left - (rowBox.width - chipBox.width) / 2;
    row.scrollTo({ left: row.scrollLeft + offset, behavior: "smooth" });
  }
}

function renderStatus(count) {
  const inCategory = state.category === ALL ? "" : ` in ${categoryLabel(state.category)}`;
  const query = state.query.trim();

  if (!count) {
    dom.status.textContent = "No items found";
  } else if (query) {
    dom.status.textContent = `${pluralise(count, "item")} matching “${query}”${inCategory}`;
  } else {
    dom.status.textContent = `Showing ${pluralise(count, "item")}${inCategory}`;
  }
}

function renderEmptyState(visibleCount, searchCount) {
  const isEmpty = visibleCount === 0;
  dom.empty.hidden = !isEmpty;
  if (!isEmpty) return;

  const query = state.query.trim();
  const label = categoryLabel(state.category);
  const elsewhere = state.category !== ALL && searchCount > 0;

  dom.emptyTitle.textContent = query ? `No matches for “${query}”` : `No ${label} items right now`;
  dom.emptyText.textContent = elsewhere
    ? `Nothing in ${label} matches, but we found ${pluralise(searchCount, "item")} in other categories.`
    : "Try a different word or check the spelling. You can also browse every category.";

  dom.emptyClear.hidden = !query;
  dom.emptyShowAll.hidden = state.category === ALL;
  dom.emptyShowAll.textContent = elsewhere ? "Search all categories" : "View all categories";
}

function renderSignature(item) {
  if (!item || !dom.signature) return;

  const image = item.image
    ? `<img ${imageAttributes(item.image, { width: 800, height: 600, sizes: "(max-width: 860px) 90vw, 45vw" })}
         width="800" height="600" loading="lazy" decoding="async" alt="${escapeHTML(item.imageAlt || item.name)}">`
    : "";
  const status = item.available ? "" : '<span class="signature-status">Currently unavailable</span>';

  dom.signature.innerHTML = `
    <div class="container">
      <div class="signature-card">
        <div class="signature-media${item.image ? "" : " is-missing"}">${image}</div>
        <div class="signature-content">
          <p class="eyebrow">House signature</p>
          <h2 class="signature-title">${escapeHTML(item.name)}</h2>
          <p class="signature-desc">${escapeHTML(item.description)}</p>
          <p class="signature-price"><span class="visually-hidden">Price: </span>${formatPrice(item.price)} ${status}</p>
          <button type="button" class="btn btn-light" data-signature-cta data-category="${escapeHTML(item.category)}">
            Explore ${escapeHTML(categoryLabel(item.category))}
          </button>
        </div>
      </div>
    </div>`;
  dom.signature.hidden = false;
}

/* --- State updates -------------------------------------------------------- */

function syncURL() {
  const url = new URL(window.location.href);
  url.searchParams.delete("category");
  url.searchParams.delete("q");
  if (state.category !== ALL) url.searchParams.set("category", state.category);
  if (state.query.trim()) url.searchParams.set("q", state.query.trim());
  window.history.replaceState(null, "", url);
}

/** If the user has scrolled past the top of the results, bring them back into view. */
function revealResults(behavior) {
  const top = dom.section.getBoundingClientRect().top;
  if (top < 0) dom.section.scrollIntoView({ block: "start", behavior });
}

function update({ category = state.category, query = state.query, scroll } = {}) {
  state.category = state.categories.some((c) => c.id === category) ? category : ALL;
  state.query = query;
  render();
  syncURL();
  if (scroll) revealResults(scroll);
}

function readInitialState() {
  const params = new URLSearchParams(window.location.search);
  return { category: params.get("category") || ALL, query: params.get("q") || "" };
}

/* --- Events --------------------------------------------------------------- */

function bindEvents() {
  dom.filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (button) update({ category: button.dataset.category, scroll: "smooth" });
  });

  dom.input.addEventListener("input", () => update({ query: dom.input.value, scroll: "instant" }));

  dom.input.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && dom.input.value) {
      event.preventDefault();
      clearSearch();
    }
  });

  // Search is live; on touch devices Enter just dismisses the on-screen keyboard.
  dom.input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && window.matchMedia("(pointer: coarse)").matches) dom.input.blur();
  });

  dom.clear.addEventListener("click", clearSearch);

  dom.empty.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "clear-search") clearSearch();
    if (action === "show-all") {
      update({ category: ALL });
      dom.filters.querySelector(`[data-category="${ALL}"]`)?.focus();
    }
  });

  dom.signature?.addEventListener("click", (event) => {
    const cta = event.target.closest("[data-signature-cta]");
    if (!cta) return;
    dom.input.value = "";
    update({ category: cta.dataset.category, query: "" });
    dom.section.scrollIntoView({ block: "start" });
    dom.filters.querySelector(`[data-category="${cta.dataset.category}"]`)?.focus({ preventScroll: true });
  });

  // Graceful fallback for images that fail to load. `error` doesn't bubble,
  // so listen in the capture phase on the containers (event delegation).
  const onImageError = (event) => {
    if (event.target.tagName !== "IMG") return;
    event.target.closest(".menu-card-media, .signature-media")?.classList.add("is-missing");
  };
  dom.results.addEventListener("error", onImageError, true);
  dom.signature?.addEventListener("error", onImageError, true);
}

function clearSearch() {
  dom.input.value = "";
  update({ query: "" });
  dom.input.focus();
}

/* --- Init ----------------------------------------------------------------- */

async function init() {
  if (!dom.section) return;

  try {
    const [items, categories, signatureId] = await Promise.all([
      getMenuItems(),
      getMenuCategories(),
      getSignatureItemId(),
    ]);
    state.items = items;
    state.categories = categories;

    renderFilters();
    renderSignature(items.find((item) => item.id === signatureId));
    bindEvents();

    const initial = readInitialState();
    dom.input.value = initial.query;
    update(initial);
    // Chip widths change once web fonts load; re-centre the active chip then.
    document.fonts?.ready.then(keepActiveChipVisible);
  } catch (error) {
    console.error("Menu could not be loaded:", error);
    dom.status.textContent = "Sorry, the menu could not be loaded. Please refresh the page or try again later.";
  }
}

init();
