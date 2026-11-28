/**
 * Homepage regression suite (Milestone 2).
 */
import { WIDTHS, wait, loadAllImages, horizontalOverflow, mobileNavWorks, internalLinks, importProjectModule, readProjectFile } from "../support/harness.mjs";

export default async function run({ check, openPage, url, shot, baseUrl, subfolderUrl }) {
  const HOME = url("index.html");

  /* ---------- Responsive ---------- */
  for (const width of WIDTHS) {
    const { page, errors } = await openPage(HOME, { width });
    await loadAllImages(page);

    const { docW, vw } = await horizontalOverflow(page);
    check(`${width}px: no horizontal overflow`, docW === vw, `doc ${docW} vs viewport ${vw}`);

    const info = await page.evaluate(() => ({
      broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src),
      nav: !!document.querySelector(".site-header"),
      footer: !!document.querySelector(".site-footer"),
      year: document.querySelector("[data-current-year]")?.textContent,
      current: [...document.querySelectorAll('[aria-current="page"]')].map((a) => a.textContent.trim()),
      menuHref: document.querySelector('.nav-links a[href*="menu"]')?.href,
      toggleVisible: getComputedStyle(document.querySelector(".nav-toggle")).display !== "none",
    }));
    check(`${width}px: no broken images`, info.broken.length === 0, info.broken.join(", "));
    check(`${width}px: navbar and footer load`, info.nav && info.footer);
    check(`${width}px: footer shows current year`, info.year === String(new Date().getFullYear()), info.year);
    check(`${width}px: Home marked current`, info.current.join() === "Home", info.current.join());
    check(`${width}px: nav links resolve against site root`, info.menuHref === `${baseUrl}/pages/menu.html`, info.menuHref);

    const visit = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const card = document.querySelector(".visit-card");
      return {
        rows: document.querySelectorAll("#visit .hours-list > div").length,
        filled: !!document.querySelector('#visit [data-cafe="phone"][href^="tel:"]'),
        overflow: [...card.querySelectorAll("*")].filter((el) => el.getBoundingClientRect().right > vw + 1).length,
      };
    });
    check(`${width}px: Visit section shows hours and contact details and fits`, visit.rows >= 1 && visit.filled && visit.overflow === 0, JSON.stringify(visit));

    await page.screenshot({ path: shot(`full-${width}.png`), fullPage: true });

    const headerTop = await page.evaluate(async () => {
      window.scrollTo(0, 2000);
      await new Promise((r) => setTimeout(r, 100));
      return document.querySelector(".site-header").getBoundingClientRect().top;
    });
    check(`${width}px: header sticks to top on scroll`, headerTop === 0, `top=${headerTop}`);

    if (width <= 768) {
      check(`${width}px: menu toggle visible`, info.toggleVisible);
      const nav = await mobileNavWorks(page);
      check(`${width}px: mobile nav opens (Enter) and closes (Escape) with focus handling`, nav.ok, nav.ok ? "" : nav.detail);
    } else {
      check(`${width}px: menu toggle hidden on desktop`, !info.toggleVisible);
    }

    check(`${width}px: no console/network errors`, errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Visit section: single source of café details ---------- */
  {
    const { CAFE_INFO } = await importProjectModule("js/data/cafe-info.js");

    // Expected grouped hours, computed independently of the site code.
    const fmt = (t) => t.replace(/^0/, "");
    const DAY = { 0: "Sunday", 1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday", 6: "Saturday" };
    const groups = [];
    for (const d of [1, 2, 3, 4, 5, 6, 0]) {
      const h = CAFE_INFO.openingHours[d];
      const value = h ? `${fmt(h.open)} – ${fmt(h.close)}` : "Closed";
      const last = groups[groups.length - 1];
      if (last && last.value === value) last.days.push(d);
      else groups.push({ days: [d], value });
    }
    const expectedHours = groups.map(({ days, value }) =>
      `${days.length === 1 ? DAY[days[0]] : `${DAY[days[0]]} – ${DAY[days[days.length - 1]]}`} ${value}`);

    const { page, errors } = await openPage(HOME);
    const v = await page.evaluate(() => {
      const visit = document.querySelector("#visit");
      const notice = visit.querySelector("[data-cafe-placeholder]");
      return {
        address: visit.querySelector('[data-cafe="address"]').innerHTML.trim(),
        phone: [visit.querySelector('[data-cafe="phone"]').textContent, visit.querySelector('[data-cafe="phone"]').getAttribute("href")],
        email: [visit.querySelector('[data-cafe="email"]').textContent, visit.querySelector('[data-cafe="email"]').getAttribute("href")],
        hours: [...visit.querySelectorAll(".hours-list > div")].map((r) => `${r.querySelector("dt").textContent} ${r.querySelector("dd").textContent}`),
        holidayNote: visit.querySelector(".visit-hours-note")?.textContent.trim(),
        noticeVisible: !!notice && !notice.hidden && !!notice.offsetParent,
      };
    });
    check("Visit: address from cafe-info.js", v.address === CAFE_INFO.address.lines.join("<br>"), v.address);
    check("Visit: phone from cafe-info.js with a tel: link (non-breaking)",
      v.phone[0].replace(/\u00A0/g, " ") === CAFE_INFO.phone.display && !v.phone[0].includes(" ") && v.phone[1] === CAFE_INFO.phone.href && /^tel:\+?\d+$/.test(v.phone[1]),
      JSON.stringify(v.phone));
    check("Visit: email from cafe-info.js with a mailto: link",
      v.email[0] === CAFE_INFO.email && v.email[1] === `mailto:${CAFE_INFO.email}` && /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email[1]), JSON.stringify(v.email));
    check("Visit: grouped opening hours from cafe-info.js (full day names)", JSON.stringify(v.hours) === JSON.stringify(expectedHours), v.hours.join(" | "));
    check("Visit: no invented bank-holiday hours; accurate holiday note shown",
      !v.hours.some((h) => /holiday/i.test(h)) && v.holidayNote === "Hours may change on public holidays.", v.holidayNote);
    check("Visit: placeholder label follows CAFE_INFO.isPlaceholder", v.noticeVisible === CAFE_INFO.isPlaceholder);
    check("Visit: no console/network errors", errors.length === 0, errors.join(" | "));
    await page.close();

    // The homepage source must not carry its own copy of the details.
    const source = readProjectFile("index.html");
    const hardCoded = [
      ...CAFE_INFO.address.lines,
      CAFE_INFO.email,
      CAFE_INFO.phone.display,
      CAFE_INFO.phone.display.replace(/ /g, "&nbsp;"),
      CAFE_INFO.phone.href,
      ...Object.values(CAFE_INFO.openingHours).filter(Boolean).flatMap((h) => [fmt(h.open), fmt(h.close)]),
    ].filter((value) => source.includes(value));
    check("index.html contains no hard-coded café details", hardCoded.length === 0, hardCoded.join(", "));

    // Without JavaScript, the fallbacks point to the Contact page (no duplicated values).
    const noJs = await page.browser().newPage();
    await noJs.setJavaScriptEnabled(false);
    await noJs.goto(HOME, { waitUntil: "networkidle0" });
    const fallback = await noJs.evaluate(() =>
      [...document.querySelectorAll("#visit .visit-details a")].map((a) => [a.textContent.trim(), a.href]));
    await noJs.close();
    const fallbackOk = fallback.length === 4 && fallback.every(([, href]) => href.startsWith(`${baseUrl}/pages/contact.html`));
    const fallbackLinks = [...new Set(fallback.map(([, href]) => href.split("#")[0]))];
    const reachable = [];
    for (const link of fallbackLinks) reachable.push((await fetch(link)).ok);
    check("no-JS fallback links to the Contact page instead of repeating details", fallbackOk && reachable.every(Boolean), JSON.stringify(fallback));
  }

  /* ---------- Hero opening-days highlight (derived from cafe-info.js) ---------- */
  {
    const { CAFE_INFO } = await importProjectModule("js/data/cafe-info.js");
    const { openDaysLabel, todayHoursLabel, openDaysCount } = await importProjectModule("js/components/cafe-details.js");

    // Unit checks: the claim is never stronger than the configured hours.
    const week = (open) => Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, open.includes(d) ? { open: "09:00", close: "17:00" } : null]));
    check("openDaysLabel: 7 configured days → 'Open 7 days'", openDaysLabel(week([0, 1, 2, 3, 4, 5, 6])) === "Open 7 days");
    check("openDaysLabel: 6 days → 'Open 6 days a week'", openDaysLabel(week([1, 2, 3, 4, 5, 6])) === "Open 6 days a week");
    check("openDaysLabel: 1 day → 'Open 1 day a week'", openDaysLabel(week([6])) === "Open 1 day a week");
    check("openDaysLabel: no hours → neutral 'Opening hours coming soon'", openDaysLabel(week([])) === "Opening hours coming soon");
    check("todayHoursLabel: open day and closed day",
      todayHoursLabel(week([6]), new Date(2026, 10, 28)) === "Today 9:00 – 17:00" && todayHoursLabel(week([6]), new Date(2026, 10, 29)) === "Closed today");

    const { page, errors } = await openPage(HOME);
    const hero = await page.evaluate(() => ({
      claim: document.querySelector('[data-cafe="open-days"]').textContent,
      today: document.querySelector('[data-cafe="today-hours"]').textContent,
    }));
    const configuredDays = Object.values(CAFE_INFO.openingHours).filter(Boolean).length;
    const expectedToday = await page.evaluate(() => new Date().getDay()).then((d) => {
      const h = CAFE_INFO.openingHours[d];
      return h ? `Today ${h.open.replace(/^0/, "")} – ${h.close.replace(/^0/, "")}` : "Closed today";
    });
    check("hero claim matches the number of configured opening days",
      openDaysCount() === configuredDays && hero.claim === (configuredDays === 7 ? "Open 7 days" : openDaysLabel()), `${hero.claim} (${configuredDays} days configured)`);
    check("hero shows today's hours from cafe-info.js", hero.today === expectedToday, hero.today);
    check("index.html does not hard-code an opening-days claim", !/Open \d+ days|Breakfast to late afternoon/.test(readProjectFile("index.html")));
    check("hero: no console/network errors", errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Internal links ---------- */
  {
    const { page } = await openPage(HOME);
    const links = await internalLinks(page, baseUrl);
    const bad = [];
    for (const link of links) {
      const res = await fetch(link);
      if (!res.ok) bad.push(`${res.status} ${link}`);
    }
    check(`internal links resolve (${links.length})`, bad.length === 0, bad.join(", "));
    await page.close();
  }

  /* ---------- Keyboard ---------- */
  {
    const { page } = await openPage(HOME);
    const order = [];
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press("Tab");
      order.push(await page.evaluate(() => document.activeElement.textContent.trim().replace(/\s+/g, " ")));
    }
    const expected = ["Skip to main content", "Reserve your table →", "FlavourWavez", "Home", "Menu", "Our Story", "Gallery", "Contact", "Reserve a Table", "Explore the Menu"];
    check("desktop tab order", JSON.stringify(order) === JSON.stringify(expected), order.join(" | "));

    await page.reload({ waitUntil: "networkidle0" });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await wait(200);
    check("skip link moves focus to main content", (await page.evaluate(() => document.activeElement.id)) === "main");
    await page.close();
  }

  /* ---------- Subfolder hosting ---------- */
  if (subfolderUrl) {
    for (const entry of [`${subfolderUrl}/index.html`, `${subfolderUrl}/`]) {
      const { page, errors } = await openPage(entry);
      const r = await page.evaluate(() => ({
        nav: !!document.querySelector(".site-header"),
        footer: !!document.querySelector(".site-footer"),
        current: document.querySelector("[aria-current]")?.textContent,
        home: document.querySelector(".brand").href,
        menu: document.querySelector('.nav-links a[href*="menu"]').href,
      }));
      check(`subfolder ${entry.replace(baseUrl, "")}: nav/footer/current/links`,
        r.nav && r.footer && r.current === "Home" && r.home === `${subfolderUrl}/index.html` && r.menu === `${subfolderUrl}/pages/menu.html`,
        JSON.stringify(r));
      check(`subfolder ${entry.replace(baseUrl, "")}: no errors`, errors.length === 0, errors.join(" | "));
      await page.close();
    }
  }
}
