import { loadPartial, normalisePath } from "../utils/helpers.js";

const MOBILE_QUERY = "(max-width: 960px)";

export async function loadNavbar() {
  const container = await loadPartial("navbar-container", "components/partials/navbar.html");
  if (!container) return;

  markActiveLink(container);
  initMobileMenu(container);
}

/**
 * Add aria-current="page" to navigation links matching the current URL,
 * including the "Reserve a Table" call-to-action buttons on the reservation page.
 */
function markActiveLink(root) {
  const current = normalisePath(window.location.pathname);

  root.querySelectorAll(".nav-links a, .nav-cta").forEach((link) => {
    if (normalisePath(new URL(link.href).pathname) === current) {
      link.setAttribute("aria-current", "page");
    }
  });
}

function initMobileMenu(root) {
  const toggle = root.querySelector("#navToggle");
  const menu = root.querySelector("#primaryMenu");
  const label = toggle?.querySelector("[data-nav-toggle-label]");
  if (!toggle || !menu) return;

  const mobileQuery = window.matchMedia(MOBILE_QUERY);

  const setOpen = (open, { returnFocus = false } = {}) => {
    menu.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (label) label.textContent = open ? "Close menu" : "Open menu";

    if (open) {
      menu.querySelector("a")?.focus();
    } else if (returnFocus) {
      toggle.focus();
    }
  };

  const isOpen = () => toggle.getAttribute("aria-expanded") === "true";

  toggle.addEventListener("click", () => setOpen(!isOpen()));

  // Close after choosing a destination (covers same-page anchors too).
  menu.addEventListener("click", (event) => {
    if (event.target.closest("a") && isOpen()) setOpen(false);
  });

  // Escape closes and returns focus to the toggle.
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen()) setOpen(false, { returnFocus: true });
  });

  // Click outside the header closes the menu.
  document.addEventListener("click", (event) => {
    if (isOpen() && !event.target.closest(".site-header")) setOpen(false);
  });

  // Reset state when moving up to the desktop layout.
  mobileQuery.addEventListener("change", (event) => {
    if (!event.matches && isOpen()) setOpen(false);
  });
}
