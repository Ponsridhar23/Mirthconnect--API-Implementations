// Phase 2: bcrypt password hashing + user management (create/update/delete).

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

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

function findUserByUsername(username) {
  const users = getAllUsers();
  const target = String(username).toLowerCase();
  return users.find((u) => u.username.toLowerCase() === target) || null;
}

function findUserById(id) {
  const users = getAllUsers();
  return users.find((u) => u.id === id) || null;
}

function createUser({ username, password, role, active = true }) {
  const users = getAllUsers();
  const newUser = {
    id: crypto.randomUUID(),
    username,
    password: bcrypt.hashSync(password, SALT_ROUNDS),
    role,
    active,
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
  if (updates.password) {
    updated.password = bcrypt.hashSync(updates.password, SALT_ROUNDS);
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
  findUserById,
  createUser,
  updateUser,
  deleteUser,
};
