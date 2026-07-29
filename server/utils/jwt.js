const jwt = require('jsonwebtoken');

const FALLBACK_SECRET = 'insecure-dev-fallback-secret-set-JWT_SECRET-in-env';

if (!process.env.JWT_SECRET) {
  console.warn(
    '[proxy] WARNING: JWT_SECRET is not set in server/.env — using an insecure fallback. Set JWT_SECRET before any real use.'
  );
}

// Single source of truth for the secret used to sign and verify every
// session JWT in this app — login issuance, requireAuth (server.js), and
// the RBAC middleware (middleware/rbac.js) all resolve it from here, so
// there is exactly one place that can ever disagree with itself.
const JWT_SECRET = process.env.JWT_SECRET || FALLBACK_SECRET;

function signToken(payload, options) {
  return jwt.sign(payload, JWT_SECRET, options);
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

module.exports = { signToken, verifyToken };
