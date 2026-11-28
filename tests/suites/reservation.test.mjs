/**
 * Reservation page regression suite (Milestone 6): validation rules, error
 * reporting, the demonstration submission flow, accessibility, layout and
 * subfolder hosting.
 */
import { WIDTHS, wait, loadAllImages, horizontalOverflow, mobileNavWorks, internalLinks, importProjectModule } from "../support/harness.mjs";

const VALID = {
  daysAhead: 7,
  time: "12:00", // inside every day's placeholder hours
  guests: "4",
  seating: "outdoor",
  name: "Test Guest",
  email: "guest@example.com",
  phone: "+880 1712 345678",
  notes: "Window seat if possible, please.",
};

/** ISO date `days` from today in the page's local time zone. */
const isoInDays = (page, days) =>
  page.evaluate((d) => {
    const t = new Date();
    const x = new Date(t.getFullYear(), t.getMonth(), t.getDate() + d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  }, days);

/** Set a field the way the browser would after user input (fires input + change). */
async function setField(page, name, value) {
  await page.evaluate(
    ({ name, value }) => {
      const form = document.querySelector("[data-reservation-form]");
      if (name === "seating") {
        form.querySelector(`input[name="seating"][value="${value}"]`).click();
        return;
      }
      const el = form.elements[name];
      el.value = value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    },
    { name, value }
  );
}

async function fillValid(page, overrides = {}) {
  const v = { ...VALID, ...overrides };
  await setField(page, "date", v.date ?? (await isoInDays(page, v.daysAhead)));
  for (const field of ["time", "guests", "seating", "name", "email", "phone", "notes"]) await setField(page, field, v[field]);
}

const errorsShown = (page) =>
  page.$$eval("[data-error-for]", (els) => Object.fromEntries(els.filter((e) => !e.hidden).map((e) => [e.dataset.errorFor, e.textContent])));

const submit = async (page) => {
  await page.click("[data-submit]");
  await wait(150);
};

export default async function run({ check, openPage, url, shot, baseUrl, subfolderUrl }) {
  const PAGE = url("pages/reservation.html");
  const { RESERVATION_SETTINGS: S } = await importProjectModule("js/data/reservation-settings.js");

  /* ---------- Structure & accessibility basics ---------- */
  {
    const { page, errors } = await openPage(PAGE);
    await loadAllImages(page);
    const s = await page.evaluate(() => {
      const form = document.querySelector("[data-reservation-form]");
      const controls = [...form.querySelectorAll("input, textarea, select")];
      const levels = [...document.querySelectorAll("main h1, main h2, main h3")].filter((h) => !h.closest("[hidden]")).map((h) => Number(h.tagName[1]));
      return {
        h1: document.querySelector("h1").textContent.replace(/\s+/g, " ").trim(),
        eyebrow: document.querySelector(".res-hero .eyebrow").textContent.trim(),
        current: [...document.querySelectorAll('[aria-current="page"]')].map((a) => `${a.textContent.trim()}${a.classList.contains("btn") ? " (btn)" : ""}`),
        unlabelled: controls.filter((c) => c.type !== "radio" && c.labels.length === 0).map((c) => c.name),
        radiosLabelled: [...form.querySelectorAll('input[type="radio"]')].every((r) => r.labels.length === 1) && !!form.querySelector('[data-choice-group="seating"]').closest("fieldset").querySelector("legend"),
        requiredAttr: ["date", "time", "guests", "name", "email", "phone"].every((n) => form.elements[n].required),
        types: Object.fromEntries(["date", "time", "guests", "email", "phone"].map((n) => [n, form.elements[n].type])),
        autocomplete: ["name", "email", "phone"].map((n) => form.elements[n].autocomplete),
        describedBy: ["date", "time", "guests", "name", "email", "phone", "notes"].every((n) => (form.elements[n].getAttribute("aria-describedby") || "").includes(`res-${n}-error`)),
        skipped: levels.some((l, i) => i > 0 && l - levels[i - 1] > 1),
        submitText: document.querySelector("[data-submit]").textContent.replace(/\s+/g, " ").trim(),
        submitEnabled: !document.querySelector("[data-submit]").disabled,
        demoNotice: !!document.querySelector(".res-demo-notice .badge"),
        hoursRows: [...document.querySelectorAll(".res-hours > div")].map((r) => r.querySelector("dd").textContent),
        dateMin: form.elements.date.min,
        guestsMax: form.elements.guests.max,
        footer: !!document.querySelector(".site-footer"),
      };
    });
    check("hero eyebrow and heading", s.eyebrow.toLowerCase() === "make it a moment" && s.h1 === "A table is waiting for you.", s.h1);
    check("navbar: Reserve a Table CTA marked current (no text link)", s.current.length > 0 && s.current.every((c) => c === "Reserve a Table (btn)"), s.current.join(", "));
    check("footer loaded", s.footer);
    check("every field has an associated label", s.unlabelled.length === 0 && s.radiosLabelled, s.unlabelled.join());
    check("required fields carry the required attribute", s.requiredAttr);
    check("appropriate input types", JSON.stringify(s.types) === JSON.stringify({ date: "date", time: "time", guests: "number", email: "email", phone: "tel" }), JSON.stringify(s.types));
    check("autocomplete hints on contact fields", s.autocomplete.join() === "name,email,tel", s.autocomplete.join());
    check("fields reference their error messages (aria-describedby)", s.describedBy);
    check("heading levels never skip", !s.skipped);
    check("submit button text and enabled by JS", s.submitText === "Submit Reservation Request" && s.submitEnabled, s.submitText);
    check("demonstration clearly labelled before submitting", s.demoNotice);
    const fmt = (t) => t.replace(/^0/, "");
    const expectedHours = [1, 2, 3, 4, 5, 6, 0].map((d) => (S.openingHours[d] ? `${fmt(S.openingHours[d].open)} – ${fmt(S.openingHours[d].close)}` : "Closed"));
    check("opening hours rendered from cafe-info (Mon–Sun)", JSON.stringify(s.hoursRows) === JSON.stringify(expectedHours), s.hoursRows.join(", "));
    check("date min is today; guest max from settings", s.dateMin === (await isoInDays(page, 0)) && s.guestsMax === String(S.maxGuests), `${s.dateMin}, max ${s.guestsMax}`);

    const contrast = await page.evaluate(() => {
      const lum = (c) => {
        const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
      const input = document.querySelector("#res-name");
      const error = document.querySelector("#res-name-error");
      const css = getComputedStyle(document.documentElement);
      return {
        border: ratio(getComputedStyle(input).borderTopColor, "rgb(255, 255, 255)"),
        error: ratio(getComputedStyle(error).color, "rgb(255, 255, 255)"),
        errorOnTint: ratio(css.getPropertyValue("--color-error").trim().replace(/^#(..)(..)(..)$/, (_, r, g, b) => `rgb(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)})`), "rgb(251, 237, 234)"),
      };
    });
    check("input borders ≥ 3:1 and error text ≥ 4.5:1", contrast.border >= 3 && contrast.error >= 4.5 && contrast.errorOnTint >= 4.5,
      Object.entries(contrast).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(", "));
    check("no console/network errors on load", errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Validation ---------- */
  {
    const { page, errors } = await openPage(PAGE);

    // 1. Empty submission
    await submit(page);
    let shown = await errorsShown(page);
    const required = ["date", "time", "guests", "name", "email", "phone"];
    check("empty submit: errors for every required field", required.every((f) => shown[f]) && !shown.notes && !shown.seating, Object.keys(shown).join(","));
    const summary = await page.evaluate(() => ({
      visible: !document.querySelector("[data-error-summary]").hidden,
      focused: document.activeElement === document.querySelector("[data-error-summary]"),
      role: document.querySelector("[data-error-summary]").getAttribute("role"),
      items: document.querySelectorAll("[data-error-summary-list] li").length,
      title: document.querySelector("[data-error-summary-title]").textContent,
      invalid: [...document.querySelectorAll('[aria-invalid="true"]')].map((e) => e.name).filter(Boolean),
    }));
    check("empty submit: error summary shown, focused and announced (role=alert)", summary.visible && summary.focused && summary.role === "alert" && summary.items === required.length, summary.title);
    check("empty submit: invalid fields marked aria-invalid", required.every((f) => summary.invalid.includes(f)), summary.invalid.join());
    await page.screenshot({ path: shot("errors-1280.png"), fullPage: true });
    await page.click('[data-error-summary-list] a[data-field="email"]');
    await wait(150);
    check("error summary link moves focus to the field", (await page.evaluate(() => document.activeElement.id)) === "res-email");

    // Live re-validation after the first attempt
    await setField(page, "email", "guest@example.com");
    await wait(50);
    shown = await errorsShown(page);
    check("fixing a field clears its error without resubmitting", !shown.email && (await page.$eval("#res-email", (e) => !e.hasAttribute("aria-invalid"))));

    // 2. Invalid email
    for (const bad of ["name@", "name.example.com", "name@example", "two words@example.com"]) {
      await setField(page, "email", bad);
      shown = await errorsShown(page);
      check(`invalid email rejected: "${bad}"`, /valid email/.test(shown.email ?? ""), shown.email);
    }

    // 3. Invalid phone
    const phoneCases = [["abc123", /only digits/], ["12345", /too short/], ["+880 1712 345678 1234567", /too long/], ["12+34567890", /only digits/]];
    for (const [bad, pattern] of phoneCases) {
      await setField(page, "phone", bad);
      shown = await errorsShown(page);
      check(`invalid phone rejected: "${bad}"`, pattern.test(shown.phone ?? ""), shown.phone);
    }
    for (const good of ["+880 1712 345678", "01712-345678", "(02) 9876 5432"]) {
      await setField(page, "phone", good);
      check(`valid phone accepted: "${good}"`, !(await errorsShown(page)).phone);
    }

    // 4. Dates
    await setField(page, "date", await isoInDays(page, -1));
    shown = await errorsShown(page);
    check("past date rejected", /has passed/.test(shown.date ?? ""), shown.date);
    await setField(page, "date", await isoInDays(page, S.maxDaysAhead + 1));
    shown = await errorsShown(page);
    check(`date beyond ${S.maxDaysAhead} days rejected`, /up to/.test(shown.date ?? ""), shown.date);
    await setField(page, "date", await isoInDays(page, 0));
    check("today accepted", !(await errorsShown(page)).date);
    await setField(page, "date", await isoInDays(page, VALID.daysAhead));

    // Time outside opening hours
    await setField(page, "time", "23:30");
    shown = await errorsShown(page);
    check("time outside opening hours rejected", /take requests between/.test(shown.time ?? ""), shown.time);
    check("time hint shows that day's hours", /requests between/.test(await page.$eval("[data-time-hint]", (e) => e.textContent)));
    await setField(page, "time", VALID.time);
    check("time inside opening hours accepted", !(await errorsShown(page)).time);

    // 5. Guests
    const guestCases = [["0", /at least/], [String(S.maxGuests + 1), /contact us/], ["2.5", /whole number/], ["-3", /whole number/]];
    for (const [bad, pattern] of guestCases) {
      await setField(page, "guests", bad);
      shown = await errorsShown(page);
      check(`invalid guest count rejected: ${bad}`, pattern.test(shown.guests ?? ""), shown.guests);
    }
    for (const good of [String(S.minGuests), String(S.maxGuests)]) {
      await setField(page, "guests", good);
      check(`guest count at the limit accepted: ${good}`, !(await errorsShown(page)).guests);
    }

    // Notes length (bypassing maxlength, e.g. scripted input)
    await setField(page, "notes", "x".repeat(S.notesMaxLength + 1));
    shown = await errorsShown(page);
    check(`notes over ${S.notesMaxLength} characters rejected`, /keep notes under/.test(shown.notes ?? ""), shown.notes);
    check("notes counter updates", (await page.$eval("[data-notes-count]", (e) => e.textContent)) === `${S.notesMaxLength + 1} / ${S.notesMaxLength}`);

    // Name
    await setField(page, "name", " ");
    check("blank (whitespace) name rejected", /full name/.test((await errorsShown(page)).name ?? ""));

    // Invalid form never submits
    let prepared = 0;
    await page.exposeFunction("__onPrepared", () => { prepared++; });
    await page.evaluate(() => document.addEventListener("reservation:request-prepared", () => window.__onPrepared()));
    await submit(page);
    await wait(1200);
    check("invalid form is not submitted", prepared === 0 && (await page.$eval("[data-success-view]", (e) => e.hidden)));

    check("no console/network errors during validation", errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Valid submission (demonstration flow) ---------- */
  {
    const { page, errors } = await openPage(PAGE);
    let prepared = 0;
    await page.exposeFunction("__onPrepared", () => { prepared++; });
    await page.evaluate(() => document.addEventListener("reservation:request-prepared", () => window.__onPrepared()));

    const tricky = "<b>Birthday</b> & a \"quiet\" corner";
    await fillValid(page, { notes: tricky, name: "  Test   Guest " });
    const date = await isoInDays(page, VALID.daysAhead);
    const expectedDate = await page.evaluate((iso) => {
      const [y, m, d] = iso.split("-").map(Number);
      return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    }, date);

    // Watch the network: the demo must not send anything.
    const requestsDuringSubmit = [];
    const onRequest = (r) => requestsDuringSubmit.push(r.url());
    page.on("request", onRequest);

    // 7. Duplicate submission prevention: click, then click again and press Enter while busy.
    await page.click("[data-submit]");
    await wait(80);
    const busy = await page.evaluate(() => ({
      ariaDisabled: document.querySelector("[data-submit]").getAttribute("aria-disabled"),
      label: document.querySelector("[data-submit-label]").textContent,
      status: document.querySelector("[data-form-status]").textContent,
    }));
    check("busy state while processing (aria-disabled, label, status message)",
      busy.ariaDisabled === "true" && /Preparing/.test(busy.label) && /Preparing/.test(busy.status), JSON.stringify(busy));
    await page.click("[data-submit]");
    await page.click("[data-submit]");
    await page.focus("#res-email");
    await page.keyboard.press("Enter");
    await wait(1600);
    page.off("request", onRequest);
    check("duplicate submissions prevented (exactly one request prepared)", prepared === 1, `prepared ${prepared} time(s)`);
    check("demo sends no network requests", requestsDuringSubmit.length === 0, requestsDuringSubmit.join(", "));

    // 6 + 8. Success view and summary accuracy
    const success = await page.evaluate(() => ({
      formHidden: document.querySelector("[data-form-view]").hidden,
      successVisible: !document.querySelector("[data-success-view]").hidden,
      focused: document.activeElement === document.querySelector("[data-success-view]"),
      describedBy: document.querySelector("[data-success-view]").getAttribute("aria-describedby"),
      message: document.querySelector("#success-message").textContent.trim(),
      rows: [...document.querySelectorAll("[data-summary] > div")].map((r) => [r.querySelector("dt").textContent, r.querySelector("dd").textContent]),
      injected: !!document.querySelector("[data-summary] b"),
      badge: !!document.querySelector("[data-success-view] .badge"),
      busyCleared: document.querySelector("[data-submit]").getAttribute("aria-disabled") === "false",
    }));
    check("success view replaces the form and receives focus", success.formHidden && success.successVisible && success.focused && success.describedBy === "success-message");
    check("success message states it is a demonstration and nothing was sent or confirmed",
      success.message === "Your reservation request has been prepared. This is a demonstration; no booking has been sent or confirmed yet." && success.badge, success.message);
    const expectedRows = [
      ["Date", expectedDate],
      ["Preferred time", "12:00"],
      ["Guests", "4 guests"],
      ["Seating", "Outdoor"],
      ["Name", "Test Guest"],
      ["Email", VALID.email],
      ["Phone", VALID.phone],
      ["Special requests", tricky],
    ];
    check("summary matches submitted details (name whitespace normalised)", JSON.stringify(success.rows) === JSON.stringify(expectedRows), JSON.stringify(success.rows));
    check("visitor input shown as text, not HTML", !success.injected);
    check("busy state cleared after completion", success.busyCleared);
    await page.screenshot({ path: shot("success-1280.png"), fullPage: true });

    const storage = await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }));
    check("nothing stored in localStorage or sessionStorage", storage.local === 0 && storage.session === 0, JSON.stringify(storage));

    // Edit keeps values; new request resets.
    await page.click('[data-action="edit"]');
    await wait(150);
    const edit = await page.evaluate(() => ({
      formVisible: !document.querySelector("[data-form-view]").hidden,
      email: document.querySelector("#res-email").value,
      seating: document.querySelector('input[name="seating"]:checked').value,
      focus: document.activeElement.id,
    }));
    check("'Edit details' returns to the form with values kept", edit.formVisible && edit.email === VALID.email && edit.seating === "outdoor" && edit.focus === "res-date", JSON.stringify(edit));
    await page.click("[data-submit]");
    await wait(1400);
    check("resubmitting after edit prepares a second request", prepared === 2);
    await page.click('[data-action="new"]');
    await wait(150);
    const fresh = await page.evaluate(() => ({
      email: document.querySelector("#res-email").value,
      seating: document.querySelector('input[name="seating"]:checked').value,
      errors: [...document.querySelectorAll("[data-error-for]")].filter((e) => !e.hidden).length,
      summaryHidden: document.querySelector("[data-error-summary]").hidden,
      count: document.querySelector("[data-notes-count]").textContent,
    }));
    check("'Start a new request' resets the form", fresh.email === "" && fresh.seating === "no-preference" && fresh.errors === 0 && fresh.summaryHidden && fresh.count === `0 / ${S.notesMaxLength}`, JSON.stringify(fresh));

    check("no console/network errors during submission", errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Keyboard ---------- */
  {
    const { page } = await openPage(PAGE);
    await page.focus("#res-date");
    const order = ["res-date"];
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      // Date/time inputs have internal segments; Tab may land on them first.
      let id = await page.evaluate(() => document.activeElement.id || document.activeElement.name || document.activeElement.textContent.trim());
      let guard = 0;
      while (id === order[order.length - 1] && guard++ < 5) {
        await page.keyboard.press("Tab");
        id = await page.evaluate(() => document.activeElement.id || document.activeElement.name || document.activeElement.textContent.trim());
      }
      order.push(id);
    }
    const expected = ["res-date", "res-time", "res-guests", "seating", "res-name", "res-email", "res-phone", "res-notes", "Submit Reservation Request"];
    check("Tab order follows the form", JSON.stringify(order) === JSON.stringify(expected), order.join(" → "));

    await page.focus('input[name="seating"]:checked');
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    check("arrow keys change seating choice", (await page.$eval('input[name="seating"]:checked', (r) => r.value)) === "indoor");

    // Use real Tab presses: Chrome only applies :focus-visible styles to keyboard focus.
    const outlineOf = (selector) =>
      page.evaluate((sel) => {
        const st = getComputedStyle(sel === "pill" ? document.activeElement.nextElementSibling : document.activeElement);
        return st.outlineStyle !== "none" && st.outlineWidth !== "0px";
      }, selector);
    await page.focus("#res-guests");
    await page.keyboard.press("Tab");
    const pillRing = await outlineOf("pill");
    await page.keyboard.press("Tab");
    const inputRing = await outlineOf("input");
    const ring = { pill: pillRing, input: inputRing };
    check("visible focus indicators (inputs and seating pills)", ring.pill && ring.input, JSON.stringify(ring));

    await page.focus("#res-name");
    await page.keyboard.press("Enter");
    await wait(200);
    check("Enter in a field submits and focuses the error summary", (await page.evaluate(() => document.activeElement.matches("[data-error-summary]"))));

    // Complete the form with the keyboard only (typing into text fields).
    await setField(page, "date", await isoInDays(page, VALID.daysAhead));
    await setField(page, "time", VALID.time);
    for (const [id, text] of [["#res-guests", "2"], ["#res-name", "Keyboard Guest"], ["#res-email", "kb@example.com"], ["#res-phone", "01712 345678"]]) {
      await page.focus(id);
      await page.keyboard.type(text);
    }
    await page.focus("[data-submit]");
    await page.keyboard.press("Enter");
    await wait(1500);
    check("form can be submitted from the keyboard", await page.evaluate(() => !document.querySelector("[data-success-view]").hidden));
    await page.keyboard.press("Tab");
    check("focus continues into the success view's actions", (await page.evaluate(() => document.activeElement.dataset.action)) === "edit");
    await page.close();
  }

  /* ---------- Responsive ---------- */
  for (const width of WIDTHS) {
    const mobile = width <= 768;
    const { page, errors } = await openPage(PAGE, { width, height: mobile ? 844 : 900, mobile });
    await loadAllImages(page);
    const { docW, vw } = await horizontalOverflow(page);
    const info = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const outside = [...document.querySelectorAll(".res-form-card input, .res-form-card textarea, .res-form-card button, .choice span")]
        .filter((el) => el.offsetParent && el.getBoundingClientRect().right > vw + 1).length;
      const btn = document.querySelector("[data-submit]").getBoundingClientRect();
      return {
        broken: [...document.images].filter((i) => i.naturalWidth === 0).length,
        outside,
        btnH: Math.round(btn.height),
        controlH: Math.round(document.querySelector("#res-name").getBoundingClientRect().height),
        fontSize: parseFloat(getComputedStyle(document.querySelector("#res-name")).fontSize),
      };
    });
    check(`${width}px: no horizontal overflow`, docW === vw, `doc ${docW}/${vw}`);
    check(`${width}px: no broken images`, info.broken === 0);
    check(`${width}px: form controls fit and are touch-friendly (≥44px, ≥16px text)`, info.outside === 0 && info.controlH >= 44 && info.btnH >= 44 && info.fontSize >= 16, JSON.stringify(info));
    await page.screenshot({ path: shot(`full-${width}.png`), fullPage: true });

    if (mobile) {
      await submit(page);
      const { docW: d2, vw: v2 } = await horizontalOverflow(page);
      check(`${width}px: error state has no overflow`, d2 === v2);
      await page.screenshot({ path: shot(`errors-${width}.png`), fullPage: true });

      const nav = await mobileNavWorks(page);
      check(`${width}px: mobile nav opens/closes`, nav.ok, nav.ok ? "" : nav.detail);
      // The current-page CTA inside the open mobile menu must keep readable contrast.
      await page.focus("#navToggle");
      await page.keyboard.press("Enter");
      await wait(300);
      const cta = await page.$eval(".nav-cta-mobile a", (a) => ({ current: a.getAttribute("aria-current"), color: getComputedStyle(a).color, bg: getComputedStyle(a).backgroundColor }));
      check(`${width}px: current CTA in mobile menu keeps white-on-olive text`, cta.current === "page" && cta.color === "rgb(255, 255, 255)", JSON.stringify(cta));
      await page.keyboard.press("Escape");
    }
    check(`${width}px: no console/network errors`, errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Links ---------- */
  {
    const { page } = await openPage(PAGE);
    const links = await internalLinks(page, baseUrl);
    const bad = [];
    for (const link of links) {
      const res = await fetch(link);
      if (!res.ok) bad.push(`${res.status} ${link}`);
    }
    check(`internal links resolve (${links.length})`, bad.length === 0, bad.join(", "));
    const contact = await page.$$eval(".res-contact-list a", (a) => a.map((x) => x.getAttribute("href")));
    check("placeholder contact links use tel: and mailto:", contact.join() === "tel:+000000000000,mailto:hello@example.com", contact.join());
    await page.close();
  }

  /* ---------- Subfolder hosting ---------- */
  if (subfolderUrl) {
    const { page, errors } = await openPage(`${subfolderUrl}/pages/reservation.html`);
    const r = await page.evaluate(() => ({
      nav: !!document.querySelector(".site-header"),
      footer: !!document.querySelector(".site-footer"),
      current: [...document.querySelectorAll("[aria-current]")].map((a) => a.textContent.trim()),
      home: document.querySelector(".brand").href,
      cta: document.querySelector(".nav-cta").href,
      broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length,
    }));
    check("subfolder: nav/footer/current CTA/links",
      r.nav && r.footer && r.current.length > 0 && r.current.every((t) => t === "Reserve a Table") &&
      r.home === `${subfolderUrl}/index.html` && r.cta === `${subfolderUrl}/pages/reservation.html` && r.broken === 0,
      JSON.stringify(r));
    await fillValid(page);
    await page.click("[data-submit]");
    await wait(1500);
    check("subfolder: demo submission works", await page.evaluate(() => !document.querySelector("[data-success-view]").hidden));
    check("subfolder: no errors", errors.length === 0, errors.join(" | "));
    await page.close();
  }
}
