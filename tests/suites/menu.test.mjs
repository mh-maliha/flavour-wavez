/**
 * Menu page regression suite (Milestone 3).
 */
import { WIDTHS, wait, loadAllImages, horizontalOverflow, mobileNavWorks, internalLinks, importProjectModule } from "../support/harness.mjs";

const cards = (page) =>
  page.$$eval(".menu-item", (els) =>
    els.map((e) => ({
      name: e.querySelector(".menu-item-name").textContent.trim(),
      cat: e.querySelector(".menu-card-category").textContent.trim(),
      price: e.querySelector(".menu-item-price").textContent.replace("Price:", "").trim(),
      unavailable: e.classList.contains("is-unavailable"),
      featured: e.classList.contains("menu-item--featured"),
      badge: !!e.querySelector(".menu-item-badge"),
      status: e.querySelector(".menu-item-status").textContent.trim(),
    }))
  );
const pressed = (page) => page.$$eval('[data-category][aria-pressed="true"]', (b) => b.map((x) => x.dataset.category));
const status = (page) => page.$eval("[data-menu-status]", (e) => e.textContent.trim());

/**
 * Click a category chip once any smooth scroll from the previous filter has
 * settled (clicking mid-scroll can land on the wrong, still-moving chip).
 */
async function clickFilter(page, id) {
  await page.waitForFunction(
    () => new Promise((resolve) => { const y = window.scrollY; setTimeout(() => resolve(window.scrollY === y), 120); }),
    { polling: 50, timeout: 5000 }
  );
  await page.click(`[data-category="${id}"]`);
  await page.waitForFunction((cat) => document.querySelector(`[data-category="${cat}"]`)?.getAttribute("aria-pressed") === "true", { timeout: 5000 }, id).catch(() => {});
}

/** Replace the search text the way a user would (clear, then type). */
async function search(page, text) {
  await page.$eval("#menuSearch", (i) => {
    i.value = "";
    i.dispatchEvent(new Event("input", { bubbles: true }));
  });
  if (text) await page.type("#menuSearch", text);
  await wait(50);
}

export default async function run({ check, openPage, url, shot, baseUrl, subfolderUrl }) {
  const MENU = url("pages/menu.html");
  const data = await importProjectModule("js/data/menu-data.js");
  const total = data.MENU_ITEMS.length;

  /* ---------- Functional (1280px) ---------- */
  {
    const { page, errors } = await openPage(MENU);

    let c = await cards(page);
    check("initial: all items rendered", c.length === total, `${c.length}/${total}`);
    check("initial: only 'All' pressed", JSON.stringify(await pressed(page)) === '["all"]');
    check("initial: status", (await status(page)) === `Showing ${total} items`, await status(page));
    check("navbar: Menu marked current", (await page.$$eval('[aria-current="page"]', (a) => a.map((x) => x.textContent.trim()))).join() === "Menu");
    check("footer loaded", !!(await page.$(".site-footer")));
    check("groups rendered in category order",
      (await page.$$eval(".menu-group-title", (h) => h.map((x) => x.textContent))).join("|") === data.MENU_CATEGORIES.map((x) => x.label).join("|"));
    check("price formatted in BDT", c.find((x) => x.name === "Choco Cloud Iced Coffee")?.price === "৳420");

    // Category filtering
    for (const cat of data.MENU_CATEGORIES) {
      await clickFilter(page, cat.id);
      c = await cards(page);
      const expected = data.MENU_ITEMS.filter((i) => i.category === cat.id).length;
      const p = await pressed(page);
      check(`filter ${cat.label}`, c.length === expected && c.every((x) => x.cat === cat.label) && p.length === 1 && p[0] === cat.id,
        `${c.length}/${expected} cards, pressed=${p}, url=${new URL(page.url()).search}`);
    }
    await clickFilter(page, "all");
    check("filter All restores", (await cards(page)).length === total);

    // Live search
    await search(page, "latte");
    c = await cards(page);
    const expLatte = data.MENU_ITEMS.filter((i) => `${i.name} ${i.description}`.toLowerCase().includes("latte")).length;
    check("search 'latte'", c.length === expLatte && c.length > 0, c.map((x) => x.name).join(", "));
    check("search highlights matches", (await page.$$eval(".menu-item mark", (m) => m.length)) > 0);
    check("clear button visible when there is a query", await page.$eval("[data-search-clear]", (b) => !b.hidden));
    await search(page, "cardamom");
    check("search by description ('cardamom')", (await cards(page)).map((x) => x.name).join() === "Masala Chai");
    await search(page, "iced coffee");
    check("multi-word search ('iced coffee')", (await cards(page)).map((x) => x.name).join() === "Choco Cloud Iced Coffee");
    await search(page, "MATCHA");
    check("case-insensitive search ('MATCHA')", (await cards(page)).length === 1);

    // Combined filter + search
    await search(page, "chocolate");
    const allChoc = (await cards(page)).length;
    await page.click('[data-category="desserts"]');
    await wait(80);
    c = await cards(page);
    check("combined: desserts + 'chocolate'", c.length > 0 && c.length < allChoc && c.every((x) => x.cat === "Desserts"),
      `${c.map((x) => x.name).join(", ")} (all categories: ${allChoc})`);
    check("combined: filter counts reflect search", (await page.$eval('[data-count-for="all"]', (e) => e.textContent.replace(/\D/g, ""))) === String(allChoc));
    check("combined: state mirrored to URL", new URL(page.url()).search === "?category=desserts&q=chocolate", new URL(page.url()).search);

    // Empty state suggesting other categories
    await page.click('[data-category="juices"]');
    await wait(80);
    check("empty: no cards", (await cards(page)).length === 0);
    const empty = await page.$eval("[data-menu-empty]", (e) => ({
      hidden: e.hidden,
      title: e.querySelector("h3").textContent,
      showAll: !e.querySelector('[data-action="show-all"]').hidden,
      showAllText: e.querySelector('[data-action="show-all"]').textContent,
    }));
    check("empty: state shown with message", !empty.hidden && empty.title.includes("chocolate"), empty.title);
    await page.screenshot({ path: shot("empty-1280.png") });
    check("empty: 'Search all categories' offered", empty.showAll && empty.showAllText === "Search all categories");
    await page.click('[data-action="show-all"]');
    await wait(80);
    check("empty: show-all switches to All and keeps query", (await pressed(page))[0] === "all" && (await cards(page)).length === allChoc);

    // No match + clearing
    await search(page, "pizza");
    check("no match 'pizza': empty state", (await cards(page)).length === 0 && !(await page.$eval("[data-menu-empty]", (e) => e.hidden)), await status(page));
    await page.click("[data-search-clear]");
    await wait(80);
    check("clear button resets search",
      (await cards(page)).length === total && (await page.$eval("#menuSearch", (i) => i.value)) === "" && (await page.$eval("[data-search-clear]", (b) => b.hidden)));
    check("clear button returns focus to input", (await page.evaluate(() => document.activeElement.id)) === "menuSearch");
    await search(page, "pizza");
    await page.click('[data-action="clear-search"]');
    await wait(80);
    check("empty-state 'Clear search' works", (await cards(page)).length === total);
    await search(page, "tea");
    await page.keyboard.press("Escape");
    await wait(80);
    check("Escape clears search", (await page.$eval("#menuSearch", (i) => i.value)) === "" && (await cards(page)).length === total);
    await page.keyboard.press("Enter");
    await wait(150);
    check("Enter in search doesn't navigate", new URL(page.url()).pathname.endsWith("/pages/menu.html") && (await cards(page)).length === total);

    // Featured & unavailable
    c = await cards(page);
    const expFeatured = data.MENU_ITEMS.filter((i) => i.featured).length;
    const expUnavailable = data.MENU_ITEMS.filter((i) => !i.available).length;
    check("featured: badge + class", c.filter((x) => x.featured && x.badge).length === expFeatured, c.filter((x) => x.featured).map((x) => x.name).join(", "));
    check("featured: Choco Cloud is featured", c.find((x) => x.name === "Choco Cloud Iced Coffee")?.featured);
    check("unavailable: visible and labelled", c.filter((x) => x.unavailable && x.status === "Currently unavailable").length === expUnavailable,
      c.filter((x) => x.unavailable).map((x) => x.name).join(", "));
    const unavailableFilter = await page.$eval(".menu-item.is-unavailable img", (i) => getComputedStyle(i).filter);
    check("unavailable: image greyscaled", unavailableFilter.includes("grayscale"), unavailableFilter);
    check("no order/checkout controls in cards", (await page.$$(".menu-item button, .menu-item a")).length === 0);

    // Keyboard on filters
    await page.focus('[data-category="all"]');
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const focusedCat = await page.evaluate(() => document.activeElement.dataset.category);
    await page.keyboard.press("Enter");
    await wait(80);
    check("keyboard: Tab moves between chips, Enter activates", focusedCat === "tea" && (await pressed(page))[0] === "tea", focusedCat);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await wait(80);
    check("keyboard: Space activates", (await pressed(page))[0] === "juices");

    // Signature spotlight
    check("signature spotlight rendered",
      await page.$eval("[data-signature]", (s) => !s.hidden && s.querySelector("h2").textContent.trim() === "Choco Cloud Iced Coffee"));
    await page.click('[data-category="all"]');
    await page.click("[data-signature-cta]");
    await wait(400);
    check("signature CTA filters to Coffee and focuses its chip",
      (await pressed(page))[0] === "coffee" && (await page.evaluate(() => document.activeElement.dataset.category)) === "coffee");

    // Sticky toolbar
    await page.evaluate(() => window.scrollTo(0, 2500));
    await wait(200);
    const toolbarTop = await page.$eval("[data-menu-toolbar]", (t) => Math.round(t.getBoundingClientRect().top));
    const headerHeight = await page.$eval(".site-header", (h) => Math.round(h.getBoundingClientRect().height));
    check("toolbar sticks under header", Math.abs(toolbarTop - headerHeight) <= 1, `toolbar top ${toolbarTop}, header ${headerHeight}`);

    check("no console/network errors (functional run)", errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Deep links ---------- */
  {
    const { page } = await openPage(`${MENU}?category=desserts&q=cake`);
    const c = await cards(page);
    check("deep link ?category=desserts&q=cake",
      (await pressed(page))[0] === "desserts" && c.length > 0 && c.every((x) => x.cat === "Desserts") && (await page.$eval("#menuSearch", (i) => i.value)) === "cake",
      c.map((x) => x.name).join(", "));
    await page.close();

    const { page: bogus } = await openPage(`${MENU}?category=bogus`);
    check("invalid category falls back to All", (await pressed(bogus))[0] === "all");
    await bogus.close();
  }

  /* ---------- Missing image fallback ---------- */
  {
    const target = data.MENU_ITEMS.find((i) => i.id === "masala-chai");
    const photoId = target.image.split("photo-")[1];
    const { page, errors } = await openPage(`${MENU}?category=tea`, {
      block: (u) => u.includes(photoId),
      ignoreFailed: (u) => u.includes(photoId),
    });
    await page.evaluate(() => document.querySelector("#menu").scrollIntoView());
    await wait(1500);
    const missing = await page.$$eval(".menu-card-media.is-missing", (m) => m.map((x) => x.closest("article").querySelector(".menu-item-name").textContent));
    check("failed image shows branded placeholder", missing.join() === target.name, missing.join());
    await page.screenshot({ path: shot("missing-image.png") });
    const unexpected = errors.filter((e) => !e.includes("net::ERR_FAILED"));
    check("no unexpected errors with blocked image", unexpected.length === 0, unexpected.join(" | "));
    await page.close();
  }

  /* ---------- Responsive ---------- */
  for (const width of WIDTHS) {
    const { page, errors } = await openPage(MENU, { width });
    await loadAllImages(page);
    const { docW, vw } = await horizontalOverflow(page);
    const info = await page.evaluate(() => ({
      broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length,
      cols: getComputedStyle(document.querySelector(".menu-grid")).gridTemplateColumns.split(" ").length,
    }));
    check(`${width}px: no horizontal overflow`, docW === vw, `doc ${docW} vs viewport ${vw}; ${info.cols} grid columns`);
    check(`${width}px: no broken images`, info.broken === 0);
    await page.click('[data-category="desserts"]');
    await wait(100);
    check(`${width}px: last chip (Desserts) usable`, (await pressed(page))[0] === "desserts");
    await page.click('[data-category="all"]');
    await wait(100);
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
    const { page, errors } = await openPage(`${subfolderUrl}/pages/menu.html`);
    const r = await page.evaluate(() => ({
      nav: !!document.querySelector(".site-header"),
      footer: !!document.querySelector(".site-footer"),
      current: document.querySelector("[aria-current]")?.textContent,
      home: document.querySelector(".brand").href,
      items: document.querySelectorAll(".menu-item").length,
    }));
    check("subfolder: nav/footer/current/items", r.nav && r.footer && r.current === "Menu" && r.items === total && r.home === `${subfolderUrl}/index.html`, JSON.stringify(r));
    check("subfolder: no errors", errors.length === 0, errors.join(" | "));
    await page.close();
  }

  /* ---------- Internal links ---------- */
  {
    const { page } = await openPage(MENU);
    const links = await internalLinks(page, baseUrl);
    const bad = [];
    for (const link of links) {
      const res = await fetch(link);
      if (!res.ok) bad.push(`${res.status} ${link}`);
    }
    check(`internal links resolve (${links.length})`, bad.length === 0, bad.join(", "));
    await page.close();
  }
}
