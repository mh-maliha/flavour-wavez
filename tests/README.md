# Flavour Wavez tests

Automated regression tests for the site: HTML validation plus browser tests
that drive headless Chrome against a local server.

## Setup (once)

1. Install Node.js 18 or newer.
2. Install the dev dependencies from the project root:

   ```bash
   npm install
   ```

3. Have Google Chrome, Chromium or Microsoft Edge installed. The tests use
   `puppeteer-core`, which drives an existing browser rather than downloading
   one. The usual install locations on Windows, macOS and Linux are found
   automatically. If yours is elsewhere, set `CHROME_PATH`:

   ```bash
   # macOS / Linux
   CHROME_PATH="/path/to/chrome" npm test

   # Windows (PowerShell)
   $env:CHROME_PATH = "C:\path\to\chrome.exe"; npm test
   ```

## Commands

Run these from the project root.

| Command | What it does |
|---|---|
| `npm test` | HTML validation, then every browser suite |
| `npm run test:html` | Validate `index.html`, `pages/` and `components/partials/` |
| `npm run test:browser` | Run every browser suite |
| `npm run test:home` | Homepage suite |
| `npm run test:menu` | Menu page suite |
| `npm run test:about` | About page suite |
| `npm run test:gallery` | Gallery suite plus gallery layout suite |
| `npm run test:reservation` | Reservation page suite |
| `npm run test:contact` | Contact page suite |
| `npm run test:fallbacks` | Café-details fallbacks and single-source checks |
| `npm run serve` | Local dev server on http://127.0.0.1:5500 (`npm run serve -- 8080` for another port) |

You can name suites directly as well:

```bash
node tests/run.mjs menu gallery
```

A full browser run takes about 5 minutes. The runner prints `PASS`/`FAIL`
for every check and a summary at the end. It exits with code 1 if anything
fails (2 for an unknown suite name), so it can be used in CI.

### Testing a running or deployed site

By default the runner starts its own server on a free port, so nothing else
needs to be running. To test a server that is already up, or a deployed site,
set `BASE_URL`:

```bash
BASE_URL=http://127.0.0.1:5500 npm run test:browser
```

When `BASE_URL` is set, the subfolder-hosting checks are skipped, because
they need the built-in server.

## What is covered

| Suite | Covers |
|---|---|
| `home` | Layout at 6 widths, images, navbar and footer partials, current-page marker, sticky header, mobile menu (keyboard and Escape), tab order, skip link, subfolder hosting |
| `menu` | Category filters, live search (name, description, multi-word, case), combined filters, URL state and deep links, empty states, clear search, featured and unavailable items, failed-image placeholder, sticky toolbar, keyboard use, layout at 6 widths, subfolder hosting, internal links |
| `about` | Required headings and hierarchy, draft-story label, images (alt text, no repeats, not reused from other pages), text contrast, CTA links, layout at 6 widths, subfolder hosting |
| `gallery` | Filters, lazy loading, lightbox (keyboard, arrows, wrap-around, focus trap, focus return, scroll lock, backdrop and Close button, touch swipe), failed-image fallbacks, deep links, CTA navigation, layout at 6 widths, subfolder hosting |
| `gallery-layout` | Grid has no holes and no cell beyond 2:1 for every width × filter, and re-packs when the viewport crosses a breakpoint |
| `fallbacks` | The Contact page's static (no-JavaScript) café details match `js/data/cafe-info.js` exactly, with simulated config changes proving drift is caught; no other page or the footer partial hard-codes café details; homepage, Reservation and footer fallbacks link to the Contact page; JavaScript-disabled layouts at 6 widths |
| `contact` | Café details and opening hours rendered from `js/data/cafe-info.js` (page and footer), placeholder labelling, today's-hours highlight, map and directions placeholders, required/email/length validation, error summary, demonstration submission (busy state, duplicate-submit prevention, no network requests or form data sent, nothing in storage or cookies, exact summary, input shown as text), edit and new message, keyboard use, contrast, layout at 6 widths, subfolder hosting |
| `reservation` | Labels and input types, every validation rule (required fields, email, phone, past/far-future dates, opening hours, guest range, notes length), error summary and live re-validation, demonstration submission (busy state, duplicate-submit prevention, no network requests, nothing in browser storage, exact summary, input shown as text), edit/new request, keyboard use and focus rings, contrast, layout at 6 widths, subfolder hosting |

The 6 widths tested are 360, 390, 768, 1024, 1280 and 1440px.

Every page check also fails on console errors or warnings, page errors,
failed requests and HTTP 4xx/5xx responses.

### Subfolder hosting

The built-in server serves the site at `/` and again under
`/subfolder-test/`. Suites load pages from both, which proves that navigation,
partials and links work when the site is hosted at a sub-path (for example a
GitHub Pages project site), not only at a domain root.

### Screenshots

Each run saves full-page and lightbox screenshots to `tests/output/<suite>/`.
This folder is git-ignored and overwritten on every run. Open it to review
layouts visually after a change.

## Project layout

```text
tests/
  run.mjs                  runner: starts the server, runs suites, prints the summary
  support/
    server.mjs             static server (root + /subfolder-test/), also used by `npm run serve`
    harness.mjs            browser launch, page helpers, check(), shared assertions
  suites/
    home.test.mjs
    menu.test.mjs
    about.test.mjs
    gallery.test.mjs
    gallery-layout.test.mjs
    reservation.test.mjs
    contact.test.mjs
    fallbacks.test.mjs
  output/                  screenshots (git-ignored)
```

HTML validation uses `html-validate` with the config in
`/.htmlvalidate.mjs`. It extends the recommended rules and turns off
`no-redundant-role`, because the site deliberately adds `role="list"` to
unstyled lists so Safari/VoiceOver keeps announcing them as lists.

## Adding a suite for a new page

1. Create `tests/suites/<name>.test.mjs` exporting a default async function:

   ```js
   import { WIDTHS, horizontalOverflow } from "../support/harness.mjs";

   export default async function run({ check, openPage, url, shot, baseUrl, subfolderUrl }) {
     for (const width of WIDTHS) {
       const { page, errors } = await openPage(url("pages/new-page.html"), { width });
       const { docW, vw } = await horizontalOverflow(page);
       check(`${width}px: no horizontal overflow`, docW === vw);
       check(`${width}px: no console/network errors`, errors.length === 0, errors.join(" | "));
       await page.close();
     }
   }
   ```

2. The runner picks up any file ending in `.test.mjs` automatically. Add an
   `npm run test:<name>` script to `package.json` if you want a shortcut.
3. Read sample data with `importProjectModule("js/data/...")` instead of
   copying values into the test, so the tests follow data changes.

## Deploying

The `tests/` folder, `package.json`, `package-lock.json`,
`.htmlvalidate.mjs` and `node_modules/` are development-only. When Firebase
Hosting is configured, add them to the `ignore` list in `firebase.json` so
they aren't published.

## Café details: single source of truth

All café contact details and opening hours live in `js/data/cafe-info.js`.
Pages fill elements marked with `data-cafe` / `data-opening-hours` from it
(`js/components/cafe-details.js`).

- **Contact page** keeps a static copy as the canonical no-JavaScript
  fallback. If you change `cafe-info.js`, update the static values in
  `pages/contact.html` too; `npm run test:fallbacks` fails until they match.
- **Everywhere else** (homepage, Reservation page, footer) the no-JavaScript
  fallback links to the Contact page instead of repeating details. The
  `fallbacks` suite fails if café details are hard-coded there.

