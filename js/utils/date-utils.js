/**
 * Date and time helpers. All dates are handled in the visitor's local time
 * zone, using "YYYY-MM-DD" strings (the format of <input type="date">) and
 * "HH:MM" strings (the format of <input type="time">).
 */

/** Local midnight for the given moment. */
export function startOfDay(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/** Date → "YYYY-MM-DD" in local time. */
export function toISODate(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "YYYY-MM-DD" → local Date at midnight, or null if invalid (e.g. 2026-02-30). */
export function parseISODate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? "").trim());
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : null;
}

/** "HH:MM" → minutes after midnight, or null if invalid. */
export function timeToMinutes(value) {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(String(value ?? "").trim());
  if (!match) return null;
  const [h, m] = [Number(match[1]), Number(match[2])];
  return h < 24 && m < 60 ? h * 60 + m : null;
}

/** Minutes after midnight → "7:30" style label (matches the site's hours format). */
export function formatMinutes(minutes) {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Date → "Saturday 5 December 2026". */
export function formatLongDate(date, locale = "en-GB") {
  return date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

/** Date → "Saturday". */
export function weekdayName(date, locale = "en-GB") {
  return date.toLocaleDateString(locale, { weekday: "long" });
}
