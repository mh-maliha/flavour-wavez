/**
 * Café details — the single source of truth for contact information and
 * opening hours. Used by the footer, the Contact page and the Reservation
 * page (whose time validation reads `openingHours`).
 *
 * PLACEHOLDER: every value below is an editable placeholder. Replace with the
 * café's confirmed details before launch, then set `isPlaceholder` to false
 * to remove the "Placeholder details" labels.
 */
export const CAFE_INFO = {
  isPlaceholder: true,

  name: "Flavour Wavez",

  address: {
    lines: ["00 Placeholder Street", "Your City, AB1 2CD"],
  },

  phone: {
    display: "+00 000 000 0000",
    href: "tel:+000000000000",
  },

  email: "hello@example.com",

  /**
   * Future map integration — leave null until the address is confirmed.
   * directionsUrl: e.g. a Google Maps "dir/?api=1&destination=…" link.
   * mapEmbedUrl:   e.g. a Google Maps / OpenStreetMap embed URL for an <iframe>.
   */
  directionsUrl: null,
  mapEmbedUrl: null,

  /** Opening hours by weekday (0 = Sunday … 6 = Saturday), "HH:MM" 24-hour; null = closed. */
  openingHours: {
    0: { open: "09:00", close: "17:00" },
    1: { open: "07:30", close: "18:00" },
    2: { open: "07:30", close: "18:00" },
    3: { open: "07:30", close: "18:00" },
    4: { open: "07:30", close: "18:00" },
    5: { open: "07:30", close: "18:00" },
    6: { open: "08:00", close: "19:00" },
  },
};
