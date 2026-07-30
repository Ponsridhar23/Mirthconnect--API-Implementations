require('dotenv').config();

const crypto = require('crypto');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const https = require('https');
const axios = require('axios');
const path = require('path');
const bcrypt = require('bcryptjs');
const {
  findUserByUsername,
  usernameExists,
  emailExists,
  findUserById,
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
} = require('./data/userStore.js');
const { superAdminOnly, developerAndAbove, ROLES } = require('./middleware/rbac');
const monitoringConfig = require('./config/monitoring');
const monitoringService = require('./services/monitoringService');
const scheduler = require('./services/scheduler');
const { signToken, verifyToken } = require('./utils/jwt');
const {
  isValidEmail,
  isValidUsername,
  isNonEmptyString,
  MIN_PASSWORD_LENGTH,
  MIN_USERNAME_LENGTH,
} = require('./utils/validators');

// Host/port/origin carry defaults because they are not secrets and a wrong
// value fails loudly and harmlessly. Credentials deliberately have none — a
// hardcoded fallback password is a credential committed to source control, and
// it also masks a misconfigured .env by appearing to work until Mirth rejects
// the request.
const {
  MIRTH_HOST = 'localhost',
  MIRTH_PORT = '8443',
  MIRTH_USERNAME,
  MIRTH_PASSWORD,
  PROXY_PORT = '3001',
  CLIENT_ORIGIN = 'http://localhost:5173',
} = process.env;

function validateUsersFileExists() {
  const usersFilePath = path.join(__dirname, 'data', 'users.json');
  if (!fs.existsSync(usersFilePath)) {
    console.error('FATAL: server/data/users.json not found. Please create it before starting the server.');
    process.exit(1);
  }
}

// Fail fast rather than booting into a state where every forwarded request and
// every health check returns 401. Same exit-at-startup pattern as the users
// file check above.
function validateRequiredEnv() {
  const missing = ['MIRTH_USERNAME', 'MIRTH_PASSWORD'].filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error(
      `FATAL: missing required environment variable(s): ${missing.join(', ')}.\n` +
        '       Set them in server/.env — see server/.env.example for the full list.'
    );
    process.exit(1);
  }
}

validateUsersFileExists();
validateRequiredEnv();

const MIRTH_BASE_URL = `https://${MIRTH_HOST}:${MIRTH_PORT}/api`;

// Mirth ships with a self-signed certificate. Rather than setting
// NODE_TLS_REJECT_UNAUTHORIZED=0 globally (which would disable certificate
// verification for every outbound HTTPS call this process ever makes,
// including npm/registry traffic), scope the trust bypass to a single
// https.Agent that is only ever used for requests to the local Mirth server.
const insecureAgent = new https.Agent({ rejectUnauthorized: false });

function basicAuthHeader(username, password) {
  return `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
}

function mirthClient(username = MIRTH_USERNAME, password = MIRTH_PASSWORD) {
  return axios.create({
    baseURL: MIRTH_BASE_URL,
    httpsAgent: insecureAgent,
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      Accept: 'application/json',
      Authorization: basicAuthHeader(username, password),
    },
    validateStatus: () => true, // let us forward Mirth's real status code
  });
}

const app = express();

app.use(
  cors({
    origin: CLIENT_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true, target: MIRTH_BASE_URL });
});

// ---------------------------------------------------------------------------
// Auth: validate credentials against server/data/users.json, then issue a
// session JWT. This is a proxy-only concept — Mirth has no idea a JWT exists.
// All other /api/* routes require this token; the actual outbound Mirth calls
// still use Basic Auth from .env.
//
// Login deliberately does NOT contact Mirth. This portal exists to report on
// Mirth's health, so it has to stay usable precisely when Mirth is
// unreachable — a login that probed Mirth would lock operators out at the
// exact moment they needed the outage view. Mirth reachability is surfaced
// where it belongs: the sidebar connection indicator, the Server Status page,
// and GET /api/monitoring/status.
// ---------------------------------------------------------------------------

/*
 * Authentication — Phase 2
 * Validates credentials against server/data/users.json
 * Passwords are bcrypt-hashed; compared with bcrypt.compareSync
 * Role included in JWT payload for future RBAC middleware
 * Phase 3: RBAC middleware + role-based frontend access
 * Phase 6: username is the sole login identifier. email is mandatory and
 *   unique on every account, but exists only as a destination for the
 *   Outlook/SMTP alert notifications — it is never used to authenticate.
 * Phase 8: the Mirth liveness probe was removed. Authentication depends only
 *   on users.json, bcrypt, and JWT signing — never on Mirth availability.
 */

function loginHandler(req, res) {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ error: 'Bad Request', message: 'Username and password are required' });
  }

  const user = findUserByUsername(username);

  // Unknown username and wrong password return the same 401 body on purpose:
  // a distinguishable response would let an unauthenticated caller enumerate
  // which accounts exist on this dashboard.
  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  if (!bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  // Checked after the password rather than before it, so "this account is
  // disabled" is only ever disclosed to someone who already proved they hold
  // the credentials — otherwise the distinct status code reintroduces the
  // account enumeration the uniform 401 above exists to prevent.
  if (user.active !== true) {
    return res.status(403).json({
      success: false,
      message: 'Your account has been deactivated. Contact your administrator.',
      code: 'ACCOUNT_DEACTIVATED',
    });
  }

  // Unchanged JWT implementation — same secret, same signer, same 8h expiry.
  // username is the identity claim; email rides along so downstream alerting
  // has the recipient without a second store lookup. id/role remain what
  // middleware/rbac.js authorizes on.
  const token = signToken(
    { username: user.username, email: user.email, role: user.role, id: user.id },
    { expiresIn: '8h' }
  );
  res.json({ token, username: user.username, email: user.email, role: user.role });
}

app.post('/auth/login', loginHandler);
app.post('/api/auth/login', loginHandler);

// ─── Auth endpoints ──────────────────────────────
// POST /auth/login  — handled above
// GET  /auth/me     — session validation below
// POST /auth/logout — stateless, see comment at the route

app.get('/auth/me', (req, res) => {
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

  const user = findUserById(decoded.id);
  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Account not found. Please log in again.',
      code: 'USER_NOT_FOUND',
    });
  }

  if (!user.active) {
    return res.status(401).json({
      success: false,
      message: 'Your account has been deactivated. Contact your administrator.',
      code: 'ACCOUNT_DEACTIVATED',
    });
  }

  res.json({
    success: true,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      active: user.active,
      receiveEmailAlerts: user.receiveEmailAlerts,
      createdAt: user.createdAt,
    },
  });
});

// JWT is stateless — the server can't truly invalidate a token, so the
// frontend just clears localStorage. This gives it a clean API call to make
// on logout instead of silently dropping storage, and a hook for future
// token blacklisting if that's ever needed.
app.post('/auth/logout', (req, res) => {
  res.json({ success: true, message: 'Logged out successfully.' });
});

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Missing authentication token' });
  }
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid or expired token' });
  }
}

// ---------------------------------------------------------------------------
// User management — Phase 2 CRUD over server/data/users.json, Phase 4 adds
// superAdminOnly gating: only SUPER_ADMIN may list, create, update, or
// delete users. Passwords are never returned to the client.
// ---------------------------------------------------------------------------

function sanitizeUser(user) {
  const { password, ...safe } = user;
  return safe;
}

// ---------------------------------------------------------------------------
// Field validators shared by the create and update routes.
//
// Each returns an { status, body } problem descriptor or null, so the two
// handlers express their rules as a single short-circuiting chain instead of
// duplicating the same checks with slightly different wording. Every rule is
// enforced here regardless of what the form already checked — the client's
// validation is a convenience, not a control.
// ---------------------------------------------------------------------------

function badRequest(message) {
  return { status: 400, body: { error: 'Bad Request', message } };
}

/**
 * Username is the login identifier, so it must be unique — a duplicate would
 * make findUserByUsername ambiguous. Comparison is case-insensitive, so
 * "Admin" collides with "admin".
 *
 * @param {unknown} username
 * @param {string} [exceptId] Record to ignore, so an edit that leaves the
 *   username unchanged doesn't collide with itself.
 */
function findUsernameProblem(username, exceptId) {
  if (!isValidUsername(username)) {
    return badRequest(
      `Username must be at least ${MIN_USERNAME_LENGTH} characters and contain only letters, numbers, and underscores`
    );
  }
  if (usernameExists(username, exceptId)) {
    return { status: 409, body: { error: 'Conflict', message: 'Username already exists' } };
  }
  return null;
}

/**
 * Email never authenticates anyone, but it must still be unique: it is the
 * delivery address for alert notifications, and a duplicate would leave two
 * accounts receiving the same mail with no way to tell them apart.
 *
 * @param {unknown} email
 * @param {string} [exceptId] Record to ignore, so an edit that leaves the
 *   address unchanged doesn't collide with itself.
 */
function findEmailProblem(email, exceptId) {
  if (!isValidEmail(email)) {
    return badRequest('Please enter a valid email address');
  }
  if (emailExists(email, exceptId)) {
    return { status: 409, body: { error: 'Conflict', message: 'Email address already exists' } };
  }
  return null;
}

function findRoleProblem(role) {
  const allowed = Object.values(ROLES);
  if (!allowed.includes(role)) {
    return badRequest(`Role must be one of: ${allowed.join(', ')}`);
  }
  return null;
}

function findPasswordProblem(password) {
  if (!isNonEmptyString(password) || password.length < MIN_PASSWORD_LENGTH) {
    return badRequest(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  return null;
}

// Booleans are type-checked rather than coerced: Boolean('false') is true, so
// a string slipping through would silently invert the caller's intent.
function findBooleanProblem(value, field) {
  if (typeof value !== 'boolean') {
    return badRequest(`${field} must be true or false`);
  }
  return null;
}

app.get('/api/users', superAdminOnly, (_req, res) => {
  try {
    res.json(getAllUsers().map(sanitizeUser));
  } catch (err) {
    res.status(500).json({ error: 'Internal Server Error', message: err.message });
  }
});

app.post('/api/users', superAdminOnly, (req, res) => {
  const body = req.body || {};
  const { username, email, password, role, active, receiveEmailAlerts } = body;

  if (!isNonEmptyString(username) || !isNonEmptyString(email) || !isNonEmptyString(role)) {
    return res
      .status(400)
      .json({ error: 'Bad Request', message: 'username, email, password, and role are required' });
  }

  const problem =
    findUsernameProblem(username) ||
    findEmailProblem(email) ||
    findRoleProblem(role) ||
    findPasswordProblem(password) ||
    (active !== undefined && findBooleanProblem(active, 'active')) ||
    (receiveEmailAlerts !== undefined &&
      findBooleanProblem(receiveEmailAlerts, 'receiveEmailAlerts'));

  if (problem) {
    return res.status(problem.status).json(problem.body);
  }

  try {
    const newUser = createUser({ username, email, password, role, active, receiveEmailAlerts });
    res.status(201).json(sanitizeUser(newUser));
  } catch (err) {
    res.status(500).json({ error: 'Internal Server Error', message: err.message });
  }
});

app.put('/api/users/:id', superAdminOnly, (req, res) => {
  const existing = findUserById(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Not Found', message: 'User not found' });
  }

  const body = req.body || {};
  const { username, email, password, role, active, receiveEmailAlerts } = body;

  // This route applies partial updates — the Users page's activate/deactivate
  // toggle sends only { active } — so each field is validated only when the
  // caller actually supplies it. "Username and email are mandatory" is
  // therefore enforced as an invariant on the resulting record rather than as
  // required keys on every request body: either may be changed, but never
  // cleared, and a record that somehow lacks a valid one cannot be updated
  // until one is supplied.
  const problem =
    ('username' in body
      ? findUsernameProblem(username, existing.id)
      : !isValidUsername(existing.username) &&
        badRequest('This account has no valid username. Include a valid "username" field to set one.')) ||
    ('email' in body
      ? findEmailProblem(email, existing.id)
      : !isValidEmail(existing.email) &&
        badRequest('This account has no valid email address. Include a valid "email" field to set one.')) ||
    ('role' in body && findRoleProblem(role)) ||
    // Only validated when present. The Edit User form omits the key entirely
    // when the password box is left blank, which is what "leave the existing
    // password unchanged" looks like on the wire.
    ('password' in body && findPasswordProblem(password)) ||
    ('active' in body && findBooleanProblem(active, 'active')) ||
    ('receiveEmailAlerts' in body &&
      findBooleanProblem(receiveEmailAlerts, 'receiveEmailAlerts'));

  if (problem) {
    return res.status(problem.status).json(problem.body);
  }

  const updates = {};
  if (username !== undefined) updates.username = username;
  if (email !== undefined) updates.email = email;
  // Guarded on a non-empty string rather than !== undefined: an empty value
  // must never reach the store, which would write it through unhashed.
  if (isNonEmptyString(password)) updates.password = password;
  if (role !== undefined) updates.role = role;
  if (active !== undefined) updates.active = active;
  if (receiveEmailAlerts !== undefined) updates.receiveEmailAlerts = receiveEmailAlerts;

  try {
    const updated = updateUser(req.params.id, updates);
    res.json(sanitizeUser(updated));
  } catch (err) {
    res.status(500).json({ error: 'Internal Server Error', message: err.message });
  }
});

app.delete('/api/users/:id', superAdminOnly, (req, res) => {
  try {
    const deleted = deleteUser(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Not Found', message: 'User not found' });
    }
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: 'Internal Server Error', message: err.message });
  }
});

// ---------------------------------------------------------------------------
// Channel tags bridge: Mirth 4.5.2 has no per-tag REST endpoints (confirmed
// against a live server — POST/PUT/DELETE /channelTags/{id} don't exist).
// Tags are a single Set<ChannelTag> at GET/PUT /server/channelTags. This
// bridge exposes a conventional per-resource REST interface to the frontend
// (GET/POST/PUT/DELETE /api/channelTags[/:id]) and translates each call into
// a fetch-the-whole-set, modify, PUT-the-whole-set-back sequence.
// ---------------------------------------------------------------------------

function normalizeTag(raw) {
  const channelIdsRaw = raw?.channelIds?.string;
  return {
    id: raw.id,
    name: raw.name,
    channelIds: channelIdsRaw ? (Array.isArray(channelIdsRaw) ? channelIdsRaw : [channelIdsRaw]) : [],
    backgroundColor: raw.backgroundColor || { red: 100, green: 149, blue: 237, alpha: 255 },
  };
}

async function getMirthChannelTagSet() {
  const response = await mirthClient().get('/server/channelTags');
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Mirth responded with HTTP ${response.status} for GET /server/channelTags`);
  }
  const raw = response.data?.set?.channelTag;
  const tags = raw ? (Array.isArray(raw) ? raw : [raw]) : [];
  return tags.map(normalizeTag);
}

async function putMirthChannelTagSet(tags) {
  const body = {
    set: {
      channelTag: tags.map((t) => ({
        id: t.id,
        name: t.name,
        channelIds: { string: t.channelIds || [] },
        backgroundColor: t.backgroundColor,
      })),
    },
  };
  const response = await mirthClient().put('/server/channelTags', body);
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Mirth responded with HTTP ${response.status} for PUT /server/channelTags`);
  }
  return getMirthChannelTagSet();
}

app.get('/api/channelTags', requireAuth, async (_req, res) => {
  try {
    res.json(await getMirthChannelTagSet());
  } catch (err) {
    res.status(502).json({ error: 'Bad Gateway', message: err.message });
  }
});

app.post('/api/channelTags', requireAuth, async (req, res) => {
  try {
    const tags = await getMirthChannelTagSet();
    const newTag = normalizeTag({
      id: req.body?.id || crypto.randomUUID(),
      name: req.body?.name,
      channelIds: { string: req.body?.channelIds || [] },
      backgroundColor: req.body?.backgroundColor,
    });
    const updated = await putMirthChannelTagSet([...tags, newTag]);
    res.status(201).json(updated.find((t) => t.id === newTag.id) || newTag);
  } catch (err) {
    res.status(502).json({ error: 'Bad Gateway', message: err.message });
  }
});

app.put('/api/channelTags/:tagId', requireAuth, async (req, res) => {
  try {
    const tags = await getMirthChannelTagSet();
    const idx = tags.findIndex((t) => t.id === req.params.tagId);
    if (idx === -1) return res.status(404).json({ error: 'Not Found', message: 'Tag not found' });
    const updatedTag = {
      ...tags[idx],
      ...req.body,
      id: req.params.tagId,
    };
    tags[idx] = updatedTag;
    const updated = await putMirthChannelTagSet(tags);
    res.json(updated.find((t) => t.id === req.params.tagId) || updatedTag);
  } catch (err) {
    res.status(502).json({ error: 'Bad Gateway', message: err.message });
  }
});

app.delete('/api/channelTags/:tagId', requireAuth, async (req, res) => {
  try {
    const tags = await getMirthChannelTagSet();
    const remaining = tags.filter((t) => t.id !== req.params.tagId);
    if (remaining.length === tags.length) {
      return res.status(404).json({ error: 'Not Found', message: 'Tag not found' });
    }
    await putMirthChannelTagSet(remaining);
    res.status(204).end();
  } catch (err) {
    res.status(502).json({ error: 'Bad Gateway', message: err.message });
  }
});

// Channel groups: Mirth's real REST path is lowercase /channelgroups (not
// /channelGroups) — confirmed against a live server, same casing quirk as
// most of Mirth's other REST resources. Otherwise this is a plain forward,
// no bulk-set translation needed like channelTags.
app.get('/api/channelGroups', requireAuth, async (_req, res) => {
  try {
    const response = await mirthClient().get('/channelgroups');
    res.status(response.status);
    res.set('Content-Type', response.headers['content-type'] || 'application/json');
    res.send(response.data);
  } catch (err) {
    res.status(502).json({ error: 'Bad Gateway', message: err.message });
  }
});

// Lets the Settings page "Test connection" button try arbitrary
// host/port/user/pass without touching the credentials the rest of the
// app uses (those stay server-side in .env).
app.post('/api/_meta/test-connection', requireAuth, async (req, res) => {
  const { host, port, username, password } = req.body || {};
  const targetUrl = `https://${host || MIRTH_HOST}:${port || MIRTH_PORT}/api/server/status`;

  try {
    const response = await axios.get(targetUrl, {
      httpsAgent: insecureAgent,
      timeout: 8000,
      validateStatus: () => true,
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        Accept: 'application/json',
        Authorization: basicAuthHeader(username || MIRTH_USERNAME, password || MIRTH_PASSWORD),
      },
    });

    if (response.status >= 200 && response.status < 300) {
      return res.json({ ok: true, status: response.status, data: response.data });
    }
    return res.status(200).json({
      ok: false,
      status: response.status,
      message: `Mirth responded with HTTP ${response.status}`,
    });
  } catch (err) {
    return res.status(200).json({ ok: false, message: err.message });
  }
});

// ---------------------------------------------------------------------------
// Server monitoring — Phase 7. These routes are thin: they read a snapshot
// from the monitoring service and serialize it. All scheduling, probing, and
// state logic lives in services/, deliberately out of the request path.
//
// Registered here, ahead of the app.all('/api/*') catch-all below, so Express
// matches them before the generic Mirth proxy would swallow them.
//
// NOTE on paths: monitoring health is served at /api/monitoring/status, NOT
// /api/server/status. The latter is already a live proxy route into Mirth's
// own /server/status, relied on by the sidebar connection indicator
// (App.jsx) and the Server Status page (ServerStatus.jsx). Shadowing it here
// would silently break both.
// ---------------------------------------------------------------------------

app.get('/api/monitoring/status', requireAuth, (_req, res) => {
  res.json({
    ...monitoringService.getStatus(),
    // Whether the scheduler loop is live. Composed here rather than inside the
    // service so the service never has to depend on the scheduler that drives
    // it — that dependency only runs one way.
    monitoringActive: scheduler.isRunning(),
  });
});

app.get('/api/alerts', requireAuth, (_req, res) => {
  res.json(monitoringService.getAlerts());
});

// Shared forwarding body used by both the gated channel-action routes below
// and the generic catch-all — extracted so RBAC can be inserted ahead of it
// for specific paths without duplicating or altering the forwarding logic
// itself. Forwards method, query string, and JSON body straight through to
// Mirth, with auth/headers injected.
async function forwardToMirth(req, res) {
  const mirthPath = req.originalUrl.replace(/^\/api/, '');
  const client = mirthClient();

  try {
    const response = await client.request({
      url: mirthPath,
      method: req.method,
      data: ['GET', 'HEAD'].includes(req.method) ? undefined : req.body,
      headers:
        req.headers['content-type'] && !['GET', 'HEAD'].includes(req.method)
          ? { 'Content-Type': req.headers['content-type'] }
          : undefined,
    });

    res.status(response.status);
    res.set('Content-Type', response.headers['content-type'] || 'application/json');
    res.send(response.data);
  } catch (err) {
    console.error(`[proxy] ${req.method} ${mirthPath} failed:`, err.message);
    res.status(502).json({
      error: 'Bad Gateway',
      message: `Could not reach Mirth Connect at ${MIRTH_BASE_URL}`,
      detail: err.message,
    });
  }
}

// ---------------------------------------------------------------------------
// Mirth channel control — Phase 4. These routes mutate a channel's running
// state, so they're gated to developerAndAbove (SUPER_ADMIN, DEVELOPER)
// ahead of the generic catch-all below. Registered here (before the
// wildcard) so Express matches these specific paths first.
//
// _enable/_disable are what the frontend actually calls (mirthApi.js);
// enabled/true /enabled/false are gated too for defense-in-depth in case
// that path is ever hit directly against the proxy.
// ---------------------------------------------------------------------------

const CHANNEL_ACTION_SUFFIXES = [
  '_start',
  '_stop',
  '_halt',
  '_pause',
  '_resume',
  '_redeploy',
  '_deploy',
  '_undeploy',
  '_enable',
  '_disable',
];

CHANNEL_ACTION_SUFFIXES.forEach((suffix) => {
  app.post(`/api/channels/:id/${suffix}`, developerAndAbove, forwardToMirth);
});
app.post('/api/channels/:id/enabled/true', developerAndAbove, forwardToMirth);
app.post('/api/channels/:id/enabled/false', developerAndAbove, forwardToMirth);

// Message APIs — same developerAndAbove gate as channel control. ADMINISTRATOR
// and READONLY may see the channel list, but not per-channel message content.
app.get('/api/channels/:id/messages', developerAndAbove, forwardToMirth);

// Generic proxy for every other /api/* call — unchanged behavior, just now
// calling the extracted forwardToMirth helper.
app.all('/api/*', requireAuth, forwardToMirth);

app.use((err, _req, res, _next) => {
  console.error('[proxy] unhandled error:', err);
  res.status(500).json({ error: 'Internal Server Error', message: err.message });
});

const SECURITY_BANNER = `
╔══════════════════════════════════════╗
║         MirthOps Security            ║
╠══════════════════════════════════════╣
║  RBAC enforcement : ENABLED          ║
║  User store       : users.json       ║
║  Password hashing : bcrypt           ║
║  Session tokens   : JWT (8h expiry)  ║
╠══════════════════════════════════════╣
║  SUPER_ADMIN : full access           ║
║  DEVELOPER   : channels + read       ║
║  ADMINISTRATOR: read only            ║
║  READONLY    : dashboard only        ║
╚══════════════════════════════════════╝
`;

const ROUTE_PERMISSION_TABLE = [
  ['Route group', 'SUPER_ADMIN', 'DEVELOPER', 'ADMIN', 'READONLY'],
  ['GET /api/channels/*', '✓', '✓', '✓', '✓'],
  ['GET /api/server/*', '✓', '✓', '✓', '✓'],
  ['POST /api/channels/_start', '✓', '✓', '✗', '✗'],
  ['POST /api/channels/_stop', '✓', '✓', '✗', '✗'],
  ['POST /api/channels/_*', '✓', '✓', '✗', '✗'],
  ['GET /api/users', '✓', '✗', '✗', '✗'],
  ['POST /api/users', '✓', '✗', '✗', '✗'],
  ['PUT /api/users/:id', '✓', '✗', '✗', '✗'],
  ['DELETE /api/users/:id', '✓', '✗', '✗', '✗'],
  ['GET /auth/me', '✓', '✓', '✓', '✓'],
  ['POST /auth/logout', '✓', '✓', '✓', '✓'],
];

function printRoutePermissionTable() {
  const widths = ROUTE_PERMISSION_TABLE[0].map((_, col) =>
    Math.max(...ROUTE_PERMISSION_TABLE.map((row) => row[col].length))
  );
  console.log(
    ROUTE_PERMISSION_TABLE.map((row) => row.map((cell, col) => cell.padEnd(widths[col])).join('  ')).join('\n')
  );
}

app.listen(PROXY_PORT, () => {
  console.log(`MirthOps proxy listening on http://localhost:${PROXY_PORT}`);
  console.log(`Forwarding /api/* -> ${MIRTH_BASE_URL}`);
  console.log(SECURITY_BANNER);
  printRoutePermissionTable();

  // Started only once the proxy is actually accepting connections, so the
  // first probe never races the boot sequence. MONITOR_ENABLED=false skips it
  // for test runs where an unreachable Mirth would log a failure every cycle.
  if (monitoringConfig.enabled) {
    scheduler.start();
  } else {
    console.log('[monitor] disabled via MONITOR_ENABLED=false');
  }
});
