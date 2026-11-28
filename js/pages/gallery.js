/**
 * Gallery page — category filters, editorial grid and an accessible lightbox.
 *
 * Data comes from js/services/gallery-service.js (sample data now, Firebase
 * later). The active category is mirrored to the URL (?category=moments).
 */
import { getGalleryImages, getGalleryCategories } from "../services/gallery-service.js";
import { escapeHTML, responsiveImageAttributes } from "../utils/helpers.js";

const ALL = "all";
const EAGER_COUNT = 6; // first images are likely above the fold
const SWIPE_THRESHOLD = 50; // px

const dom = {
  filters: document.querySelector("[data-gallery-filters]"),
  status: document.querySelector("[data-gallery-status]"),
  grid: document.querySelector("[data-gallery-grid]"),
  lightbox: document.querySelector("[data-lightbox]"),
  frame: document.querySelector("[data-lightbox-frame]"),
  title: document.querySelector("[data-lightbox-title]"),
  category: document.querySelector("[data-lightbox-category]"),
  counter: document.querySelector("[data-lightbox-counter]"),
  closeBtn: document.querySelector("[data-lightbox-close]"),
  prevBtn: document.querySelector("[data-lightbox-prev]"),
  nextBtn: document.querySelector("[data-lightbox-next]"),
};

const state = {
  images: [],
  categories: [],
  category: ALL,
  visible: [], // images currently shown, in grid order
  current: -1, // index into `visible` while the lightbox is open
  opener: null, // grid button that opened the lightbox
};

/* --- Helpers -------------------------------------------------------------- */

function categoryLabel(id) {
  return state.categories.find((c) => c.id === id)?.label ?? id;
}

function pluralise(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/**
 * Editorial rhythm: a large feature every nine photos, portraits span two
 * rows, and the occasional landscape spans two columns. Based on the position
 * within the *visible* list so filtered views keep the same rhythm.
 */
function layoutFor(image, index) {
  if (index % 9 === 0) return "large";
  if (image.orientation === "portrait") return "tall";
  if (index % 9 === 5) return "wide";
  return "standard";
}

/** Grid columns per breakpoint — keep in sync with css/gallery.css. */
const COLUMN_QUERIES = [
  [window.matchMedia("(max-width: 760px)"), 2],
  [window.matchMedia("(max-width: 1024px)"), 3],
];

function columnCount() {
  return COLUMN_QUERIES.find(([query]) => query.matches)?.[1] ?? 4;
}

const GRID_SIZES = {
  large: "(max-width: 760px) 92vw, (max-width: 1024px) 64vw, 50vw",
  wide: "(max-width: 760px) 92vw, (max-width: 1024px) 64vw, 50vw",
  tall: "(max-width: 760px) 46vw, (max-width: 1024px) 32vw, 25vw",
  standard: "(max-width: 760px) 46vw, (max-width: 1024px) 32vw, 25vw",
};

/* --- Rendering ------------------------------------------------------------ */

function renderFilters() {
  dom.filters.innerHTML = [{ id: ALL, label: "All" }, ...state.categories]
    .map(({ id, label }) => {
      const count = id === ALL ? state.images.length : state.images.filter((i) => i.category === id).length;
      return `
        <button type="button" class="filter-chip" data-category="${escapeHTML(id)}" aria-pressed="false">
          ${escapeHTML(label)}
          <span class="filter-count"><span class="visually-hidden">, </span>${count}<span class="visually-hidden"> photos</span></span>
        </button>`;
    })
    .join("");
}

function cellHTML(image, index) {
  const layout = layoutFor(image, index);
  const eager = index < EAGER_COUNT;
  const img = `<img ${responsiveImageAttributes(image.image, {
    width: 800,
    sizes: GRID_SIZES[layout],
    widths: [400, 600, 900, 1200],
  })} width="800" height="${image.orientation === "portrait" ? 1000 : 600}"
    loading="${eager ? "eager" : "lazy"}" decoding="async"${index === 0 ? ' fetchpriority="high"' : ""}
    alt="${escapeHTML(image.alt)}">`;

  return `
    <li class="gallery-cell">
      <button type="button" class="gallery-item" data-id="${escapeHTML(image.id)}" aria-haspopup="dialog">
        ${img}
        <span class="gallery-caption" aria-hidden="true">
          <span class="gallery-caption-title">${escapeHTML(image.title)}</span>
          <span class="gallery-caption-category">${escapeHTML(categoryLabel(image.category))}</span>
        </span>
        <span class="visually-hidden">. Open larger view</span>
      </button>
    </li>`;
}

function render() {
  state.visible =
    state.category === ALL ? state.images : state.images.filter((i) => i.category === state.category);

  dom.filters.querySelectorAll("[data-category]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.category === state.category));
  });

  dom.grid.innerHTML = state.visible.map(cellHTML).join("");
  applyLayout();

  // Images already in the cache may have loaded before listeners could see it.
  dom.grid.querySelectorAll("img").forEach((img) => {
    if (img.complete) markImage(img, img.naturalWidth > 0);
  });

  const where = state.category === ALL ? "" : ` in ${categoryLabel(state.category)}`;
  dom.status.textContent = `Showing ${pluralise(state.visible.length, "photo")}${where}`;
}

/** Cell shapes in grid units, and what to try when the preferred one doesn't fit. */
const SHAPES = { large: [2, 2], wide: [2, 1], tall: [1, 2], standard: [1, 1] };
const FALLBACKS = {
  large: ["large", "wide", "tall", "standard"],
  wide: ["wide", "standard"],
  tall: ["tall", "standard"],
  standard: ["standard"],
};

/**
 * Pack photos into `columns` columns:
 *  1. Each photo goes into the first empty cell (row-major), using its
 *     preferred shape or the next fallback that fits — so gaps can't open up
 *     mid-grid, and visual order always matches DOM/lightbox order.
 *  2. Cells left empty at the end are filled by growing a neighbouring photo
 *     right or down, never beyond 2:1 so photos aren't cropped into slivers.
 * Returns the rectangles and how many cells are still empty.
 */
function pack(preferences, columns) {
  const occupied = []; // occupied[row][col] = photo index
  const isFree = (r, c) => c >= 0 && c < columns && r >= 0 && !(occupied[r] && occupied[r][c] !== undefined);
  const fill = (rect, index) => {
    for (let r = rect.row; r < rect.row + rect.h; r++) {
      occupied[r] ??= [];
      for (let c = rect.col; c < rect.col + rect.w; c++) occupied[r][c] = index;
    }
  };
  const fits = (row, col, w, h) => {
    for (let r = row; r < row + h; r++) for (let c = col; c < col + w; c++) if (!isFree(r, c)) return false;
    return true;
  };

  const rects = preferences.map((preferred, index) => {
    let row = 0, col = 0;
    while (!isFree(row, col)) { col++; if (col >= columns) { col = 0; row++; } }
    const shape = FALLBACKS[preferred].find((name) => fits(row, col, ...SHAPES[name])) ?? "standard";
    const [w, h] = SHAPES[shape];
    const rect = { row, col, w, h };
    fill(rect, index);
    return rect;
  });

  const totalRows = occupied.length;
  const growInto = (r, c) => {
    const left = occupied[r]?.[c - 1];
    if (left !== undefined) {
      const rect = rects[left];
      const columnFree = Array.from({ length: rect.h }, (_, i) => isFree(rect.row + i, c)).every(Boolean);
      if (rect.col + rect.w === c && columnFree && (rect.w + 1) / rect.h <= 2) { rect.w++; fill(rect, left); return true; }
    }
    const above = occupied[r - 1]?.[c];
    if (above !== undefined) {
      const rect = rects[above];
      const rowFree = Array.from({ length: rect.w }, (_, i) => isFree(r, rect.col + i)).every(Boolean);
      if (rect.row + rect.h === r && rowFree && (rect.h + 1) / rect.w <= 2) { rect.h++; fill(rect, above); return true; }
    }
    return false;
  };
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < totalRows; r++) for (let c = 0; c < columns; c++) if (isFree(r, c) && growInto(r, c)) changed = true;
  }

  let holes = 0;
  for (let r = 0; r < totalRows; r++) for (let c = 0; c < columns; c++) if (isFree(r, c)) holes++;
  return { rects, holes };
}

/**
 * Lay out the visible photos with no holes. If the editorial preferences
 * don't pack cleanly, simplify feature cells one at a time from the end
 * (large → standard etc.) until they do. Re-run on breakpoint changes; it
 * only updates styles, so images don't reload.
 */
function applyLayout() {
  const columns = columnCount();
  const preferences = state.visible.map(layoutFor);

  let best = pack(preferences, columns);
  for (let i = preferences.length - 1; i >= 0 && best.holes > 0; i--) {
    if (preferences[i] === "standard") continue;
    preferences[i] = "standard";
    const attempt = pack(preferences, columns);
    if (attempt.holes < best.holes) best = attempt;
  }

  [...dom.grid.children].forEach((cell, i) => {
    const { row, col, w, h } = best.rects[i];
    cell.style.gridArea = `${row + 1} / ${col + 1} / span ${h} / span ${w}`;
    cell.className = `gallery-cell gallery-cell--${w > 1 && h > 1 ? "large" : w > 1 ? "wide" : h > 1 ? "tall" : "standard"}`;
    const img = cell.querySelector("img");
    if (img?.hasAttribute("sizes")) img.sizes = GRID_SIZES[w > 1 ? "large" : "standard"];
  });
}

function markImage(img, ok) {
  const button = img.closest(".gallery-item");
  if (!button) return;
  button.classList.toggle("is-loaded", ok);
  button.classList.toggle("is-missing", !ok);
}

/* --- Filters -------------------------------------------------------------- */

function setCategory(category) {
  state.category = state.categories.some((c) => c.id === category) ? category : ALL;
  render();

  const url = new URL(window.location.href);
  if (state.category === ALL) url.searchParams.delete("category");
  else url.searchParams.set("category", state.category);
  window.history.replaceState(null, "", url);
}

/* --- Lightbox ------------------------------------------------------------- */

function lockScroll(lock) {
  const root = document.documentElement;
  if (lock) {
    // Compensate for the disappearing scrollbar to avoid a layout jump.
    root.style.setProperty("--scrollbar-width", `${window.innerWidth - root.clientWidth}px`);
    root.classList.add("is-scroll-locked");
  } else {
    root.classList.remove("is-scroll-locked");
    root.style.removeProperty("--scrollbar-width");
  }
}

function lightboxImageHTML(image) {
  return `<img class="lightbox-image" ${responsiveImageAttributes(image.image, {
    width: 1600,
    sizes: "(max-width: 900px) 100vw, 80vw",
    widths: [800, 1200, 1600, 2000],
  })} decoding="async" alt="${escapeHTML(image.alt)}">
  <p class="lightbox-fallback" aria-hidden="true">Image unavailable</p>`;
}

function preload(image) {
  if (!image) return;
  const tmp = document.createElement("template");
  tmp.innerHTML = lightboxImageHTML(image);
  const img = tmp.content.querySelector("img");
  const preloader = new Image();
  preloader.sizes = img.sizes;
  preloader.srcset = img.srcset;
  preloader.src = img.getAttribute("src");
}

function show(index) {
  const total = state.visible.length;
  state.current = (index + total) % total;
  const image = state.visible[state.current];

  dom.frame.classList.add("is-loading");
  dom.frame.classList.remove("is-missing");
  dom.frame.innerHTML = lightboxImageHTML(image);

  const img = dom.frame.querySelector("img");
  const settle = (ok) => {
    if (!img.isConnected) return; // user already moved on
    dom.frame.classList.remove("is-loading");
    dom.frame.classList.toggle("is-missing", !ok);
  };
  img.addEventListener("load", () => settle(true));
  img.addEventListener("error", () => settle(false));
  if (img.complete) settle(img.naturalWidth > 0);

  dom.title.textContent = image.title;
  dom.category.textContent = categoryLabel(image.category);
  dom.counter.textContent = `${state.current + 1} of ${total}`;

  const single = total < 2;
  dom.prevBtn.hidden = single;
  dom.nextBtn.hidden = single;

  preload(state.visible[(state.current + 1) % total]);
  preload(state.visible[(state.current - 1 + total) % total]);
}

function openLightbox(button) {
  const index = state.visible.findIndex((i) => i.id === button.dataset.id);
  if (index < 0) return;
  state.opener = button;
  show(index);
  lockScroll(true);
  dom.lightbox.showModal();
  dom.closeBtn.focus();
}

function closeLightbox() {
  if (dom.lightbox.open) dom.lightbox.close(); // triggers the "close" handler
}

function onLightboxClosed() {
  lockScroll(false);
  dom.frame.replaceChildren();
  state.current = -1;
  const opener = state.opener?.isConnected
    ? state.opener
    : dom.grid.querySelector(`[data-id="${CSS.escape(state.opener?.dataset.id ?? "")}"]`);
  opener?.focus({ preventScroll: true });
  state.opener = null;
}

/** Keep Tab / Shift+Tab cycling through the lightbox controls. */
function trapFocus(event) {
  const focusable = [dom.closeBtn, dom.prevBtn, dom.nextBtn].filter((el) => !el.hidden);
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;

  if (!focusable.includes(active)) {
    event.preventDefault();
    first.focus();
  } else if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

/* --- Events --------------------------------------------------------------- */

function bindEvents() {
  dom.filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (button) setCategory(button.dataset.category);
  });

  dom.grid.addEventListener("click", (event) => {
    const button = event.target.closest(".gallery-item");
    if (button) openLightbox(button);
  });

  // Image load/error don't bubble — listen in the capture phase (delegation).
  dom.grid.addEventListener("load", (event) => event.target.tagName === "IMG" && markImage(event.target, true), true);
  dom.grid.addEventListener("error", (event) => event.target.tagName === "IMG" && markImage(event.target, false), true);

  dom.closeBtn.addEventListener("click", closeLightbox);
  dom.prevBtn.addEventListener("click", () => show(state.current - 1));
  dom.nextBtn.addEventListener("click", () => show(state.current + 1));

  dom.lightbox.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") { event.preventDefault(); show(state.current - 1); }
    else if (event.key === "ArrowRight") { event.preventDefault(); show(state.current + 1); }
    else if (event.key === "Tab") trapFocus(event);
    // Escape is handled natively by <dialog> and ends in the "close" event.
  });

  // Clicking the dark backdrop (anything that isn't the photo, caption or a control) closes.
  dom.lightbox.addEventListener("click", (event) => {
    if (!event.target.closest(".lightbox-image, .lightbox-caption, .lightbox-btn")) closeLightbox();
  });

  dom.lightbox.addEventListener("close", onLightboxClosed);

  COLUMN_QUERIES.forEach(([query]) => query.addEventListener("change", applyLayout));

  // Touch swipe left/right to navigate.
  let startX = null;
  dom.lightbox.addEventListener("touchstart", (event) => { startX = event.touches[0].clientX; }, { passive: true });
  dom.lightbox.addEventListener("touchend", (event) => {
    if (startX === null) return;
    const dx = event.changedTouches[0].clientX - startX;
    startX = null;
    if (Math.abs(dx) > SWIPE_THRESHOLD) show(state.current + (dx < 0 ? 1 : -1));
  });
}

/* --- Init ----------------------------------------------------------------- */

async function init() {
  if (!dom.grid) return;
  try {
    const [images, categories] = await Promise.all([getGalleryImages(), getGalleryCategories()]);
    state.images = images;
    state.categories = categories;

    renderFilters();
    bindEvents();
    setCategory(new URLSearchParams(window.location.search).get("category") || ALL);
  } catch (error) {
    console.error("Gallery could not be loaded:", error);
    dom.status.textContent = "Sorry, the gallery could not be loaded. Please refresh the page.";
  }
}

init();
