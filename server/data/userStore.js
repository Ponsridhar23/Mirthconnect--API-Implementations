// Phase 2: bcrypt password hashing + user management (create/update/delete).
// Phase 6: username is the login identifier. email is mandatory and unique,
// but exists purely as a notification destination for the future Outlook SMTP
// alerts — it is never used to authenticate or resolve an account at login.
//
// Persisted record shape:
//   { id, username, email, password, role, active, receiveEmailAlerts, createdAt }

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { normalizeEmail, normalizeUsername } = require('../utils/validators');

const USERS_FILE = path.join(__dirname, 'users.json');
const SALT_ROUNDS = 10;

function getAllUsers() {
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const data = JSON.parse(raw);
    return data.users;
  } catch (err) {
    throw new Error(`Could not read users from ${USERS_FILE}: ${err.message}`);
  }
}

function writeUsers(users) {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify({ users }, null, 2));
  } catch (err) {
    throw new Error(`Could not write users to ${USERS_FILE}: ${err.message}`);
  }
}

/**
 * Resolve a user by their login identifier.
 *
 * Comparison is case-insensitive so "Admin" and "admin" are the same account;
 * usernameExists enforces that only one of them can be created. Stored values
 * are normalized here as well as on write, so a hand-edited users.json with
 * padded values still authenticates correctly.
 *
 * Returns null for a blank input rather than matching a record that happens to
 * have no username — otherwise a malformed record could be logged into with an
 * empty string.
 *
 * @param {unknown} username
 * @returns {object|null}
 */
function findUserByUsername(username) {
  const target = normalizeUsername(username).toLowerCase();
  if (!target) return null;

  const users = getAllUsers();
  return users.find((u) => normalizeUsername(u.username).toLowerCase() === target) || null;
}

/**
 * Uniqueness guard for the user management routes. Username is the login
 * identifier, so two records sharing one would make authentication ambiguous —
 * findUserByUsername would silently return whichever came first.
 *
 * @param {unknown} username
 * @param {string} [exceptId] Record to ignore, so an edit that leaves the
 *   username unchanged doesn't collide with itself.
 * @returns {boolean}
 */
function usernameExists(username, exceptId) {
  const match = findUserByUsername(username);
  if (!match) return false;
  return exceptId === undefined || match.id !== exceptId;
}

/**
 * Resolve a user by email address.
 *
 * Email is NOT an authentication path — nothing in loginHandler calls this.
 * It backs the uniqueness check on the user management routes, so each alert
 * notification has exactly one recipient account.
 *
 * @param {unknown} email
 * @returns {object|null}
 */
function findUserByEmail(email) {
  const target = normalizeEmail(email);
  if (!target) return null;

  const users = getAllUsers();
  return users.find((u) => normalizeEmail(u.email) === target) || null;
}

/**
 * Uniqueness guard for the user management routes. A duplicate address would
 * make alert delivery ambiguous — two accounts would receive the same
 * notifications with no way to tell which one it was meant for.
 *
 * @param {unknown} email
 * @param {string} [exceptId] Record to ignore, so an edit that leaves the
 *   address unchanged doesn't collide with itself.
 * @returns {boolean}
 */
function emailExists(email, exceptId) {
  const match = findUserByEmail(email);
  if (!match) return false;
  return exceptId === undefined || match.id !== exceptId;
}

function findUserById(id) {
  const users = getAllUsers();
  return users.find((u) => u.id === id) || null;
}

// Presence, format, and uniqueness validation live in the route layer, which
// owns the HTTP response. This layer's contract is narrower: whatever it is
// handed gets persisted in canonical form, so lookups stay a plain comparison.
//
// receiveEmailAlerts defaults to true — an operator added to a monitoring
// portal is opted in to notifications unless someone deliberately opts them
// out, which is the safer default for an alerting tool.
function createUser({ username, email, password, role, active = true, receiveEmailAlerts = true }) {
  const users = getAllUsers();
  const newUser = {
    id: crypto.randomUUID(),
    username: normalizeUsername(username),
    email: normalizeEmail(email),
    password: bcrypt.hashSync(password, SALT_ROUNDS),
    role,
    active,
    receiveEmailAlerts,
    createdAt: new Date().toISOString(),
  };
  users.push(newUser);
  writeUsers(users);
  return newUser;
}

function updateUser(id, updates) {
  const users = getAllUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) return null;

  const updated = { ...users[idx], ...updates, id: users[idx].id };
  // Truthiness is correct here: an empty password means "leave it alone",
  // which is what the Edit User form sends when the field is left blank.
  if (updates.password) {
    updated.password = bcrypt.hashSync(updates.password, SALT_ROUNDS);
  }
  // These two check against undefined rather than truthiness so a caller that
  // omits the field leaves the stored value untouched, while one that sends it
  // always gets the canonical form written back.
  if (updates.email !== undefined) {
    updated.email = normalizeEmail(updates.email);
  }
  if (updates.username !== undefined) {
    updated.username = normalizeUsername(updates.username);
  }
  users[idx] = updated;
  writeUsers(users);
  return updated;
}

function deleteUser(id) {
  const users = getAllUsers();
  const remaining = users.filter((u) => u.id !== id);
  if (remaining.length === users.length) return false;
  writeUsers(remaining);
  return true;
}

module.exports = {
  getAllUsers,
  writeUsers,
  findUserByUsername,
  usernameExists,
  findUserByEmail,
  emailExists,
  findUserById,
  createUser,
  updateUser,
  deleteUser,
};
