/**
 * Homepage — fills the hero's opening-days highlight and the Visit section's
 * address, phone, email and opening hours from js/data/cafe-info.js (the
 * single source of café details).
 */
import { fillCafeDetails } from "../components/cafe-details.js";

["[data-hero-hours]", "#visit"].forEach((selector) => {
  const section = document.querySelector(selector);
  if (section) fillCafeDetails(section);
});
