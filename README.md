# Flavour Wavez

> A little pause. A lot of flavour.

A modern, responsive café website designed to create a welcoming digital experience for a fictional café brand. Flavour Wavez brings together an elegant café-inspired design, interactive menu browsing, visual storytelling, and accessible customer-facing forms.

**Built with HTML5, CSS3, and Vanilla JavaScript.**

<!-- Replace this URL with your verified deployed URL once GitHub Pages is live. -->
**Live Demo:** https://mh-maliha.github.io/flavour-wavez/

---

## About the Project

Flavour Wavez is a frontend web development project created to demonstrate the design and development of a modern café website.

The website provides visitors with a way to explore the café's menu, discover its atmosphere through a photo gallery, learn about the brand, and interact with reservation and contact forms.

The project focuses on responsive design, reusable JavaScript components, accessibility, clean code organization, and automated browser testing.

## Features

- **Responsive Design:** Layouts adapted for mobile, tablet, and desktop screens.
- **Homepage:** Café introduction, featured content, and visit information.
- **Interactive Menu:** Browse food and drinks by category, search menu items, and explore featured selections.
- **About Page:** Brand story, philosophy, and café experience.
- **Photo Gallery:** Category filtering and interactive image lightbox.
- **Reservation Form:** Guest details, date and time selection, seating preferences, and client-side validation.
- **Contact Page:** Contact information, opening hours, location section, and an interactive contact form.
- **Reusable Components:** Shared navigation, footer, café information, and form utilities.
- **Accessibility:** Semantic HTML, keyboard navigation, visible focus states, and accessible form feedback.
- **Automated Testing:** Browser-based regression tests and HTML validation.

## Tech Stack

| Technology | Purpose |
|---|---|
| HTML5 | Page structure and semantic markup |
| CSS3 | Styling, layouts, animations, and responsiveness |
| Vanilla JavaScript (ES6+) | Interactions, modules, components, and application logic |
| Node.js | Local development and automated test tooling |
| Headless Chrome | Browser-based automated testing |
| Git & GitHub | Version control and source-code hosting |

No frontend framework or database is required.

## Project Structure

```text
flavour-wavez/
│
├── assets/
│   └── icons/
│
├── components/
│   └── partials/
│
├── css/
│   ├── components.css
│   ├── global.css
│   ├── variables.css
│   ├── home.css
│   ├── menu.css
│   ├── about.css
│   ├── gallery.css
│   ├── reservation.css
│   └── contact.css
│
├── js/
│   ├── components/
│   ├── data/
│   ├── pages/
│   ├── services/
│   └── utils/
│
├── pages/
│   ├── menu.html
│   ├── about.html
│   ├── gallery.html
│   ├── reservation.html
│   └── contact.html
│
├── tests/
│   ├── suites/
│   ├── support/
│   ├── run.mjs
│   └── README.md
│
├── index.html
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS recommended)
- npm (included with Node.js)
- Google Chrome (for the automated browser tests)

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/mh-maliha/flavour-wavez.git
   ```

2. Navigate to the project directory:

   ```bash
   cd flavour-wavez
   ```

3. Install development dependencies:

   ```bash
   npm install
   ```

4. Start the local development server:

   ```bash
   npm run serve
   ```

5. Open the local URL shown in your terminal.

## Testing

The project includes automated HTML validation and browser-based regression tests.

Run the complete test suite:

```bash
npm test
```

Run individual suites:

```bash
npm run test:html
npm run test:browser
npm run test:home
npm run test:menu
npm run test:about
npm run test:gallery
npm run test:reservation
npm run test:contact
npm run test:fallbacks
```

Run selected suites:

```bash
node tests/run.mjs menu gallery
```

See [`tests/README.md`](tests/README.md) for additional testing instructions.

## Demo Notice

Flavour Wavez is currently a frontend demonstration project.

- Reservation submissions are demonstrations. No actual booking is created or confirmed.
- Contact form submissions are demonstrations. No message is transmitted or stored.
- Menu items and café information are maintained through local JavaScript data files.
- No database, authentication system, or backend service is connected.

Please do not submit real personal or booking information through the demonstration forms.

## Customization

Café details and opening hours are maintained in:

```text
js/data/cafe-info.js
```

Menu items are maintained in:

```text
js/data/menu-data.js
```

Gallery content is maintained in:

```text
js/data/gallery-data.js
```

These data files allow the website content to be updated without rebuilding the page structure.

## Future Improvements

Potential future enhancements include:

- Replacing placeholder content with finalized café branding and photography.
- Adding additional browser and real-device testing.
- Improving search engine optimization.
- Adding a custom domain.
- Further performance and accessibility refinements.

## Author

**Mst. Maimuna Hossain Maliha**

- GitHub: [@mh-maliha](https://github.com/mh-maliha)

## License

This project's original code is licensed under the MIT License.

See the [LICENSE](LICENSE) file for details.

Third-party images, fonts, and other assets may be subject to separate licenses and attribution requirements.
