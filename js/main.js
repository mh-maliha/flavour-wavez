/**
 * Site-wide entry point (loaded as a module on every page).
 * Module scripts are deferred, so the DOM is already parsed here.
 */
import { loadNavbar } from "./components/navbar.js";
import { loadFooter } from "./components/footer.js";

Promise.all([loadNavbar(), loadFooter()]);
