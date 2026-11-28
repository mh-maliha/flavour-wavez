import { loadPartial } from "../utils/helpers.js";
import { fillCafeDetails } from "./cafe-details.js";

export async function loadFooter() {
  const container = await loadPartial("footer-container", "components/partials/footer.html");
  if (!container) return;

  container.querySelectorAll("[data-current-year]").forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });

  fillCafeDetails(container);
}
