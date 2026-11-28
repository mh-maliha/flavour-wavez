/**
 * Contact page — café details, map/directions placeholders, and the
 * (demonstration) contact form.
 *
 * Nothing is stored in localStorage/sessionStorage and nothing is sent over
 * the network; the message only lives in memory for the summary.
 */
import { CAFE_INFO } from "../data/cafe-info.js";
import { CONTACT_LIMITS } from "../data/contact-settings.js";
import { fillCafeDetails } from "../components/cafe-details.js";
import { submitContactMessage } from "../services/contact-service.js";
import { isBlank, isValidEmail } from "../utils/validation.js";
import {
  renderFieldErrors, showErrorSummary, hideErrorSummary, bindErrorSummaryLinks, setSubmitBusy, renderDefinitionList,
} from "../utils/form-ui.js";


const FIELDS = ["name", "email", "subject", "message"];
const LABELS = { name: "Name", email: "Email", subject: "Subject", message: "Message" };

const form = document.querySelector("[data-contact-form]");

const dom = form && {
  main: document.querySelector("main"),
  formView: document.querySelector("[data-form-view]"),
  successView: document.querySelector("[data-success-view]"),
  summary: document.querySelector("[data-summary]"),
  errorSummary: {
    root: document.querySelector("[data-error-summary]"),
    title: document.querySelector("[data-error-summary-title]"),
    list: document.querySelector("[data-error-summary-list]"),
  },
  submitUI: {
    button: form.querySelector("[data-submit]"),
    label: form.querySelector("[data-submit-label]"),
    status: form.querySelector("[data-form-status]"),
  },
  failure: form.querySelector("[data-form-failure]"),
  count: form.querySelector("[data-message-count]"),
  directions: document.querySelector("[data-directions]"),
  directionsNote: document.querySelector("[data-directions-note]"),
  map: document.querySelector("[data-map]"),
};

const state = { attempted: false, touched: new Set(), submitting: false };

/* --- Validation ----------------------------------------------------------- */

function readValues() {
  const data = new FormData(form);
  return {
    name: String(data.get("name") ?? "").trim().replace(/\s+/g, " "),
    email: String(data.get("email") ?? "").trim(),
    subject: String(data.get("subject") ?? "").trim().replace(/\s+/g, " "),
    message: String(data.get("message") ?? "").trim(),
  };
}

const RULES = {
  name({ name }) {
    if (isBlank(name) || name.length < 2) return "Please enter your full name.";
    if (name.length > CONTACT_LIMITS.nameMax) return `Please keep your name under ${CONTACT_LIMITS.nameMax} characters.`;
    return "";
  },
  email({ email }) {
    if (isBlank(email)) return "Please enter your email address so we can reply.";
    if (!isValidEmail(email)) return "Please enter a valid email address, like name@example.com.";
    return "";
  },
  subject({ subject }) {
    if (isBlank(subject)) return "Please add a subject so we know what your message is about.";
    if (subject.length < CONTACT_LIMITS.subjectMin) return `Please use at least ${CONTACT_LIMITS.subjectMin} characters for the subject.`;
    if (subject.length > CONTACT_LIMITS.subjectMax) return `Please keep the subject under ${CONTACT_LIMITS.subjectMax} characters.`;
    return "";
  },
  message({ message }) {
    if (isBlank(message)) return "Please write your message.";
    if (message.length < CONTACT_LIMITS.messageMin) {
      return `Please add a little more detail (at least ${CONTACT_LIMITS.messageMin} characters).`;
    }
    if (message.length > CONTACT_LIMITS.messageMax) {
      return `Please keep your message under ${CONTACT_LIMITS.messageMax.toLocaleString("en-GB")} characters (currently ${message.length.toLocaleString("en-GB")}).`;
    }
    return "";
  },
};

function validate(fields = FIELDS) {
  const values = readValues();
  const errors = {};
  fields.forEach((field) => {
    const message = RULES[field](values);
    if (message) errors[field] = message;
  });
  return { values, errors };
}

function revalidate(field) {
  const { errors } = validate([field]);
  renderFieldErrors(form, [field], errors);
  if (!dom.errorSummary.root.hidden && Object.keys(validate().errors).length === 0) {
    hideErrorSummary(dom.errorSummary);
  }
}

function updateCount() {
  dom.count.textContent = `${form.elements.message.value.length} / ${CONTACT_LIMITS.messageMax}`;
}

/* --- Submission ----------------------------------------------------------- */

function setBusy(busy) {
  state.submitting = busy;
  setSubmitBusy(dom.submitUI, busy, { idle: "Send Message", busy: "Preparing your message…", status: "Preparing your message…" });
}

function showSuccess(message) {
  renderDefinitionList(dom.summary, FIELDS.map((field) => [LABELS[field], message[field]]));
  dom.formView.hidden = true;
  dom.successView.hidden = false;
  dom.successView.scrollIntoView({ block: "start" });
  dom.successView.focus({ preventScroll: true });
}

function showForm({ reset = false } = {}) {
  if (reset) {
    form.reset();
    state.attempted = false;
    state.touched.clear();
    renderFieldErrors(form, FIELDS, {});
    hideErrorSummary(dom.errorSummary);
    updateCount();
  }
  dom.successView.hidden = true;
  dom.formView.hidden = false;
  form.elements[reset ? "name" : "message"].focus();
}

async function onSubmit(event) {
  event.preventDefault();
  if (state.submitting) return; // duplicate submit while processing

  state.attempted = true;
  dom.failure.hidden = true;
  const { values, errors } = validate();
  renderFieldErrors(form, FIELDS, errors);

  if (Object.keys(errors).length) {
    showErrorSummary(dom.errorSummary, form, FIELDS, errors);
    return;
  }
  hideErrorSummary(dom.errorSummary);

  setBusy(true);
  try {
    const result = await submitContactMessage(values);
    showSuccess(values);
    // Lets other scripts (analytics, tests) observe submissions without personal data.
    document.dispatchEvent(new CustomEvent("contact:message-prepared", { detail: { mode: result.mode } }));
  } catch (error) {
    console.error("Contact message could not be prepared:", error);
    dom.failure.textContent = "Sorry, something went wrong preparing your message. Please try again, or contact the café directly.";
    dom.failure.hidden = false;
  } finally {
    setBusy(false);
  }
}

/* --- Map & directions (future integration) ------------------------------- */

function setUpLocation() {
  if (CAFE_INFO.directionsUrl) {
    const link = document.createElement("a");
    link.className = dom.directions.className;
    link.href = CAFE_INFO.directionsUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Get directions";
    link.setAttribute("aria-describedby", "directions-note");
    dom.directions.replaceWith(link);
    dom.directionsNote.textContent = "Opens in a new tab.";
  }

  if (CAFE_INFO.mapEmbedUrl) {
    const frame = document.createElement("iframe");
    frame.src = CAFE_INFO.mapEmbedUrl;
    frame.title = `Map showing the location of ${CAFE_INFO.name}`;
    frame.loading = "lazy";
    frame.referrerPolicy = "no-referrer-when-downgrade";
    dom.map.replaceChildren(frame);
  }
}

/* --- Events --------------------------------------------------------------- */

function bindEvents() {
  form.addEventListener("submit", onSubmit);

  form.addEventListener("input", (event) => {
    const field = event.target.name;
    if (!FIELDS.includes(field)) return;
    if (field === "message") updateCount();
    if (state.attempted || state.touched.has(field)) revalidate(field);
  });

  form.addEventListener("focusout", (event) => {
    const field = event.target.name;
    if (FIELDS.includes(field) && !isBlank(event.target.value)) {
      state.touched.add(field);
      revalidate(field);
    }
  });

  bindErrorSummaryLinks(dom.errorSummary, form);

  dom.successView.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "edit") showForm();
    if (action === "new") showForm({ reset: true });
  });
}

/* --- Init ----------------------------------------------------------------- */

if (form) {
  fillCafeDetails(dom.main);
  setUpLocation();
  form.elements.name.maxLength = CONTACT_LIMITS.nameMax;
  form.elements.subject.maxLength = CONTACT_LIMITS.subjectMax;
  form.elements.message.maxLength = CONTACT_LIMITS.messageMax;
  updateCount();
  bindEvents();
  dom.submitUI.button.disabled = false; // the form only works with JavaScript
}
