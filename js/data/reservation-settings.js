/**
 * Reservation form settings — the single place to adjust booking limits.
 * Opening hours come from js/data/cafe-info.js so they're never duplicated.
 */
import { CAFE_INFO } from "./cafe-info.js";

export const RESERVATION_SETTINGS = {
  minGuests: 1,
  maxGuests: 12, // larger groups are asked to contact the café directly
  maxDaysAhead: 60, // furthest date a request can be made for
  minLeadMinutes: 30, // same-day requests must be at least this far in the future
  lastSeatingMinutes: 60, // requests stop this long before closing
  nameMaxLength: 80,
  notesMaxLength: 500,

  /** Opening hours by weekday (0 = Sunday … 6 = Saturday). PLACEHOLDER — see cafe-info.js. */
  openingHours: CAFE_INFO.openingHours,
};
