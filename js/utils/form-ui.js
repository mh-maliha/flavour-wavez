/**
 * Shared form UI helpers (reservation and contact forms).
 *
 * Expected markup per field:
 *   <input name="email" aria-describedby="… email-error">
 *   <p class="form-error" data-error-for="email" hidden></p>
 * Radio groups use a wrapper with data-choice-group="<field>".
 */

/** All form controls for a field name (radio groups return every radio). */
export function controlsFor(form, field) {
  return [...form.elements].filter((el) => el.name === field);
}

/** Show (or clear, with "") a field's error message and its aria-invalid state. */
export function setFieldError(form, field, message) {
  const errorEl = form.querySelector(`[data-error-for="${field}"]`);
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.hidden = !message;
  }

  const group = form.querySelector(`[data-choice-group="${field}"]`);
  if (group) {
    group.setAttribute("aria-invalid", String(Boolean(message)));
    return;
  }
  controlsFor(form, field).forEach((control) => {
    if (message) control.setAttribute("aria-invalid", "true");
    else control.removeAttribute("aria-invalid");
  });
}

/** Apply an { field: message } map to the given fields (missing = valid). */
export function renderFieldErrors(form, fields, errors) {
  fields.forEach((field) => setFieldError(form, field, errors[field] ?? ""));
}

/**
 * Fill and focus the error summary. `summary` = { root, title, list }.
 * Links point at each field; use bindErrorSummaryLinks() to move focus on click.
 */
export function showErrorSummary(summary, form, fields, errors) {
  const failing = fields.filter((field) => errors[field]);
  summary.title.textContent =
    failing.length === 1 ? "Please check 1 field before sending" : `Please check ${failing.length} fields before sending`;
  summary.list.replaceChildren(
    ...failing.map((field) => {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.href = `#${controlsFor(form, field)[0]?.id ?? ""}`;
      link.dataset.field = field;
      link.textContent = errors[field];
      li.append(link);
      return li;
    })
  );
  summary.root.hidden = false;
  summary.root.focus();
}

export function hideErrorSummary(summary) {
  summary.root.hidden = true;
  summary.list.replaceChildren();
}

/** Error-summary links move keyboard focus to the field, not just scroll to it. */
export function bindErrorSummaryLinks(summary, form) {
  summary.root.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-field]");
    if (!link) return;
    event.preventDefault();
    const field = link.dataset.field;
    const control = form.querySelector(`[name="${field}"]:checked`) ?? controlsFor(form, field)[0];
    control?.focus({ preventScroll: true });
    control?.scrollIntoView({ block: "center" });
  });
}

/**
 * Toggle a submit button's busy state. aria-disabled (not `disabled`) keeps the
 * button focusable; callers must also guard against re-entry.
 * `ui` = { button, label, status }, `text` = { idle, busy, status }.
 */
export function setSubmitBusy(ui, busy, text) {
  ui.button.setAttribute("aria-disabled", String(busy));
  ui.button.toggleAttribute("aria-busy", busy);
  ui.label.textContent = busy ? text.busy : text.idle;
  ui.status.textContent = busy ? text.status : "";
}

/** Render [label, value] pairs into a <dl> as text (never parsed as HTML). */
export function renderDefinitionList(dl, rows) {
  dl.replaceChildren(
    ...rows.map(([label, value]) => {
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value;
      row.append(dt, dd);
      return row;
    })
  );
}
