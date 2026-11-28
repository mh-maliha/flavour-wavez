/**
 * Renders café details (js/data/cafe-info.js) into the page.
 *
 * Markup hooks (static text inside them is kept as a no-JS fallback):
 *   data-cafe="address"         → address lines
 *   data-cafe="phone"           → phone number (sets tel: href on <a>)
 *   data-cafe="email"           → email address (sets mailto: href on <a>)
 *   data-cafe="open-days"       → "Open 7 days" / "Open 5 days a week", derived from the hours
 *   data-cafe="today-hours"     → "Today 8:00 – 19:00" / "Closed today" (visitor's local day)
 *   data-cafe-placeholder       → hidden once CAFE_INFO.isPlaceholder is false
 *   data-opening-hours          → <dl> filled with hours
 *        ="grouped"             → consecutive days with equal hours merged ("Mon – Fri")
 *        ="daily"               → one row per day (Monday first)
 *   data-day-format="long"      → (with grouped) "Monday – Friday" instead of "Mon – Fri"
 *   data-highlight-today        → (with daily) marks today's row
 */
import { CAFE_INFO } from "../data/cafe-info.js";
import { addDays, startOfDay, timeToMinutes, formatMinutes, weekdayName } from "../utils/date-utils.js";

const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first

function hoursLabel(hours) {
  return hours ? `${formatMinutes(timeToMinutes(hours.open))} – ${formatMinutes(timeToMinutes(hours.close))}` : "Closed";
}

/** A Date that falls on the given weekday (for locale-aware day names). */
function dateForWeekday(weekday) {
  const today = startOfDay();
  return addDays(today, (weekday - today.getDay() + 7) % 7);
}

function shortDay(weekday) {
  return dateForWeekday(weekday).toLocaleDateString("en-GB", { weekday: "short" });
}

/** Number of weekdays with configured opening hours (0–7). */
export function openDaysCount(hours = CAFE_INFO.openingHours) {
  return WEEK.filter((weekday) => Boolean(hours[weekday])).length;
}

/** Opening-days claim derived from the hours — never stated more strongly than the data. */
export function openDaysLabel(hours = CAFE_INFO.openingHours) {
  const days = openDaysCount(hours);
  if (days === 7) return "Open 7 days";
  if (days === 0) return "Opening hours coming soon";
  return `Open ${days} day${days === 1 ? "" : "s"} a week`;
}

/** Today's hours for the given date (visitor's local day). */
export function todayHoursLabel(hours = CAFE_INFO.openingHours, date = new Date()) {
  const today = hours[date.getDay()];
  return today ? `Today ${hoursLabel(today)}` : "Closed today";
}

/** One row per day, Monday first: [{ weekday, label, value }]. */
export function dailyOpeningHours(hours = CAFE_INFO.openingHours) {
  return WEEK.map((weekday) => ({ weekday, label: weekdayName(dateForWeekday(weekday)), value: hoursLabel(hours[weekday]) }));
}

/**
 * Consecutive days with identical hours merged: [{ label: "Mon – Fri", value }].
 * Pass { longDays: true } for "Monday – Friday".
 */
export function groupedOpeningHours(hours = CAFE_INFO.openingHours, { longDays = false } = {}) {
  const dayName = (weekday) => (longDays ? weekdayName(dateForWeekday(weekday)) : shortDay(weekday));
  const groups = [];
  WEEK.forEach((weekday) => {
    const value = hoursLabel(hours[weekday]);
    const last = groups[groups.length - 1];
    if (last && last.value === value) last.days.push(weekday);
    else groups.push({ days: [weekday], value });
  });
  return groups.map(({ days, value }) => ({
    label: days.length === 1 ? weekdayName(dateForWeekday(days[0])) : `${dayName(days[0])} – ${dayName(days[days.length - 1])}`,
    value,
  }));
}

export function renderOpeningHours(dl) {
  const grouped = dl.dataset.openingHours === "grouped";
  const today = new Date().getDay();
  const rows = grouped ? groupedOpeningHours(undefined, { longDays: dl.dataset.dayFormat === "long" }) : dailyOpeningHours();

  dl.replaceChildren(
    ...rows.map((row) => {
      const wrapper = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = row.label;
      dd.textContent = row.value;
      if (!grouped && dl.hasAttribute("data-highlight-today") && row.weekday === today) {
        wrapper.classList.add("is-today");
        const tag = document.createElement("span");
        tag.className = "hours-today";
        tag.textContent = "Today";
        dt.append(" ", tag);
      }
      wrapper.append(dt, dd);
      return wrapper;
    })
  );
}

/** Fill every café-details hook inside `root`. */
export function fillCafeDetails(root = document) {
  root.querySelectorAll('[data-cafe="address"]').forEach((el) => {
    el.replaceChildren(...CAFE_INFO.address.lines.flatMap((line, i) => (i ? [document.createElement("br"), line] : [line])));
  });
  root.querySelectorAll('[data-cafe="phone"]').forEach((el) => {
    el.textContent = CAFE_INFO.phone.display.replace(/ /g, "\u00A0"); // never wrap mid-number
    if (el.tagName === "A") el.href = CAFE_INFO.phone.href;
  });
  root.querySelectorAll('[data-cafe="email"]').forEach((el) => {
    el.textContent = CAFE_INFO.email;
    if (el.tagName === "A") el.href = `mailto:${CAFE_INFO.email}`;
  });
  root.querySelectorAll('[data-cafe="open-days"]').forEach((el) => {
    el.textContent = openDaysLabel();
  });
  root.querySelectorAll('[data-cafe="today-hours"]').forEach((el) => {
    el.textContent = todayHoursLabel();
  });
  root.querySelectorAll("[data-cafe-placeholder]").forEach((el) => {
    el.hidden = !CAFE_INFO.isPlaceholder;
  });
  root.querySelectorAll("[data-opening-hours]").forEach(renderOpeningHours);
}
