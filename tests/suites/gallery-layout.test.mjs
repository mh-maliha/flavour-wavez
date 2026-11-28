/**
 * Gallery grid packing suite: for every width × filter, the editorial grid
 * must have no holes and no cell cropped beyond 2:1, and it must re-pack when
 * the viewport crosses a breakpoint.
 */
import { WIDTHS, wait, importProjectModule } from "../support/harness.mjs";

/** Parse a cell's inline grid-area ("row / col / span h / span w"). */
function readCells(page) {
  return page.$$eval(".gallery-cell", (cells) =>
    cells.map((cell) => {
      const [row, col, h, w] = cell.style.gridArea.split(" / ").map((v) => Number(v.replace("span ", "")));
      return { row, col, w, h };
    })
  );
}

/** Count empty cells by building an occupancy map from the cells' rendered boxes. */
function countHoles(page) {
  return page.evaluate(() => {
    const grid = document.querySelector(".gallery-grid");
    const style = getComputedStyle(grid);
    const cols = style.gridTemplateColumns.split(" ").length;
    const rowSize = parseFloat(style.gridAutoRows);
    const gap = parseFloat(style.rowGap);
    const colWidth = (grid.clientWidth - gap * (cols - 1)) / cols;
    const origin = grid.getBoundingClientRect();
    const occupied = new Set();
    for (const li of grid.children) {
      const r = li.getBoundingClientRect();
      const c0 = Math.round((r.left - origin.left) / (colWidth + gap));
      const cSpan = Math.round((r.width + gap) / (colWidth + gap));
      const r0 = Math.round((r.top - origin.top) / (rowSize + gap));
      const rSpan = Math.round((r.height + gap) / (rowSize + gap));
      for (let i = 0; i < rSpan; i++) for (let j = 0; j < cSpan; j++) occupied.add(`${r0 + i},${c0 + j}`);
    }
    const rows = Math.max(...[...occupied].map((k) => Number(k.split(",")[0]))) + 1;
    return { cols, holes: rows * cols - occupied.size };
  });
}

export default async function run({ check, openPage, url }) {
  const GALLERY = url("pages/gallery.html");
  const data = await importProjectModule("js/data/gallery-data.js");
  const filters = ["all", ...data.GALLERY_CATEGORIES.map((c) => c.id)];

  for (const width of WIDTHS) {
    const { page } = await openPage(GALLERY, { width });
    const holes = [];
    const extreme = [];
    for (const filter of filters) {
      await page.click(`[data-category="${filter}"]`);
      await wait(80);
      const h = await countHoles(page);
      if (h.holes) holes.push(`${filter}:${h.holes}`);
      const cells = await readCells(page);
      const beyond = cells.filter(({ w, h: rows }) => Math.max(w / rows, rows / w) > 2).length;
      if (beyond) extreme.push(`${filter}:${beyond}`);
    }
    check(`${width}px: grid ends flush for all ${filters.length} filters (no holes)`, holes.length === 0, holes.join(" "));
    check(`${width}px: no cell cropped beyond 2:1`, extreme.length === 0, extreme.join(" "));
    await page.close();
  }

  // Crossing a breakpoint re-packs into the new column count.
  {
    const { page } = await openPage(GALLERY, { width: 1280 });
    const before = (await readCells(page)).slice(0, 4).map((c) => `${c.row}/${c.col}/${c.h}x${c.w}`).join(" ");
    await page.setViewport({ width: 700, height: 900 });
    await wait(300);
    const after = await readCells(page);
    const cols = await page.$eval(".gallery-grid", (g) => getComputedStyle(g).gridTemplateColumns.split(" ").length);
    const maxColumn = Math.max(...after.map((c) => c.col + c.w - 1));
    const { holes } = await countHoles(page);
    check("resize 1280 → 700px re-packs into 2 columns with no holes", cols === 2 && maxColumn <= cols && holes === 0,
      `before: ${before} | after cols=${cols}, max column used=${maxColumn}, holes=${holes}`);
    await page.close();
  }
}
