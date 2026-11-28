/**
 * Generic, reusable field validators (no DOM access).
 */

export function isBlank(value) {
  return String(value ?? "").trim() === "";
}

/**
 * Pragmatic email check: one "@", no spaces, and a dot in the domain followed
 * by at least two characters. (Full RFC validation isn't useful in a form.)
 */
export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value ?? "").trim());
}

/** Number of digits in a phone number string. */
export function countDigits(value) {
  return (String(value ?? "").match(/\d/g) ?? []).length;
}

/**
 * Phone check that accepts local and international formats:
 * digits, spaces, dashes, dots and brackets, with an optional leading "+",
 * and between `minDigits` and `maxDigits` digits (E.164 allows up to 15).
 */
export function isValidPhone(value, { minDigits = 7, maxDigits = 15 } = {}) {
  const text = String(value ?? "").trim();
  if (!/^\+?[\d\s().-]+$/.test(text)) return false;
  const digits = countDigits(text);
  return digits >= minDigits && digits <= maxDigits;
}

/** True for strings like "4" (no decimals, signs or exponents). */
export function isWholeNumber(value) {
  return /^\d+$/.test(String(value ?? "").trim());
}
