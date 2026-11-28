/**
 * Reservation form settings — the single place to adjust limits.
 *
 * PLACEHOLDER: opening hours and contact details mirror the placeholder values
 * in the footer and must be replaced with the café's real details before launch.
 */
export const RESERVATION_SETTINGS = {
  minGuests: 1,
  maxGuests: 12, // larger groups are asked to contact the café directly
  maxDaysAhead: 60, // furthest date a request can be made for
  minLeadMinutes: 30, // same-day requests must be at least this far in the future
  lastSeatingMinutes: 60, // requests stop this long before closing
  nameMaxLength: 80,
  notesMaxLength: 500,

  /** Opening hours by weekday (0 = Sunday … 6 = Saturday), "HH:MM" 24-hour. PLACEHOLDER. */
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
