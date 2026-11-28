/**
 * Gallery page regression suite (Milestone 5): content, filters, lightbox,
 * fallbacks, responsiveness, CTA and subfolder hosting.
 * Grid packing (holes / cell shapes / resize) lives in gallery-layout.test.mjs.
 */
import { WIDTHS, wait, loadAllImages, horizontalOverflow, mobileNavWorks, internalLinks, importProjectModule } from "../support/harness.mjs";

const CONTROL_LABELS = ["Close photo viewer", "Previous photo", "Next photo"];

const ids = (page) => page.$$eval(".gallery-item", (b) => b.map((x) => x.dataset.id));
const pressed = (page) => page.$$eval('[data-category][aria-pressed="true"]', (b) => b.map((x) => x.dataset.category));
const lightbox = (page) =>
  page.evaluate(() => ({
    open: document.querySelector("[data-lightbox]").open,
    title: document.querySelector("[data-lightbox-title]").textContent,
    counter: document.querySelector("[data-lightbox-counter]").textContent,
    alt: document.querySelector(".lightbox-image")?.alt,
    focus: document.activeElement?.getAttribute("aria-label") || document.activeElement?.dataset?.id || document.activeElement?.tagName,
    locked: document.documentElement.classList.contains("is-scroll-locked") && getComputedStyle(document.documentElement).overflow === "hidden",
  }));

export default async function run({ check, openPage, url, shot, baseUrl, subfolderUrl }) {
  const GALLERY = url("pages/gallery.html");
  const data = await importProjectModule("js/data/gallery-data.js");
  const TOTAL = data.GALLERY_IMAGES.length;

  /* ---------- Structure, images, filters (1280px) ---------- */
  {
    const { page, errors } = await openPage(GALLERY);
    await loadAllImages(page, ".gallery-item img");
    const s = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll(".gallery-item img")];
      return {
        h1: document.querySelector("h1").textContent.replace(/\s+/g, " ").trim(),
        eyebrow: document.querySelector(".gallery-hero .eyebrow").textContent.trim(),
        current: [...document.querySelectorAll('[aria-current="page"]')].map((a) => a.textContent.trim()),
        footer: !!document.querySelector(".site-footer"),
        loaded: document.querySelectorAll(".gallery-item.is-loaded").length,
        missing: document.querySelectorAll(".gallery-item.is-missing").length,
        broken: imgs.filter((i) => i.complete && i.naturalWidth === 0).length,
        goodAlts: imgs.every((i) => i.alt.length > 20),
        loading: imgs.map((i) => i.loading),
        dims: imgs.every((i) => i.getAttribute("width") && i.getAttribute("height")),
        shapes: [...document.querySelectorAll(".gallery-cell")].map((c) => c.className.split("--")[1]),
        gridTop: Math.round(document.querySelector(".gallery-grid").getBoundingClientRect().top + scrollY),
        headings: [...document.querySelectorAll("main h1, main h2, main h3")].map((h) => h.tagName),
      };
    });
    check("hero: eyebrow and heading", s.eyebrow.toLowerCase() === "our gallery" && s.h1 === "A little taste of the good life.", s.h1);
    check("hero is compact: photos start in the first viewport", s.gridTop < 900, `grid top at ${s.gridTop}px`);
    check("heading hierarchy (h1 → h2)", s.headings[0] === "H1" && !s.headings.includes("H3"), s.headings.join(","));
    check("navbar: Gallery marked current", s.current.join() === "Gallery", s.current.join());
    check("footer loaded", s.footer);
    check(`all ${TOTAL} photos render`, (await ids(page)).length === TOTAL);
    check("all photos loaded (none broken, no fallback needed)", s.loaded === TOTAL && s.missing === 0 && s.broken === 0, `loaded ${s.loaded}`);
    check("descriptive alt text on every photo", s.goodAlts);
    check("first 6 eager, the rest lazy-loaded", s.loading.slice(0, 6).every((l) => l === "eager") && s.loading.slice(6).every((l) => l === "lazy"));
    check("width/height set on every photo", s.dims);
    check("varied editorial layout", new Set(s.shapes).size >= 3, [...new Set(s.shapes)].join(","));
    check("no repeated photos in data", new Set(data.GALLERY_IMAGES.map((i) => i.image)).size === TOTAL);
    check("only All pressed initially", JSON.stringify(await pressed(page)) === '["all"]');

    for (const cat of data.GALLERY_CATEGORIES) {
      await page.click(`[data-category="${cat.id}"]`);
      await wait(100);
      const got = await ids(page);
      const expected = data.GALLERY_IMAGES.filter((i) => i.category === cat.id).map((i) => i.id);
      const p = await pressed(page);
      check(`filter ${cat.label}`, JSON.stringify(got) === JSON.stringify(expected) && p.length === 1 && p[0] === cat.id,
        `${got.length}/${expected.length}, url=${new URL(page.url()).search}`);
    }
    await page.click('[data-category="all"]');
    await wait(100);
    check("All restores the full gallery", (await ids(page)).length === TOTAL && (await pressed(page))[0] === "all" && new URL(page.url()).search === "");

    await page.focus('[data-category="all"]');
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await wait(100);
    check("filters keyboard operable (Tab + Enter)", (await pressed(page))[0] === "coffee-drinks");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await wait(100);
    check("filters keyboard operable (Space)", (await pressed(page))[0] === "food-desserts");
    await page.click('[data-category="all"]');
    await wait(100);

    /* ---------- Lightbox ---------- */
    const allIds = await ids(page);
    await page.focus(`.gallery-item[data-id="${allIds[2]}"]`);
    await page.keyboard.press("Enter");
    await wait(400);
    let L = await lightbox(page);
    check("opens via keyboard on the selected photo", L.open && L.title === data.GALLERY_IMAGES[2].title && L.counter === `3 of ${TOTAL}`, `${L.title} ${L.counter}`);
    check("lightbox image has alt text", L.alt === data.GALLERY_IMAGES[2].alt);
    check("focus moves to the Close button", L.focus === "Close photo viewer", L.focus);
    check("background scroll locked", L.locked);
    const y0 = await page.evaluate(() => scrollY);
    await page.mouse.move(640, 450);
    await page.mouse.wheel({ deltaY: 800 });
    await wait(300);
    check("mouse wheel doesn't scroll the page while open", (await page.evaluate(() => scrollY)) === y0);
    // (Space is not used here: it would activate the focused Close button.)
    await page.keyboard.press("PageDown");
    await page.keyboard.press("End");
    await wait(200);
    check("PageDown/End don't scroll the page while open", (await page.evaluate(() => scrollY)) === y0);
    await wait(800);
    check("lightbox image loads",
      await page.$eval("[data-lightbox-frame]", (f) => !f.classList.contains("is-loading") && !f.classList.contains("is-missing") && f.querySelector("img").naturalWidth > 0));
    await page.screenshot({ path: shot("lightbox-1280.png") });

    await page.keyboard.press("ArrowRight");
    await wait(150);
    L = await lightbox(page);
    check("ArrowRight → next photo", L.title === data.GALLERY_IMAGES[3].title && L.counter === `4 of ${TOTAL}`, L.counter);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await wait(150);
    check("ArrowLeft → previous photo", (await lightbox(page)).counter === `2 of ${TOTAL}`);
    await page.click("[data-lightbox-next]");
    await wait(150);
    check("Next button", (await lightbox(page)).counter === `3 of ${TOTAL}`);
    await page.click("[data-lightbox-prev]");
    await wait(150);
    check("Previous button", (await lightbox(page)).counter === `2 of ${TOTAL}`);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await wait(150);
    check("wraps from first to last", (await lightbox(page)).counter === `${TOTAL} of ${TOTAL}`);
    await page.keyboard.press("ArrowRight");
    await wait(150);
    check("wraps from last to first", (await lightbox(page)).counter === `1 of ${TOTAL}`);

    await page.focus("[data-lightbox-close]");
    const sequence = [];
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      sequence.push(await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
    }
    check("Tab cycles inside the lightbox", sequence.every((l) => CONTROL_LABELS.includes(l)), sequence.join(" → "));
    await page.keyboard.down("Shift");
    await page.keyboard.press("Tab");
    await page.keyboard.up("Shift");
    const back = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
    check("Shift+Tab stays inside the lightbox", CONTROL_LABELS.includes(back), back);
    const ring = await page.evaluate(() => {
      const b = document.querySelector("[data-lightbox-next]");
      b.focus();
      const st = getComputedStyle(b);
      return document.activeElement === b && st.outlineStyle !== "none" && st.outlineWidth !== "0px";
    });
    check("lightbox controls show a visible focus ring", ring);

    await page.keyboard.press("Escape");
    await wait(300);
    L = await lightbox(page);
    check("Escape closes", !L.open);
    check("focus returns to the opening photo", L.focus === allIds[2], L.focus);
    check("scroll unlocked after closing", !L.locked && (await page.evaluate(() => getComputedStyle(document.documentElement).overflow)) !== "hidden");

    await page.click(`.gallery-item[data-id="${allIds[0]}"]`);
    await wait(300);
    await page.click("[data-lightbox-close]");
    await wait(300);
    L = await lightbox(page);
    check("Close button closes and restores focus", !L.open && L.focus === allIds[0], L.focus);

    await page.click(`.gallery-item[data-id="${allIds[1]}"]`);
    await wait(300);
    await page.mouse.click(20, 450); // dark area left of the controls
    await wait(300);
    L = await lightbox(page);
    check("backdrop click closes and restores focus", !L.open && L.focus === allIds[1], L.focus);

    await page.click(`.gallery-item[data-id="${allIds[1]}"]`);
    await wait(300);
    await page.click(".lightbox-title");
    await wait(200);
    check("clicking the caption does not close", (await lightbox(page)).open);
    await page.keyboard.press("Escape");
    await wait(200);

    await page.click('[data-category="moments"]');
    await wait(100);
    const moments = await ids(page);
    await page.click(`.gallery-item[data-id="${moments[0]}"]`);
    await wait(300);
    check("lightbox navigates within the active filter", (await lightbox(page)).counter === `1 of ${moments.length}`);
    await page.keyboard.press("Escape");
    await wait(200);

    check("no console/network errors", errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Failed image fallback ---------- */
  {
    const first = data.GALLERY_IMAGES[0];
    const photoId = first.image.split("photo-")[1];
    const { page, errors } = await openPage(GALLERY, { block: (u) => u.includes(photoId), ignoreFailed: (u) => u.includes(photoId) });
    await wait(800);
    const st = await page.evaluate(() => ({
      missing: [...document.querySelectorAll(".gallery-item.is-missing")].map((b) => b.dataset.id),
      imgHidden: getComputedStyle(document.querySelector(".gallery-item.is-missing img")).visibility,
    }));
    check("failed grid photo shows branded placeholder (no broken icon)", st.missing.join() === first.id && st.imgHidden === "hidden", JSON.stringify(st));
    await page.click(".gallery-item.is-missing");
    await wait(800);
    const f = await page.$eval("[data-lightbox-frame]", (fr) => ({
      missing: fr.classList.contains("is-missing"),
      fallback: getComputedStyle(fr.querySelector(".lightbox-fallback")).display,
    }));
    check("failed lightbox photo shows fallback", f.missing && f.fallback === "block", JSON.stringify(f));
    await page.screenshot({ path: shot("fallback.png") });
    // Chrome logs the deliberately blocked request as net::ERR_FAILED; anything else is unexpected.
    const unexpected = errors.filter((e) => !e.includes("net::ERR_FAILED"));
    check("no unexpected errors with a blocked photo", unexpected.length === 0, unexpected.join(" | "));
    await page.close();
  }

  /* ---------- Deep link ---------- */
  {
    const { page } = await openPage(`${GALLERY}?category=interiors`);
    check("deep link ?category=interiors",
      (await pressed(page))[0] === "interiors" && (await ids(page)).length === data.GALLERY_IMAGES.filter((i) => i.category === "interiors").length);
    await page.close();
  }

  /* ---------- Responsive + touch ---------- */
  for (const width of WIDTHS) {
    const mobile = width <= 768;
    const { page, errors } = await openPage(GALLERY, { width, height: mobile ? 844 : 900, mobile });
    await loadAllImages(page, ".gallery-item img");
    const { docW, vw } = await horizontalOverflow(page);
    const info = await page.evaluate(() => ({
      cols: getComputedStyle(document.querySelector(".gallery-grid")).gridTemplateColumns.split(" ").length,
      loaded: document.querySelectorAll(".gallery-item.is-loaded").length,
      tiny: [...document.querySelectorAll(".gallery-cell")].filter((c) => c.getBoundingClientRect().width < 100).length,
    }));
    check(`${width}px: no horizontal overflow`, docW === vw, `doc ${docW}/${vw}, ${info.cols} columns`);
    check(`${width}px: all photos loaded`, info.loaded === TOTAL && info.tiny === 0, `${info.loaded}/${TOTAL}`);
    await page.screenshot({ path: shot(`full-${width}.png`), fullPage: true });

    const firstItem = await page.$(".gallery-item");
    if (mobile) await firstItem.tap();
    else await firstItem.click();
    await wait(900);
    const fit = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const inView = (el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.left >= 0 && r.right <= vw && r.top >= 0 && r.bottom <= vh;
      };
      return {
        open: document.querySelector("[data-lightbox]").open,
        controls: ["[data-lightbox-close]", "[data-lightbox-prev]", "[data-lightbox-next]", ".lightbox-title"].every((sel) => inView(document.querySelector(sel))),
        imgH: Math.round(document.querySelector(".lightbox-image").getBoundingClientRect().height),
        overflowX: document.documentElement.scrollWidth > vw,
      };
    });
    check(`${width}px: lightbox fits the viewport with all controls visible`, fit.open && fit.controls && fit.imgH > 150 && !fit.overflowX, JSON.stringify(fit));
    await page.screenshot({ path: shot(`lightbox-${width}.png`) });

    if (mobile) {
      const before = await page.$eval("[data-lightbox-counter]", (e) => e.textContent);
      const cdp = await page.createCDPSession();
      const y = 400;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: width * 0.8, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: width * 0.5, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: width * 0.2, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await wait(200);
      const after = await page.$eval("[data-lightbox-counter]", (e) => e.textContent);
      check(`${width}px: swipe left goes to the next photo`, before === `1 of ${TOTAL}` && after === `2 of ${TOTAL}`, `${before} → ${after}`);
      await (await page.$("[data-lightbox-close]")).tap();
      await wait(300);
      check(`${width}px: Close works by tap`, !(await page.$eval("[data-lightbox]", (d) => d.open)));
      const nav = await mobileNavWorks(page);
      check(`${width}px: mobile nav opens/closes`, nav.ok, nav.ok ? "" : nav.detail);
    } else {
      await page.keyboard.press("Escape");
      await wait(200);
    }
    check(`${width}px: no console/network errors`, errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- CTA + links ---------- */
  {
    const { page } = await openPage(GALLERY);
    const ctas = await page.$$eval(".gallery-cta-actions a", (a) => a.map((x) => [x.textContent.trim(), x.href]));
    check("CTA buttons present and linked",
      ctas.map((c) => c[0]).join("|") === "Explore Our Menu|Our Story" && ctas[0][1] === `${baseUrl}/pages/menu.html` && ctas[1][1] === `${baseUrl}/pages/about.html`,
      JSON.stringify(ctas));
    const links = await internalLinks(page, baseUrl);
    const bad = [];
    for (const link of links) {
      const res = await fetch(link);
      if (!res.ok) bad.push(`${res.status} ${link}`);
    }
    check(`internal links resolve (${links.length})`, bad.length === 0, bad.join(", "));
    await page.click('.gallery-cta-actions a[href$="menu.html"]');
    await page.waitForSelector(".menu-item", { timeout: 15000 });
    check("CTA → working menu page", page.url().endsWith("/pages/menu.html"));
    // Navigate directly rather than goBack(): bfcache restores don't fire load events.
    await page.goto(GALLERY, { waitUntil: "networkidle0" });
    await page.click('.gallery-cta-actions a[href$="about.html"]');
    await page.waitForSelector(".about-hero", { timeout: 15000 });
    check("CTA → working About page", page.url().endsWith("/pages/about.html"));
    await page.close();
  }

  /* ---------- Subfolder hosting ---------- */
  if (subfolderUrl) {
    const { page, errors } = await openPage(`${subfolderUrl}/pages/gallery.html`);
    await loadAllImages(page, ".gallery-item img");
    const r = await page.evaluate(() => ({
      nav: !!document.querySelector(".site-header"),
      footer: !!document.querySelector(".site-footer"),
      current: document.querySelector("[aria-current]")?.textContent,
      home: document.querySelector(".brand").href,
      ctas: [...document.querySelectorAll(".gallery-cta-actions a")].map((a) => a.href),
      loaded: document.querySelectorAll(".gallery-item.is-loaded").length,
    }));
    check("subfolder: nav/footer/current/CTAs/photos",
      r.nav && r.footer && r.current === "Gallery" && r.home === `${subfolderUrl}/index.html` &&
      r.ctas.every((h) => h.startsWith(`${subfolderUrl}/pages/`)) && r.loaded === TOTAL,
      JSON.stringify(r));
    await page.click(".gallery-item");
    await wait(500);
    check("subfolder: lightbox works", await page.$eval("[data-lightbox]", (d) => d.open));
    check("subfolder: no errors", errors.length === 0, errors.join(" | "));
    await page.close();
  }
}
