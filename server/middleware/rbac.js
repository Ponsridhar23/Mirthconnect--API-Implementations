const { verifyToken } = require('../utils/jwt');

// Section A — Role constants. Frozen so values can't be mutated at runtime.
const ROLES = Object.freeze({
  SUPER_ADMIN: 'SUPER_ADMIN',
  DEVELOPER: 'DEVELOPER',
  ADMINISTRATOR: 'ADMINISTRATOR',
  READONLY: 'READONLY',
});

// Section B — Permission matrix. Documents what each role can do so a future
// role change is a one-line edit here instead of hunting through routes.
const PERMISSIONS = {
  SUPER_ADMIN: {
    canControlChannels: true,
    canManageUsers: true,
    canViewMessages: true,
    canReadData: true,
  },
  DEVELOPER: {
    canControlChannels: true,
    canManageUsers: false,
    canViewMessages: true,
    canReadData: true,
  },
  ADMINISTRATOR: {
    canControlChannels: false,
    canManageUsers: false,
    canViewMessages: false,
    canReadData: true,
  },
  READONLY: {
    canControlChannels: false,
    canManageUsers: false,
    canViewMessages: false,
    canReadData: true,
  },
};

// Section C — requireRole middleware factory. Verifies the session JWT
// independently of requireAuth (server.js) so this middleware works whether
// or not requireAuth already ran on the same route.
function requireRole(...allowedRoles) {
  return function (req, res, next) {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
        code: 'NO_TOKEN',
      });
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (err) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token.',
        code: 'INVALID_TOKEN',
      });
    }

    if (!Object.values(ROLES).includes(decoded.role)) {
      return res.status(403).json({
        success: false,
        message: 'Unknown role. Access denied.',
        code: 'UNKNOWN_ROLE',
      });
    }

    const isAllowed = allowedRoles
      .map((r) => r.toUpperCase())
      .includes(decoded.role.toUpperCase());

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Insufficient permissions.',
        code: 'INSUFFICIENT_PERMISSIONS',
        yourRole: decoded.role,
        requiredRoles: allowedRoles,
      });
    }

    req.user = {
      id: decoded.id,
      username: decoded.username,
      email: decoded.email,
      role: decoded.role,
    };
    next();
  };
}

// Section D — Convenience shortcuts, so routes stay clean and readable.

// SUPER_ADMIN only. Used by the /api/users management routes
// (GET/POST/PUT/DELETE) — user administration is super-admin exclusive.
const superAdminOnly = requireRole(ROLES.SUPER_ADMIN);

// SUPER_ADMIN and DEVELOPER. Used by Mirth channel control routes —
// start/stop/halt/pause/resume/redeploy/deploy/undeploy/enable/disable —
// anything that mutates a channel's running state.
const developerAndAbove = requireRole(ROLES.SUPER_ADMIN, ROLES.DEVELOPER);

// Any authenticated, known role. Used by read-only routes where every role
// should have access (channel/message/server reads).
const allRoles = requireRole(
  ROLES.SUPER_ADMIN,
  ROLES.DEVELOPER,
  ROLES.ADMINISTRATOR,
  ROLES.READONLY
);

module.exports = {
  requireRole,
  ROLES,
  PERMISSIONS,
  superAdminOnly,
  developerAndAbove,
  allRoles,
};
