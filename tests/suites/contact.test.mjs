/**
 * Contact page regression suite (Milestone 7): café details from
 * cafe-info.js, opening hours, placeholder labelling, the demonstration
 * contact form, location placeholders, accessibility, layout and hosting.
 */
import { WIDTHS, wait, loadAllImages, horizontalOverflow, mobileNavWorks, internalLinks, importProjectModule } from "../support/harness.mjs";

const VALID = {
  name: "Test Visitor",
  email: "visitor@example.com",
  subject: "Hosting a small event",
  message: "Hello! Could we host a birthday brunch for eight people one Saturday?",
};

async function setField(page, name, value) {
  await page.evaluate(
    ({ name, value }) => {
      const el = document.querySelector("[data-contact-form]").elements[name];
      el.value = value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    },
    { name, value }
  );
}

async function fillValid(page, overrides = {}) {
  const values = { ...VALID, ...overrides };
  for (const [name, value] of Object.entries(values)) await setField(page, name, value);
}

const errorsShown = (page) =>
  page.$$eval("[data-contact-form] [data-error-for]", (els) => Object.fromEntries(els.filter((e) => !e.hidden).map((e) => [e.dataset.errorFor, e.textContent])));

/** Expected hours rows built independently from cafe-info.js. */
function expectedDailyHours(hours) {
  const fmt = (t) => t.replace(/^0/, "");
  return [1, 2, 3, 4, 5, 6, 0].map((d) => (hours[d] ? `${fmt(hours[d].open)} – ${fmt(hours[d].close)}` : "Closed"));
}

export default async function run({ check, openPage, url, shot, baseUrl, subfolderUrl }) {
  const PAGE = url("pages/contact.html");
  const { CAFE_INFO } = await importProjectModule("js/data/cafe-info.js");
  const { CONTACT_LIMITS: limits } = await importProjectModule("js/data/contact-settings.js");

  /* ---------- Content, café details, hours, accessibility basics ---------- */
  {
    const { page, errors } = await openPage(PAGE);
    await loadAllImages(page);
    const s = await page.evaluate(() => {
      const main = document.querySelector("main");
      const text = (el) => el?.textContent.replace(/\s+/g, " ").trim();
      const levels = [...main.querySelectorAll("h1, h2, h3")].filter((h) => !h.closest("[hidden]")).map((h) => Number(h.tagName[1]));
      const form = document.querySelector("[data-contact-form]");
      return {
        eyebrow: text(document.querySelector(".contact-hero .eyebrow")),
        h1: text(document.querySelector("h1")),
        current: [...document.querySelectorAll('[aria-current="page"]')].map((a) => a.textContent.trim()),
        footer: !!document.querySelector(".site-footer"),
        addresses: [...main.querySelectorAll('[data-cafe="address"]')].map((a) => a.innerHTML.replace(/\s+/g, " ").trim()),
        addressTag: main.querySelector('[data-cafe="address"]').tagName,
        phones: [...main.querySelectorAll('[data-cafe="phone"]')].map((a) => [a.textContent, a.getAttribute("href")]),
        emails: [...main.querySelectorAll('[data-cafe="email"]')].map((a) => [a.textContent, a.getAttribute("href")]),
        placeholderBadges: [...main.querySelectorAll("[data-cafe-placeholder]")].filter((el) => !el.hidden && el.offsetParent).map(text),
        hours: [...main.querySelectorAll("[data-opening-hours] > div")].map((r) => [r.querySelector("dt").childNodes[0].textContent.trim(), r.querySelector("dd").textContent]),
        todayRows: [...main.querySelectorAll("[data-opening-hours] > .is-today")].map((r) => r.querySelector("dt").childNodes[0].textContent.trim()),
        footerHours: [...document.querySelectorAll(".footer-hours > div")].map((r) => `${r.querySelector("dt").textContent} ${r.querySelector("dd").textContent}`),
        footerPhone: document.querySelector('.site-footer [data-cafe="phone"]').getAttribute("href"),
        skipped: levels.some((l, i) => i > 0 && l - levels[i - 1] > 1),
        firstLevel: levels[0],
        unlabelled: [...form.querySelectorAll("input, textarea")].filter((c) => c.labels.length === 0).map((c) => c.name),
        required: ["name", "email", "subject", "message"].every((n) => form.elements[n].required),
        autocomplete: ["name", "email", "subject"].map((n) => form.elements[n].autocomplete),
        types: ["name", "email", "subject"].map((n) => form.elements[n].type).concat(form.elements.message.tagName.toLowerCase()),
        describedBy: ["name", "email", "subject", "message"].every((n) => (form.elements[n].getAttribute("aria-describedby") || "").includes(`contact-${n}-error`)),
        maxLengths: ["name", "subject", "message"].map((n) => form.elements[n].maxLength),
        submitText: text(document.querySelector("[data-submit]")),
        submitEnabled: !document.querySelector("[data-submit]").disabled,
        demoNotice: !!document.querySelector(".contact-demo-notice .badge"),
        directions: (() => { const b = document.querySelector("[data-directions]"); return { tag: b.tagName, disabled: b.disabled, note: document.getElementById(b.getAttribute("aria-describedby"))?.textContent }; })(),
        map: (() => { const m = document.querySelector(".map-placeholder"); return { role: m?.getAttribute("role"), label: m?.getAttribute("aria-label"), iframe: !!document.querySelector("[data-map] iframe") }; })(),
        anchors: ["message", "location", "hours"].map((id) => !!document.getElementById(id)),
        ctas: [...document.querySelectorAll(".contact-cta-actions a")].map((a) => [a.textContent.trim(), a.href]),
      };
    });

    check("hero eyebrow and heading", s.eyebrow.toLowerCase() === "get in touch" && s.h1 === "We’d love to hear from you.", s.h1);
    check("navbar: Contact marked current", s.current.join() === "Contact", s.current.join());
    check("footer loaded", s.footer);

    // 1. Contact information
    const expectedAddress = CAFE_INFO.address.lines.join("<br>");
    check("address rendered from cafe-info in an <address> element", s.addresses.length >= 2 && s.addresses.every((a) => a === expectedAddress) && s.addressTag === "ADDRESS", s.addresses[0]);
    check("phone rendered with a tel: link", s.phones.length >= 1 && s.phones.every(([t, h]) => t.replace(/ /g, " ") === CAFE_INFO.phone.display && h === CAFE_INFO.phone.href), JSON.stringify(s.phones));
    check("phone number doesn't wrap (non-breaking spaces)", s.phones.every(([t]) => !t.includes(" ")));
    check("email rendered with a mailto: link", s.emails.length >= 1 && s.emails.every(([t, h]) => t === CAFE_INFO.email && h === `mailto:${CAFE_INFO.email}`), JSON.stringify(s.emails));

    // 2. Placeholders clearly identified
    check("placeholder details clearly labelled (details + location)", CAFE_INFO.isPlaceholder ? s.placeholderBadges.length >= 2 && s.placeholderBadges.every((t) => /placeholder/i.test(t)) : true, s.placeholderBadges.join(" | "));
    check("demonstration form labelled before submitting", s.demoNotice);

    // 3. Opening hours
    const expectedDaily = expectedDailyHours(CAFE_INFO.openingHours);
    check("daily opening hours match cafe-info (Monday first)", JSON.stringify(s.hours.map((h) => h[1])) === JSON.stringify(expectedDaily) && s.hours[0][0] === "Monday" && s.hours[6][0] === "Sunday",
      s.hours.map((h) => h.join(" ")).join(", "));
    const todayName = await page.evaluate(() => new Date().toLocaleDateString("en-GB", { weekday: "long" }));
    check("today's row highlighted", s.todayRows.length === 1 && s.todayRows[0] === todayName, s.todayRows.join());
    check("footer hours grouped from the same source", s.footerHours.join(" | ") === `Mon – Fri ${expectedDaily[0]} | Saturday ${expectedDaily[5]} | Sunday ${expectedDaily[6]}`, s.footerHours.join(" | "));
    check("footer contact links filled from the same source", s.footerPhone === CAFE_INFO.phone.href);

    // Location placeholders
    check("directions is a disabled placeholder with an explanation", s.directions.tag === "BUTTON" && s.directions.disabled && /coming soon/i.test(s.directions.note ?? ""), JSON.stringify(s.directions));
    check("map area is a labelled placeholder (no real map/coordinates)", s.map.role === "img" && /placeholder/i.test(s.map.label ?? "") && !s.map.iframe, JSON.stringify(s.map));
    check("in-page anchors exist (#message, #location, #hours)", s.anchors.every(Boolean));

    // Form accessibility basics
    check("every field has an associated label", s.unlabelled.length === 0, s.unlabelled.join());
    check("required attributes on all four fields", s.required);
    check("autocomplete attributes (name, email; subject off)", s.autocomplete.join() === "name,email,off", s.autocomplete.join());
    check("appropriate field types", s.types.join() === "text,email,text,textarea", s.types.join());
    check("fields reference their error messages", s.describedBy);
    check("character limits applied", s.maxLengths.join() === `${limits.nameMax},${limits.subjectMax},${limits.messageMax}`, s.maxLengths.join());
    check("heading levels never skip", !s.skipped && s.firstLevel === 1);
    check("submit button enabled by JS", s.submitText === "Send Message" && s.submitEnabled, s.submitText);
    check("closing CTA links", s.ctas.map((c) => c[0]).join("|") === "Explore Our Menu|Reserve a Table" &&
      s.ctas[0][1] === `${baseUrl}/pages/menu.html` && s.ctas[1][1] === `${baseUrl}/pages/reservation.html`, JSON.stringify(s.ctas));

    const contrast = await page.evaluate(() => {
      const lum = (c) => {
        const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
      const card = getComputedStyle(document.querySelector(".hours-card")).backgroundColor;
      const dd = getComputedStyle(document.querySelector(".hours-list dd")).color;
      const dt = getComputedStyle(document.querySelector(".hours-list dt")).color;
      const border = getComputedStyle(document.querySelector("#contact-name")).borderTopColor;
      return { hoursDd: ratio(dd, card), hoursDt: ratio(dt, card), inputBorder: ratio(border, "rgb(255, 255, 255)") };
    });
    check("contrast: hours text ≥ 4.5:1, input borders ≥ 3:1", contrast.hoursDd >= 4.5 && contrast.hoursDt >= 4.5 && contrast.inputBorder >= 3,
      Object.entries(contrast).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(", "));
    check("no console/network errors on load", errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Validation ---------- */
  {
    const { page, errors } = await openPage(PAGE);

    // 4. Required fields
    await page.click("[data-submit]");
    await wait(150);
    let shown = await errorsShown(page);
    const sum = await page.evaluate(() => ({
      visible: !document.querySelector("[data-error-summary]").hidden,
      focused: document.activeElement.matches("[data-error-summary]"),
      role: document.querySelector("[data-error-summary]").getAttribute("role"),
      items: document.querySelectorAll("[data-error-summary-list] li").length,
      invalid: [...document.querySelectorAll('[data-contact-form] [aria-invalid="true"]')].map((e) => e.name),
    }));
    check("empty submit: all four required fields report errors", ["name", "email", "subject", "message"].every((f) => shown[f]), Object.keys(shown).join(","));
    check("empty submit: summary shown, focused and announced", sum.visible && sum.focused && sum.role === "alert" && sum.items === 4, JSON.stringify(sum));
    check("empty submit: fields marked aria-invalid", sum.invalid.length === 4, sum.invalid.join());
    await page.screenshot({ path: shot("errors-1280.png"), fullPage: true });
    await page.click('[data-error-summary-list] a[data-field="subject"]');
    await wait(150);
    check("summary link focuses its field", (await page.evaluate(() => document.activeElement.id)) === "contact-subject");

    // 5. Invalid email
    for (const bad of ["visitor@", "visitor.example.com", "visitor@example", "visitor @example.com"]) {
      await setField(page, "email", bad);
      shown = await errorsShown(page);
      check(`invalid email rejected: "${bad}"`, /valid email/.test(shown.email ?? ""), shown.email);
    }
    await setField(page, "email", VALID.email);
    check("valid email clears its error live", !(await errorsShown(page)).email);

    // Length rules
    await setField(page, "name", "A");
    check("one-character name rejected", /full name/.test((await errorsShown(page)).name ?? ""));
    await setField(page, "subject", "Hi");
    check(`subject under ${limits.subjectMin} characters rejected`, /at least/.test((await errorsShown(page)).subject ?? ""));
    await setField(page, "message", "Too short");
    check(`message under ${limits.messageMin} characters rejected`, /more detail/.test((await errorsShown(page)).message ?? ""));
    await setField(page, "message", "x".repeat(limits.messageMax + 1)); // bypasses maxlength, e.g. scripted input
    check(`message over ${limits.messageMax} characters rejected`, /under 1,000/.test((await errorsShown(page)).message ?? ""), (await errorsShown(page)).message);
    check("message counter updates", (await page.$eval("[data-message-count]", (e) => e.textContent)) === `${limits.messageMax + 1} / ${limits.messageMax}`);
    await setField(page, "message", "   ");
    check("whitespace-only message rejected", /write your message/.test((await errorsShown(page)).message ?? ""));

    let prepared = 0;
    await page.exposeFunction("__onPrepared", () => { prepared++; });
    await page.evaluate(() => document.addEventListener("contact:message-prepared", () => window.__onPrepared()));
    await page.click("[data-submit]");
    await wait(1200);
    check("invalid form is not submitted", prepared === 0 && (await page.$eval("[data-success-view]", (e) => e.hidden)));
    check("no console/network errors during validation", errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Demonstration submission ---------- */
  {
    const { page, errors } = await openPage(PAGE);
    let prepared = 0;
    await page.exposeFunction("__onPrepared", () => { prepared++; });
    await page.evaluate(() => document.addEventListener("contact:message-prepared", () => window.__onPrepared()));

    const tricky = "<img src=x onerror=alert(1)> Line one\nLine two & \"quotes\"";
    await fillValid(page, { name: "  Test   Visitor ", message: tricky });

    // 9. Watch every request from here on; none may carry form data (or happen at all).
    const requests = [];
    const onRequest = (r) => requests.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`);
    page.on("request", onRequest);

    // 7. Duplicate prevention
    await page.click("[data-submit]");
    await wait(80);
    const busy = await page.evaluate(() => ({
      aria: document.querySelector("[data-submit]").getAttribute("aria-disabled"),
      label: document.querySelector("[data-submit-label]").textContent,
      status: document.querySelector("[data-form-status]").textContent,
    }));
    check("busy state while processing", busy.aria === "true" && /Preparing/.test(busy.label) && /Preparing/.test(busy.status), JSON.stringify(busy));
    await page.click("[data-submit]");
    await page.click("[data-submit]");
    await page.focus("#contact-email");
    await page.keyboard.press("Enter");
    await wait(1400);
    check("duplicate submissions prevented (exactly one message prepared)", prepared === 1, `prepared ${prepared} time(s)`);

    // 6. Success view
    const s = await page.evaluate(() => ({
      formHidden: document.querySelector("[data-form-view]").hidden,
      visible: !document.querySelector("[data-success-view]").hidden,
      focused: document.activeElement.matches("[data-success-view]"),
      describedBy: document.querySelector("[data-success-view]").getAttribute("aria-describedby"),
      message: document.querySelector("#contact-success-message").textContent.trim(),
      rows: [...document.querySelectorAll("[data-summary] > div")].map((r) => [r.querySelector("dt").textContent, r.querySelector("dd").textContent]),
      injected: !!document.querySelector("[data-summary] img"),
    }));
    check("success view replaces the form and receives focus", s.formHidden && s.visible && s.focused && s.describedBy === "contact-success-message");
    check("success message states nothing was sent", s.message === "Your message has been prepared. This is a demonstration; no message has been sent.", s.message);
    check("summary matches the submitted message (name whitespace normalised)",
      JSON.stringify(s.rows) === JSON.stringify([["Name", "Test Visitor"], ["Email", VALID.email], ["Subject", VALID.subject], ["Message", tricky]]), JSON.stringify(s.rows));
    check("visitor input shown as text, not HTML", !s.injected);
    await page.screenshot({ path: shot("success-1280.png"), fullPage: true });

    // 10. Storage
    const storage = await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length, cookie: document.cookie }));
    check("nothing stored in localStorage, sessionStorage or cookies", storage.local === 0 && storage.session === 0 && storage.cookie === "", JSON.stringify(storage));

    // 8. Edit message
    await page.click('[data-action="edit"]');
    await wait(150);
    const edit = await page.evaluate(() => ({
      visible: !document.querySelector("[data-form-view]").hidden,
      subject: document.querySelector("#contact-subject").value,
      message: document.querySelector("#contact-message").value,
      focus: document.activeElement.id,
    }));
    check("'Edit message' returns to the form with everything kept and focuses Message", edit.visible && edit.subject === VALID.subject && edit.message === tricky && edit.focus === "contact-message", JSON.stringify({ ...edit, message: edit.message.slice(0, 20) }));
    await setField(page, "subject", "Updated subject");
    await page.click("[data-submit]");
    await wait(1300);
    const updated = await page.$$eval("[data-summary] dd", (dd) => dd.map((d) => d.textContent));
    check("edited message resubmits with the change", prepared === 2 && updated[2] === "Updated subject", updated[2]);

    page.off("request", onRequest);
    const leaked = requests.filter((r) => r.includes("visitor") || r.includes("Updated subject") || r.includes(encodeURIComponent(VALID.email)));
    check("no network transmission of form data (no requests at all during submit/edit)", requests.length === 0 && leaked.length === 0, requests.join(" | "));

    await page.click('[data-action="new"]');
    await wait(150);
    const fresh = await page.evaluate(() => ({
      values: ["name", "email", "subject", "message"].map((n) => document.querySelector("[data-contact-form]").elements[n].value).join(""),
      errors: [...document.querySelectorAll("[data-contact-form] [data-error-for]")].filter((e) => !e.hidden).length,
      count: document.querySelector("[data-message-count]").textContent,
      focus: document.activeElement.id,
    }));
    check("'Write a new message' resets the form", fresh.values === "" && fresh.errors === 0 && fresh.count === `0 / ${limits.messageMax}` && fresh.focus === "contact-name", JSON.stringify(fresh));
    check("no console/network errors during submission", errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Keyboard ---------- */
  {
    const { page } = await openPage(PAGE);
    await page.focus("#contact-name");
    const order = ["contact-name"];
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Tab");
      order.push(await page.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim()));
    }
    check("Tab order follows the form", order.join(" → ") === "contact-name → contact-email → contact-subject → contact-message → Send Message", order.join(" → "));

    await page.focus("#contact-name");
    await page.keyboard.press("Tab");
    const ring = await page.evaluate(() => { const st = getComputedStyle(document.activeElement); return st.outlineStyle !== "none" && st.outlineWidth !== "0px"; });
    check("visible focus indicator on fields (keyboard focus)", ring);

    await page.keyboard.press("Enter");
    await wait(200);
    check("Enter in a field submits and focuses the error summary", await page.evaluate(() => document.activeElement.matches("[data-error-summary]")));

    for (const [id, text] of [["#contact-name", VALID.name], ["#contact-email", VALID.email], ["#contact-subject", VALID.subject], ["#contact-message", VALID.message]]) {
      await page.focus(id);
      await page.keyboard.type(text);
    }
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await wait(1300);
    check("form completed and submitted with the keyboard only", await page.evaluate(() => !document.querySelector("[data-success-view]").hidden));
    await page.keyboard.press("Tab");
    check("focus continues to 'Edit message'", (await page.evaluate(() => document.activeElement.dataset.action)) === "edit");
    await page.keyboard.press("Enter");
    await wait(150);
    check("'Edit message' works from the keyboard", (await page.evaluate(() => document.activeElement.id)) === "contact-message");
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
      const outside = [...document.querySelectorAll("main a, main button, main input, main textarea, .contact-card, .hours-card, .map-frame")]
        .filter((el) => el.offsetParent && el.getBoundingClientRect().right > vw + 1).map((el) => el.className || el.tagName);
      return {
        broken: [...document.images].filter((i) => i.naturalWidth === 0).length,
        outside,
        controlH: Math.round(document.querySelector("#contact-name").getBoundingClientRect().height),
        btnH: Math.round(document.querySelector("[data-submit]").getBoundingClientRect().height),
        font: parseFloat(getComputedStyle(document.querySelector("#contact-name")).fontSize),
        mapH: Math.round(document.querySelector(".map-frame").getBoundingClientRect().height),
      };
    });
    check(`${width}px: no horizontal overflow`, docW === vw, `doc ${docW}/${vw}`);
    check(`${width}px: no broken images`, info.broken === 0);
    check(`${width}px: content fits, controls touch-friendly (≥44px, ≥16px text), map visible`,
      info.outside.length === 0 && info.controlH >= 44 && info.btnH >= 44 && info.font >= 16 && info.mapH > 150, JSON.stringify(info));
    await page.screenshot({ path: shot(`full-${width}.png`), fullPage: true });
    if (mobile) {
      await page.click("[data-submit]");
      await wait(150);
      const { docW: d2, vw: v2 } = await horizontalOverflow(page);
      check(`${width}px: error state has no overflow`, d2 === v2);
      await page.screenshot({ path: shot(`errors-${width}.png`), fullPage: true });
      const nav = await mobileNavWorks(page);
      check(`${width}px: mobile nav opens/closes`, nav.ok, nav.ok ? "" : nav.detail);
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
    await page.click('.contact-cta-actions a[href$="reservation.html"]');
    await page.waitForSelector("[data-reservation-form]", { timeout: 15000 });
    check("CTA → working reservation page", page.url().endsWith("/pages/reservation.html"));
    await page.close();
  }

  /* ---------- Subfolder hosting ---------- */
  if (subfolderUrl) {
    const { page, errors } = await openPage(`${subfolderUrl}/pages/contact.html`);
    const r = await page.evaluate(() => ({
      nav: !!document.querySelector(".site-header"),
      footer: !!document.querySelector(".site-footer"),
      current: document.querySelector("[aria-current]")?.textContent,
      home: document.querySelector(".brand").href,
      ctas: [...document.querySelectorAll(".contact-cta-actions a")].map((a) => a.href),
      hours: document.querySelectorAll("main [data-opening-hours] > div").length,
    }));
    check("subfolder: nav/footer/current/CTAs/hours",
      r.nav && r.footer && r.current === "Contact" && r.home === `${subfolderUrl}/index.html` && r.ctas.every((h) => h.startsWith(`${subfolderUrl}/pages/`)) && r.hours === 7,
      JSON.stringify(r));
    await fillValid(page);
    await page.click("[data-submit]");
    await wait(1300);
    check("subfolder: demo submission works", await page.evaluate(() => !document.querySelector("[data-success-view]").hidden));
    check("subfolder: no errors", errors.length === 0, errors.join(" | "));
    await page.close();
  }
}
