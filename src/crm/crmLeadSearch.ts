/** Day 26: phone-first search helpers for the CRM lead list. */

export function digitsOnly(value: string): string {
  return String(value || '').replace(/\D/g, '');
}

/** Last 10 digits when the query looks like a full Indian mobile. */
export function phoneNeedle(value: string): string {
  const digits = digitsOnly(value);
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

/** True when the box is mostly a number (spaces, +91, dashes still count as phone). */
export function isPhoneQuery(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const digits = digitsOnly(trimmed);
  if (digits.length < 3) return false;
  const compact = trimmed.replace(/[\s+\-().]/g, '');
  return digits.length >= Math.ceil(compact.length * 0.7);
}

export function nameMatches(haystack: string, query: string): boolean {
  return haystack.toLowerCase().includes(query.trim().toLowerCase());
}
