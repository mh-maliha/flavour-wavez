/**
 * Homepage regression suite (Milestone 2).
 */
import { WIDTHS, wait, loadAllImages, horizontalOverflow, mobileNavWorks } from "../support/harness.mjs";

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
