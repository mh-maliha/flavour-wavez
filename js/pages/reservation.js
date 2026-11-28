/**
 * Reservation page — form validation and the (demonstration) submission flow.
 *
 * - Validation runs on submit; after the first attempt (or once a field has
 *   been edited and left), fields re-validate as the visitor types.
 * - Submission goes through js/services/reservation-service.js, which is a
 *   demonstration stub for now. Nothing is stored in localStorage or
 *   sessionStorage; the request only lives in memory for the summary.
 */
import { RESERVATION_SETTINGS as SETTINGS } from "../data/reservation-settings.js";
import { submitReservationRequest } from "../services/reservation-service.js";
import { isBlank, isValidEmail, isValidPhone, isWholeNumber, countDigits } from "../utils/validation.js";
import {
  startOfDay, addDays, toISODate, parseISODate, timeToMinutes, formatMinutes, formatLongDate, weekdayName,
} from "../utils/date-utils.js";

const form = document.querySelector("[data-reservation-form]");

const dom = form && {
  formView: document.querySelector("[data-form-view]"),
  successView: document.querySelector("[data-success-view]"),
  summary: document.querySelector("[data-summary]"),
  errorSummary: document.querySelector("[data-error-summary]"),
  errorSummaryTitle: document.querySelector("[data-error-summary-title]"),
  errorSummaryList: document.querySelector("[data-error-summary-list]"),
  submit: form.querySelector("[data-submit]"),
  submitLabel: form.querySelector("[data-submit-label]"),
  status: form.querySelector("[data-form-status]"),
  failure: form.querySelector("[data-form-failure]"),
  dateHint: form.querySelector("[data-date-hint]"),
  timeHint: form.querySelector("[data-time-hint]"),
  guestsHint: form.querySelector("[data-guests-hint]"),
  notesCount: form.querySelector("[data-notes-count]"),
  hours: document.querySelector("[data-hours]"),
  largeGroupNote: document.querySelector("[data-large-group-note]"),
};

/** Field order = order of the error summary. */
const FIELDS = ["date", "time", "guests", "seating", "name", "email", "phone", "notes"];

const LABELS = {
  date: "Date",
  time: "Preferred time",
  guests: "Guests",
  seating: "Seating",
  name: "Name",
  email: "Email",
  phone: "Phone",
  notes: "Special requests",
};

const state = {
  attempted: false, // a submit has been attempted
  touched: new Set(), // fields edited and then left
  submitting: false,
};

/* --- Values --------------------------------------------------------------- */

function readValues() {
  const data = new FormData(form);
  return {
    date: String(data.get("date") ?? "").trim(),
    time: String(data.get("time") ?? "").trim(),
    guests: String(data.get("guests") ?? "").trim(),
    seating: String(data.get("seating") ?? ""),
    name: String(data.get("name") ?? "").trim().replace(/\s+/g, " "),
    email: String(data.get("email") ?? "").trim(),
    phone: String(data.get("phone") ?? "").trim(),
    notes: String(data.get("notes") ?? "").trim(),
  };
}

function hoursFor(date) {
  const hours = SETTINGS.openingHours[date.getDay()];
  if (!hours) return null;
  const open = timeToMinutes(hours.open);
  const close = timeToMinutes(hours.close);
  return { open, lastSeating: close - SETTINGS.lastSeatingMinutes, close };
}

/* --- Validation rules (return an error message, or "" when valid) --------- */

const RULES = {
  date({ date }) {
    if (isBlank(date)) return "Please choose a date for your visit.";
    const day = parseISODate(date);
    if (!day) return "Please enter a valid date.";
    const today = startOfDay();
    if (day < today) return "That date has passed. Please choose today or a later date.";
    if (day > addDays(today, SETTINGS.maxDaysAhead)) {
      return `We take requests up to ${SETTINGS.maxDaysAhead} days ahead. Please choose an earlier date.`;
    }
    return "";
  },

  time({ date, time }) {
    if (isBlank(time)) return "Please choose a preferred time.";
    const minutes = timeToMinutes(time);
    if (minutes === null) return "Please enter a valid time.";

    const day = parseISODate(date);
    if (!day || RULES.date({ date })) return ""; // can't check hours without a valid date
    const hours = hoursFor(day);
    if (!hours) return `We’re closed on ${weekdayName(day)}s. Please choose another day.`;
    if (minutes < hours.open || minutes > hours.lastSeating) {
      return `On ${weekdayName(day)}s we take requests between ${formatMinutes(hours.open)} and ${formatMinutes(hours.lastSeating)}.`;
    }
    const now = new Date();
    if (toISODate(day) === toISODate(now)) {
      const earliest = now.getHours() * 60 + now.getMinutes() + SETTINGS.minLeadMinutes;
      if (minutes < earliest) {
        return `For today, please choose a time at least ${SETTINGS.minLeadMinutes} minutes from now.`;
      }
    }
    return "";
  },

  guests({ guests }) {
    if (isBlank(guests)) return "Please tell us how many guests are coming.";
    if (!isWholeNumber(guests)) return "Please enter a whole number of guests.";
    const count = Number(guests);
    if (count < SETTINGS.minGuests) return `Please enter at least ${SETTINGS.minGuests} guest${SETTINGS.minGuests === 1 ? "" : "s"}.`;
    if (count > SETTINGS.maxGuests) return `For groups larger than ${SETTINGS.maxGuests}, please contact us directly.`;
    return "";
  },

  seating({ seating }) {
    return ["indoor", "outdoor", "no-preference"].includes(seating) ? "" : "Please choose a seating preference.";
  },

  name({ name }) {
    if (isBlank(name)) return "Please enter your full name.";
    if (name.length < 2) return "Please enter your full name.";
    if (name.length > SETTINGS.nameMaxLength) return `Please keep your name under ${SETTINGS.nameMaxLength} characters.`;
    return "";
  },

  email({ email }) {
    if (isBlank(email)) return "Please enter your email address.";
    if (!isValidEmail(email)) return "Please enter a valid email address, like name@example.com.";
    return "";
  },

  phone({ phone }) {
    if (isBlank(phone)) return "Please enter a phone number so we can reach you.";
    if (!/^\+?[\d\s().-]+$/.test(phone)) return "Please use only digits, spaces, brackets, dashes and an optional leading +.";
    const digits = countDigits(phone);
    if (!isValidPhone(phone)) {
      return digits < 7 ? "That phone number looks too short. Please include the full number." : "That phone number looks too long. Please check it.";
    }
    return "";
  },

  notes({ notes }) {
    if (notes.length > SETTINGS.notesMaxLength) {
      return `Please keep notes under ${SETTINGS.notesMaxLength} characters (currently ${notes.length}).`;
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

/* --- Error rendering ------------------------------------------------------ */

function controlsFor(field) {
  return [...form.elements].filter((el) => el.name === field);
}

function setFieldError(field, message) {
  const errorEl = form.querySelector(`[data-error-for="${field}"]`);
  errorEl.textContent = message;
  errorEl.hidden = !message;

  if (field === "seating") {
    form.querySelector('[data-choice-group="seating"]').setAttribute("aria-invalid", String(Boolean(message)));
    return;
  }
  controlsFor(field).forEach((control) => {
    if (message) control.setAttribute("aria-invalid", "true");
    else control.removeAttribute("aria-invalid");
  });
}

function renderErrors(errors, fields = FIELDS) {
  fields.forEach((field) => setFieldError(field, errors[field] ?? ""));
}

function showErrorSummary(errors) {
  const failing = FIELDS.filter((field) => errors[field]);
  dom.errorSummaryTitle.textContent =
    failing.length === 1 ? "Please check 1 field before sending" : `Please check ${failing.length} fields before sending`;
  dom.errorSummaryList.replaceChildren(
    ...failing.map((field) => {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.href = `#${controlsFor(field)[0].id || `res-${field}`}`;
      link.dataset.field = field;
      link.textContent = errors[field];
      li.append(link);
      return li;
    })
  );
  dom.errorSummary.hidden = false;
  dom.errorSummary.focus();
}

function hideErrorSummary() {
  dom.errorSummary.hidden = true;
  dom.errorSummaryList.replaceChildren();
}

/** Re-validate a field (and dependants) while the visitor corrects it. */
function revalidate(field) {
  const fields = field === "date" ? ["date", "time"] : [field];
  const { errors } = validate(fields);
  renderErrors(errors, fields);

  // Keep the summary in sync: drop it once everything is fixed.
  if (!dom.errorSummary.hidden) {
    const { errors: all } = validate();
    if (Object.keys(all).length === 0) hideErrorSummary();
  }
}

/* --- Dynamic hints -------------------------------------------------------- */

function updateTimeHint() {
  const day = parseISODate(form.elements.date.value);
  const timeInput = form.elements.time;
  if (!day || RULES.date({ date: form.elements.date.value })) {
    dom.timeHint.textContent = "Choose a date to see that day’s hours.";
    timeInput.removeAttribute("min");
    timeInput.removeAttribute("max");
    return;
  }
  const hours = hoursFor(day);
  if (!hours) {
    dom.timeHint.textContent = `Closed on ${weekdayName(day)}s.`;
    return;
  }
  dom.timeHint.textContent = `${weekdayName(day)}: requests between ${formatMinutes(hours.open)} and ${formatMinutes(hours.lastSeating)}.`;
  timeInput.min = SETTINGS.openingHours[day.getDay()].open;
  timeInput.max = `${String(Math.floor(hours.lastSeating / 60)).padStart(2, "0")}:${String(hours.lastSeating % 60).padStart(2, "0")}`;
}

function updateNotesCount() {
  dom.notesCount.textContent = `${form.elements.notes.value.length} / ${SETTINGS.notesMaxLength}`;
}

function renderHours() {
  const order = [1, 2, 3, 4, 5, 6, 0]; // Monday first
  const reference = startOfDay();
  dom.hours.replaceChildren(
    ...order.map((weekday) => {
      const hours = SETTINGS.openingHours[weekday];
      const date = addDays(reference, (weekday - reference.getDay() + 7) % 7);
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = weekdayName(date);
      dd.textContent = hours ? `${formatMinutes(timeToMinutes(hours.open))} – ${formatMinutes(timeToMinutes(hours.close))}` : "Closed";
      row.append(dt, dd);
      return row;
    })
  );
}

/** Apply configurable limits to the inputs and hint text. */
function applySettings() {
  const today = startOfDay();
  form.elements.date.min = toISODate(today);
  form.elements.date.max = toISODate(addDays(today, SETTINGS.maxDaysAhead));
  form.elements.guests.min = String(SETTINGS.minGuests);
  form.elements.guests.max = String(SETTINGS.maxGuests);
  form.elements.name.maxLength = SETTINGS.nameMaxLength;
  form.elements.notes.maxLength = SETTINGS.notesMaxLength;

  dom.dateHint.textContent = `Today or up to ${SETTINGS.maxDaysAhead} days ahead.`;
  dom.guestsHint.textContent = `${SETTINGS.minGuests} to ${SETTINGS.maxGuests} guests. For larger groups, please contact us.`;
  dom.largeGroupNote.textContent = `For more than ${SETTINGS.maxGuests} guests, please get in touch so we can plan together.`;
  form.querySelector("#res-notes-hint").textContent =
    `Up to ${SETTINGS.notesMaxLength} characters. We’ll do our best, but requests can’t be guaranteed.`;
  renderHours();
  updateNotesCount();
}

/* --- Submission ----------------------------------------------------------- */

function setBusy(busy) {
  state.submitting = busy;
  // aria-disabled (not disabled) keeps the button focusable while we work.
  dom.submit.setAttribute("aria-disabled", String(busy));
  dom.submit.toggleAttribute("aria-busy", busy);
  dom.submitLabel.textContent = busy ? "Preparing your request…" : "Submit Reservation Request";
  dom.status.textContent = busy ? "Preparing your reservation request…" : "";
}

function toRequest(values) {
  return { ...values, guests: Number(values.guests) };
}

function seatingLabel(value) {
  return form.querySelector(`input[name="seating"][value="${value}"]`)?.nextElementSibling.textContent ?? value;
}

function renderSummary(request) {
  const day = parseISODate(request.date);
  const rows = [
    [LABELS.date, formatLongDate(day)],
    [LABELS.time, formatMinutes(timeToMinutes(request.time))],
    [LABELS.guests, `${request.guests} ${request.guests === 1 ? "guest" : "guests"}`],
    [LABELS.seating, seatingLabel(request.seating)],
    [LABELS.name, request.name],
    [LABELS.email, request.email],
    [LABELS.phone, request.phone],
    [LABELS.notes, request.notes || "None"],
  ];
  dom.summary.replaceChildren(
    ...rows.map(([label, value]) => {
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value; // textContent: visitor input is never parsed as HTML
      row.append(dt, dd);
      return row;
    })
  );
}

function showSuccess(request) {
  renderSummary(request);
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
    renderErrors({});
    hideErrorSummary();
    updateTimeHint();
    updateNotesCount();
  }
  dom.successView.hidden = true;
  dom.formView.hidden = false;
  form.elements.date.focus();
}

async function onSubmit(event) {
  event.preventDefault();
  if (state.submitting) return; // duplicate submit while processing

  state.attempted = true;
  dom.failure.hidden = true;
  const { values, errors } = validate();
  renderErrors(errors);

  if (Object.keys(errors).length) {
    showErrorSummary(errors);
    return;
  }
  hideErrorSummary();

  setBusy(true);
  try {
    const request = toRequest(values);
    const result = await submitReservationRequest(request);
    showSuccess(request);
    // Lets other scripts (analytics, tests) observe submissions without personal data.
    document.dispatchEvent(new CustomEvent("reservation:request-prepared", { detail: { mode: result.mode } }));
  } catch (error) {
    console.error("Reservation request could not be prepared:", error);
    dom.failure.textContent = "Sorry, something went wrong preparing your request. Please try again, or contact the café directly.";
    dom.failure.hidden = false;
  } finally {
    setBusy(false);
  }
}

/* --- Events --------------------------------------------------------------- */

function fieldOf(target) {
  return FIELDS.includes(target.name) ? target.name : null;
}

function bindEvents() {
  form.addEventListener("submit", onSubmit);

  form.addEventListener("input", (event) => {
    const field = fieldOf(event.target);
    if (!field) return;
    if (field === "notes") updateNotesCount();
    if (field === "date") updateTimeHint();
    if (state.attempted || state.touched.has(field)) revalidate(field);
  });

  // Radios, date and time pickers fire "change" rather than "input" in some browsers.
  form.addEventListener("change", (event) => {
    const field = fieldOf(event.target);
    if (!field) return;
    if (field === "date") updateTimeHint();
    if (state.attempted || state.touched.has(field)) revalidate(field);
  });

  // Validate a field when leaving it, once the visitor has typed something.
  form.addEventListener("focusout", (event) => {
    const field = fieldOf(event.target);
    if (!field || field === "seating") return;
    if (!isBlank(event.target.value)) {
      state.touched.add(field);
      revalidate(field);
    }
  });

  // Error summary links move focus to the field, not just scroll.
  dom.errorSummary.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-field]");
    if (!link) return;
    event.preventDefault();
    const control = form.querySelector(`[name="${link.dataset.field}"]:checked`) ?? controlsFor(link.dataset.field)[0];
    control.focus({ preventScroll: true });
    control.scrollIntoView({ block: "center" });
  });

  dom.successView.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "edit") showForm();
    if (action === "new") showForm({ reset: true });
  });
}

/* --- Init ----------------------------------------------------------------- */

if (form) {
  applySettings();
  bindEvents();
  updateTimeHint();
  dom.submit.disabled = false; // the form only works with JavaScript
}
