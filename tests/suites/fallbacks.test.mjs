/**
 * Café-information fallbacks and single-source checks.
 *
 * - The Contact page is the canonical no-JavaScript location for café details:
 *   its static fallback must match js/data/cafe-info.js exactly.
 * - Every other page (homepage, Reservation, footer partial) must not repeat
 *   the details; without JavaScript they link to the Contact page instead.
 */
import { WIDTHS, importProjectModule, readProjectFile, horizontalOverflow } from "../support/harness.mjs";

/* --- Expected values, derived independently of the site's rendering code -- */

const DAY = { 0: "Sunday", 1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday", 6: "Saturday" };
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const fmt = (t) => t.replace(/^0/, "");

/** Consecutive days with equal hours merged, full day names: ["Monday – Friday|7:30 – 18:00", …]. */
function groupedHours(hours) {
  const groups = [];
  for (const d of WEEK) {
    const value = hours[d] ? `${fmt(hours[d].open)} – ${fmt(hours[d].close)}` : "Closed";
    const last = groups[groups.length - 1];
    if (last && last.value === value) last.days.push(d);
    else groups.push({ days: [d], value });
  }
  return groups.map(({ days, value }) => `${days.length === 1 ? DAY[days[0]] : `${DAY[days[0]]} – ${DAY[days[days.length - 1]]}`}|${value}`);
}

/** Every concrete café value that must not be hard-coded outside the canonical fallback. */
function cafeValues(info) {
  return [
    ...info.address.lines,
    info.email,
    info.phone.display,
    info.phone.display.replace(/ /g, "&nbsp;"),
    info.phone.href,
    ...Object.values(info.openingHours).filter(Boolean).flatMap((h) => [fmt(h.open), fmt(h.close)]),
  ];
}

/**
 * Compare values extracted from the Contact page's static HTML with a café
 * configuration. Returns a list of mismatches (empty = in sync).
 */
function compareFallback(extracted, info) {
  const problems = [];
  const expectedAddress = info.address.lines.join("\n");
  extracted.addresses.forEach((address, i) => {
    if (address !== expectedAddress) problems.push(`address #${i + 1}: "${address}" ≠ "${expectedAddress}"`);
  });
  extracted.phones.forEach(({ text, href }, i) => {
    if (text !== info.phone.display) problems.push(`phone text #${i + 1}: "${text}" ≠ "${info.phone.display}"`);
    if (href !== info.phone.href) problems.push(`phone href #${i + 1}: "${href}" ≠ "${info.phone.href}"`);
  });
  extracted.emails.forEach(({ text, href }, i) => {
    if (text !== info.email) problems.push(`email text #${i + 1}: "${text}" ≠ "${info.email}"`);
    if (href !== `mailto:${info.email}`) problems.push(`email href #${i + 1}: "${href}" ≠ "mailto:${info.email}"`);
  });
  const expectedHours = groupedHours(info.openingHours);
  if (JSON.stringify(extracted.hours) !== JSON.stringify(expectedHours)) {
    problems.push(`hours: ${extracted.hours.join(", ")} ≠ ${expectedHours.join(", ")}`);
  }
  return problems;
}

/** Read the Contact page's static fallback with JavaScript disabled. */
async function extractContactFallback(browser, pageUrl) {
  const page = await browser.newPage();
  await page.setJavaScriptEnabled(false);
  await page.goto(pageUrl, { waitUntil: "networkidle0" });
  const extracted = await page.evaluate(() => {
    const main = document.querySelector("main");
    const clean = (text) => text.replace(/ /g, " ").replace(/[ \t]+/g, " ").trim();
    const addressLines = (el) => el.innerHTML.split(/<br\s*\/?>/i).map((part) => clean(part.replace(/<[^>]+>/g, ""))).filter(Boolean).join("\n");
    return {
      addresses: [...main.querySelectorAll('[data-cafe="address"]')].map(addressLines),
      phones: [...main.querySelectorAll('[data-cafe="phone"]')].map((a) => ({ text: clean(a.textContent), href: a.getAttribute("href") })),
      emails: [...main.querySelectorAll('[data-cafe="email"]')].map((a) => ({ text: clean(a.textContent), href: a.getAttribute("href") })),
      hours: [...main.querySelectorAll("[data-opening-hours] > div")].map((row) => `${clean(row.querySelector("dt").textContent)}|${clean(row.querySelector("dd").textContent)}`),
      emptyHooks: [...main.querySelectorAll("[data-cafe], [data-opening-hours]")].filter((el) => !el.textContent.trim()).length,
    };
  });
  await page.close();
  return extracted;
}

export default async function run({ check, openPage, browser, url, baseUrl }) {
  const { CAFE_INFO } = await importProjectModule("js/data/cafe-info.js");

  /* ---------- 1. Contact page: canonical static fallback matches cafe-info.js ---------- */
  const extracted = await extractContactFallback(browser, url("pages/contact.html"));
  check("contact fallback: hooks present (2 addresses, phone, email, hours) and none empty",
    extracted.addresses.length === 2 && extracted.phones.length === 1 && extracted.emails.length === 1 && extracted.hours.length > 0 && extracted.emptyHooks === 0,
    JSON.stringify({ a: extracted.addresses.length, p: extracted.phones.length, e: extracted.emails.length, h: extracted.hours.length, empty: extracted.emptyHooks }));
  const problems = compareFallback(extracted, CAFE_INFO);
  check("contact fallback: address, phone, email and hours all match cafe-info.js", problems.length === 0, problems.join(" | "));

  // Prove the comparison would catch drift: each altered configuration must be reported.
  const clone = () => structuredClone(CAFE_INFO);
  const mutations = {
    "address line changed": (c) => { c.address.lines[0] = "1 Different Road"; },
    "address line added": (c) => { c.address.lines.push("Extra line"); },
    "phone number changed": (c) => { c.phone.display = "+11 111 111 1111"; },
    "phone link changed": (c) => { c.phone.href = "tel:+111111111111"; },
    "email changed": (c) => { c.email = "team@example.org"; },
    "weekday opening time changed": (c) => { c.openingHours[3] = { open: "08:00", close: "18:00" }; },
    "Sunday closing time changed": (c) => { c.openingHours[0] = { open: "09:00", close: "16:00" }; },
    "a day closed": (c) => { c.openingHours[1] = null; },
  };
  const undetected = Object.entries(mutations)
    .filter(([, mutate]) => { const c = clone(); mutate(c); return compareFallback(extracted, c).length === 0; })
    .map(([name]) => name);
  check(`drift detection: all ${Object.keys(mutations).length} simulated config changes are caught`, undetected.length === 0, undetected.join(", "));

  /* ---------- 2. No duplicated details outside the canonical fallback ---------- */
  const values = cafeValues(CAFE_INFO);
  for (const file of ["index.html", "pages/reservation.html", "components/partials/footer.html", "pages/menu.html", "pages/about.html", "pages/gallery.html"]) {
    const found = values.filter((v) => readProjectFile(file).includes(v));
    check(`${file}: no hard-coded café details`, found.length === 0, found.join(", "));
  }

  /* ---------- 3. Footer partial fallback (the footer itself is injected by JS) ---------- */
  {
    const { page } = await openPage(url("index.html"));
    const footer = await page.evaluate(async (partialUrl) => {
      const html = await (await fetch(partialUrl)).text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      const hooks = [...doc.querySelectorAll("[data-cafe], [data-opening-hours]")];
      const links = hooks.flatMap((el) => (el.matches("a") ? [el] : [...el.querySelectorAll("a")])).map((a) => a.getAttribute("href"));
      return { hooks: hooks.length, links, text: hooks.map((el) => el.textContent.replace(/\s+/g, " ").trim()) };
    }, url("components/partials/footer.html"));
    check("footer partial: fallbacks link to the Contact page (address, phone, email, hours)",
      footer.hooks === 4 && footer.links.length === 4 && footer.links.every((h) => h.startsWith("pages/contact.html")) && footer.text.every((t) => /contact page/i.test(t)),
      JSON.stringify(footer));
    await page.close();
  }

  /* ---------- 4. JavaScript-disabled pages at every width ---------- */
  const pages = {
    "index.html": { links: 5, contactSelector: "#visit, [data-hero-hours]" },
    "pages/reservation.html": { links: 3, contactSelector: ".res-contact-card" },
  };
  for (const width of WIDTHS) {
    for (const [file, { links, contactSelector }] of Object.entries(pages)) {
      const page = await browser.newPage();
      await page.setJavaScriptEnabled(false);
      await page.setViewport({ width, height: 900 });
      await page.goto(url(file), { waitUntil: "networkidle0" });
      const { docW, vw } = await horizontalOverflow(page);
      const r = await page.evaluate((sel) => {
        const scope = [...document.querySelectorAll(sel)];
        const anchors = scope.flatMap((s) => [...s.querySelectorAll("[data-cafe] a, a[data-cafe], [data-opening-hours] a")]);
        return {
          hrefs: anchors.map((a) => a.href),
          visible: anchors.every((a) => a.getBoundingClientRect().width > 0),
          claims: scope.map((s) => s.textContent).join(" ").match(/Open \d+ days|Open 7 days/g) ?? [],
        };
      }, contactSelector);
      check(`no-JS ${width}px ${file}: no overflow; ${links} visible fallback links to the Contact page; no opening-days claim`,
        docW === vw && r.hrefs.length === links && r.visible && r.hrefs.every((h) => h.startsWith(`${baseUrl}/pages/contact.html`)) && r.claims.length === 0,
        `doc ${docW}/${vw} ${JSON.stringify(r)}`);
      await page.close();
    }

    // Contact page without JS shows the full canonical details and fits.
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setViewport({ width, height: 900 });
    await page.goto(url("pages/contact.html"), { waitUntil: "networkidle0" });
    const { docW, vw } = await horizontalOverflow(page);
    const c = await page.evaluate(() => ({
      phone: document.querySelector('main [data-cafe="phone"]').getBoundingClientRect().width > 0,
      hours: document.querySelectorAll("main [data-opening-hours] > div").length,
      noscript: !!document.querySelector("noscript"),
    }));
    check(`no-JS ${width}px contact page: no overflow; details and hours visible`, docW === vw && c.phone && c.hours > 0 && c.noscript, `doc ${docW}/${vw} ${JSON.stringify(c)}`);
    await page.close();
  }

  // Fallback destinations resolve.
  for (const target of ["pages/contact.html"]) {
    const res = await fetch(url(target));
    check(`fallback destination resolves: ${target}`, res.ok, String(res.status));
  }
}
