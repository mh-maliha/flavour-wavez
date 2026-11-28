/**
 * Homepage — fills the Visit section's address, phone, email and opening
 * hours from js/data/cafe-info.js (the single source of café details).
 */
import { fillCafeDetails } from "../components/cafe-details.js";

const visit = document.querySelector("#visit");
if (visit) fillCafeDetails(visit);
