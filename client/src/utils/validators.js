/**
 * Client-side mirror of server/utils/validators.js.
 *
 * This exists purely for immediate form feedback — the server re-validates
 * every submission and remains the authority. Keep the two files in sync: if
 * the rules diverge, the form either rejects an address the API would accept
 * or lets through one it will 400 on.
 */

// RFC 5321 caps a forward-path address at 254 octets.
export const MAX_EMAIL_LENGTH = 254;

// Mirrors server/utils/validators.js. Username is the login credential, so it
// is restricted to characters that survive a shell, a URL, and a copy-paste
// without ambiguity — no spaces, nothing confusable with an email address.
export const MIN_USERNAME_LENGTH = 3;
export const USERNAME_PATTERN = /^[A-Za-z0-9_]+$/;

// Same pattern as the server: local part, single @, dotted domain, alphabetic
// TLD of 2+ characters. No nested quantifiers, so it evaluates in linear time.
export const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/**
 * Canonicalize an address for submission: trim and lowercase, matching what
 * the server stores. Sending the normalized form means the value the user
 * sees rejected is the same value the API evaluated.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeEmail(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase();
}

/**
 * @param {unknown} value
 * @returns {boolean} True when the value is a well-formed address.
 */
export function isValidEmail(value) {
  const normalized = normalizeEmail(value);
  if (!normalized || normalized.length > MAX_EMAIL_LENGTH) return false;
  return EMAIL_PATTERN.test(normalized);
}

/**
 * Trim a username. Case is preserved — it is the display form — while the
 * server compares case-insensitively, so "Admin" and "admin" are one account.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeUsername(value) {
  if (typeof value !== 'string') return '';
  return value.trim();
}

/**
 * @param {unknown} value
 * @returns {boolean} True when the value is a well-formed username.
 */
export function isValidUsername(value) {
  const normalized = normalizeUsername(value);
  if (normalized.length < MIN_USERNAME_LENGTH) return false;
  return USERNAME_PATTERN.test(normalized);
}
