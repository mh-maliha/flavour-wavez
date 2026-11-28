/**
 * About / Our Story page regression suite (Milestone 4).
 */
import { WIDTHS, loadAllImages, horizontalOverflow, mobileNavWorks, internalLinks, readProjectFile } from "../support/harness.mjs";

export default async function run({ check, openPage, url, shot, baseUrl, subfolderUrl }) {
  const ABOUT = url("pages/about.html");

  /* ---------- Structure & content (1280px) ---------- */
  {
    const { page, errors } = await openPage(ABOUT);
    await loadAllImages(page);
    const s = await page.evaluate(() => {
      const levels = [...document.querySelectorAll("main h1, main h2, main h3, main h4")].map((h) => Number(h.tagName[1]));
      const skipped = levels.some((level, i) => i > 0 && level - levels[i - 1] > 1);
      const imgs = [...document.querySelectorAll("main img")];
      const text = (el) => el.textContent.replace(/\s+/g, " ").trim();
      return {
        h1: [...document.querySelectorAll("h1")].map(text),
        h2: [...document.querySelectorAll("main h2")].map(text),
        skipped,
        firstLevel: levels[0],
        eyebrow: document.querySelector(".about-hero .eyebrow").textContent.trim(),
        current: [...document.querySelectorAll('[aria-current="page"]')].map((a) => a.textContent.trim()),
        footer: !!document.querySelector(".site-footer"),
        imgCount: imgs.length,
        weakAlt: imgs.filter((i) => !i.alt || i.alt.length < 20).length,
        srcs: imgs.map((i) => i.currentSrc.split("?")[0]),
        broken: imgs.filter((i) => i.naturalWidth === 0).length,
        ctas: [...document.querySelectorAll(".about-cta-actions a")].map((a) => [a.textContent.trim(), a.href]),
        scripts: [...document.querySelectorAll("script")].map((el) => el.getAttribute("src")),
        draftBadge: !!document.querySelector(".story-notice .badge"),
      };
    });
    check("single h1 with required text", s.h1.length === 1 && s.h1[0] === "More than a café. A feeling.", s.h1.join());
    check("hero eyebrow 'Our story'", s.eyebrow.toLowerCase() === "our story");
    check("story heading", s.h2.includes("A little story behind the flavour."));
    check("CTA heading", s.h2.includes("Your next favourite moment starts here."));
    check("heading levels never skip", !s.skipped && s.firstLevel === 1, s.h2.join(" | "));
    check("draft story clearly labelled", s.draftBadge);
    check("navbar: Our Story marked current", s.current.join() === "Our Story", s.current.join());
    check("footer loaded", s.footer);
    check("all images load", s.broken === 0, `${s.imgCount} images`);
    check("all images have descriptive alt text", s.weakAlt === 0);
    check("no repeated images on the page", new Set(s.srcs).size === s.srcs.length);
    check("CTA buttons present and linked",
      s.ctas.map((c) => c[0]).join("|") === "Explore Our Menu|Reserve a Table" &&
      s.ctas[0][1] === `${baseUrl}/pages/menu.html` && s.ctas[1][1] === `${baseUrl}/pages/reservation.html`,
      JSON.stringify(s.ctas));
    check("only the shared main.js is loaded (no page JS needed)", s.scripts.join() === "../js/main.js", s.scripts.join());
    check("no console/network errors", errors.length === 0, errors.join(" | "));

    // About photos should be unique to this page.
    const elsewhere = readProjectFile("index.html") + readProjectFile("pages/menu.html") + readProjectFile("js/data/menu-data.js");
    const reused = s.srcs.map((u) => u.match(/photo-([\w-]+)/)?.[1]).filter((id) => id && elsewhere.includes(id));
    check("images not reused from homepage/menu", reused.length === 0, reused.join());

    // Contrast of value cards and the dark philosophy section.
    const contrast = await page.evaluate(() => {
      const lum = (c) => {
        const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => {
          v /= 255;
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = (a, b) => {
        const [x, y] = [lum(a), lum(b)];
        return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      };
      const cards = [...document.querySelectorAll(".special-card")].map((card) => {
        const bg = getComputedStyle(card).backgroundColor;
        return [card.className.split("--")[1], ...["h3", "p"].map((t) => ratio(getComputedStyle(card.querySelector(t)).color, bg))];
      });
      const darkBg = getComputedStyle(document.querySelector(".philosophy")).backgroundColor;
      const dark = [...document.querySelectorAll(".philosophy p, .principle h3")].slice(0, 2).map((el) => ["philosophy", ratio(getComputedStyle(el).color, darkBg)]);
      return [...cards, ...dark].map(([name, ...values]) => [name, ...values.map((v) => Number(v.toFixed(2)))]);
    });
    check("value-card and dark-section text contrast ≥ 4.5:1", contrast.every(([, ...v]) => v.every((x) => x >= 4.5)), JSON.stringify(contrast));
    await page.close();
  }

  /* ---------- Links ---------- */
  {
    const { page } = await openPage(ABOUT);
    const links = await internalLinks(page, baseUrl);
    const bad = [];
    for (const link of links) {
      const res = await fetch(link);
      if (!res.ok) bad.push(`${res.status} ${link}`);
    }
    check(`internal links resolve (${links.length})`, bad.length === 0, bad.join(", "));
    await page.click('.about-cta-actions a[href$="menu.html"]');
    await page.waitForSelector(".menu-item", { timeout: 15000 });
    check("CTA 'Explore Our Menu' opens a working menu", page.url().endsWith("/pages/menu.html"));
    await page.close();
  }

  /* ---------- Responsive ---------- */
  for (const width of WIDTHS) {
    const { page, errors } = await openPage(ABOUT, { width });
    await loadAllImages(page);
    const { docW, vw } = await horizontalOverflow(page);
    const info = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll("main img")];
      return {
        broken: imgs.filter((i) => i.naturalWidth === 0).length,
        squashed: imgs.filter((i) => i.getBoundingClientRect().width < 60 || i.getBoundingClientRect().height < 60).length,
        tiny: [...document.querySelectorAll("main p, main li, main h3")].filter((el) => parseFloat(getComputedStyle(el).fontSize) < 12).length,
        h1: parseFloat(getComputedStyle(document.querySelector("h1")).fontSize),
        cardCols: getComputedStyle(document.querySelector(".special-grid")).gridTemplateColumns.split(" ").length,
      };
    });
    check(`${width}px: no horizontal overflow`, docW === vw, `doc ${docW}/${vw}, h1 ${info.h1}px, value-card columns ${info.cardCols}`);
    check(`${width}px: images load at sensible sizes`, info.broken === 0 && info.squashed === 0);
    check(`${width}px: no text below 12px`, info.tiny === 0);
    await page.screenshot({ path: shot(`full-${width}.png`), fullPage: true });
    if (width <= 768) {
      const nav = await mobileNavWorks(page);
      check(`${width}px: mobile nav opens/closes`, nav.ok, nav.ok ? "" : nav.detail);
    }
    check(`${width}px: no console/network errors`, errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Subfolder hosting ---------- */
  if (subfolderUrl) {
    const { page, errors } = await openPage(`${subfolderUrl}/pages/about.html`);
    await loadAllImages(page);
    const r = await page.evaluate(() => ({
      nav: !!document.querySelector(".site-header"),
      footer: !!document.querySelector(".site-footer"),
      current: document.querySelector("[aria-current]")?.textContent,
      home: document.querySelector(".brand").href,
      cta: document.querySelector(".about-cta-actions a").href,
      broken: [...document.images].filter((i) => i.naturalWidth === 0).length,
    }));
    check("subfolder: nav/footer/current/links/images",
      r.nav && r.footer && r.current === "Our Story" && r.home === `${subfolderUrl}/index.html` && r.cta === `${subfolderUrl}/pages/menu.html` && r.broken === 0,
      JSON.stringify(r));
    check("subfolder: no errors", errors.length === 0, errors.join(" | "));
    await page.close();
  }

}
