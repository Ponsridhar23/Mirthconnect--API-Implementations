/**
 * Shared input validation primitives.
 *
 * Username is the login identifier; email is mandatory and unique but is used
 * only as a notification destination, never to authenticate. Both rules are
 * enforced in more than one place (the /api/users management routes, and the
 * login form's client-side mirror), so each is defined once here — the
 * same single-source-of-truth convention utils/jwt.js uses for the signing
 * secret — means those call sites can never disagree about what a valid
 * address looks like. client/src/utils/validators.js mirrors these rules for
 * pre-submit feedback; this module remains the authority.
 */

// RFC 5321 caps a forward-path address at 254 octets. Enforced before the
// pattern test so a pathologically long input is rejected cheaply.
const MAX_EMAIL_LENGTH = 254;

// Mirrors the minimum the Add/Edit User form enforces. Declared here so the
// two layers can't disagree about what counts as an acceptable password.
const MIN_PASSWORD_LENGTH = 6;

// Username is a credential typed at a login prompt, so it is deliberately
// restricted to characters that survive a shell, a URL, and a copy-paste
// without ambiguity — no spaces, no punctuation that could be confused with
// an email address.
const MIN_USERNAME_LENGTH = 3;
const USERNAME_PATTERN = /^[A-Za-z0-9_]+$/;

// Pragmatic address pattern: a local part, a single @, a domain with at least
// one dot, and an alphabetic TLD of 2+ characters. Deliberately not a full
// RFC 5322 grammar — that pattern is notoriously unreadable and accepts forms
// (quoted strings, IP literals, comments) no real user of this dashboard will
// ever type. No nested quantifiers, so it evaluates in linear time and cannot
// be used for a ReDoS attack on the login route.
const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/**
 * Canonicalize an address for storage and comparison: trim surrounding
 * whitespace and lowercase it. Domains are case-insensitive per RFC 1035, and
 * while local parts are technically case-sensitive, every mail provider this
 * app will realistically talk to treats them as insensitive. Normalizing on
 * both write and lookup is what makes "Admin@Example.com" and
 * "admin@example.com" resolve to the same account.
 *
 * @param {unknown} value Raw input, possibly undefined or a non-string.
 * @returns {string} The normalized address, or '' if there was nothing usable.
 */
function normalizeEmail(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase();
}

/**
 * Format check. Callers are expected to normalize first — validating the
 * normalized form is what guarantees the value that passes here is the same
 * value that gets persisted or looked up.
 *
 * @param {unknown} value Raw or normalized address.
 * @returns {boolean} True when the value is a well-formed address.
 */
function isValidEmail(value) {
  const normalized = normalizeEmail(value);
  if (!normalized || normalized.length > MAX_EMAIL_LENGTH) return false;
  return EMAIL_PATTERN.test(normalized);
}

/**
 * Trim a username for storage. Case is preserved — it is the display form the
 * UI shows — while lookups compare case-insensitively, so "Admin" and "admin"
 * are the same account and cannot both be created.
 *
 * @param {unknown} value
 * @returns {string}
 */
function normalizeUsername(value) {
  if (typeof value !== 'string') return '';
  return value.trim();
}

/**
 * @param {unknown} value
 * @returns {boolean} True when the value is a well-formed username.
 */
function isValidUsername(value) {
  const normalized = normalizeUsername(value);
  if (normalized.length < MIN_USERNAME_LENGTH) return false;
  return USERNAME_PATTERN.test(normalized);
}

/**
 * Presence check for required text fields. A single primitive for "required"
 * and "not blank" — a value of '   ' is as absent as undefined, and treating
 * the two differently is how empty records get created.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

module.exports = {
  MAX_EMAIL_LENGTH,
  MIN_PASSWORD_LENGTH,
  MIN_USERNAME_LENGTH,
  EMAIL_PATTERN,
  USERNAME_PATTERN,
  normalizeEmail,
  isValidEmail,
  normalizeUsername,
  isValidUsername,
  isNonEmptyString,
};
