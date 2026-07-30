/**
 * Monitoring configuration — the single source of truth for what is watched,
 * how often, and for how long a check may hang.
 *
 * Every value is environment-overridable so the same build runs against a
 * local Mirth, a UAT box, or a production cluster without a code change.
 * Reads process.env directly, matching the convention already established by
 * utils/jwt.js (server.js owns the one dotenv.config() call).
 */

// MIRTH_USERNAME / MIRTH_PASSWORD intentionally have no defaults — a hardcoded
// fallback credential is a secret committed to source control. server.js
// validates their presence at startup and exits if either is missing, so by the
// time this module is used they are guaranteed to be set.
const {
  MIRTH_HOST = 'localhost',
  MIRTH_PORT = '8443',
  MIRTH_USERNAME,
  MIRTH_PASSWORD,

  MONITOR_SERVER_NAME = 'Local Server',
  MONITOR_BASE_URL,
  MONITOR_HEALTH_PATH = '/api/server/about',
  MONITOR_INTERVAL_MS = '60000',
  MONITOR_TIMEOUT_MS = '10000',
  MONITOR_ENABLED = 'true',
} = process.env;

/**
 * Parse a positive integer from an env string, falling back rather than
 * throwing — a typo in .env should not stop the whole proxy from booting, but
 * it must not silently become NaN and turn setInterval into a busy loop.
 *
 * @param {string} raw
 * @param {number} fallback
 * @param {string} label Used only in the warning.
 * @returns {number}
 */
function toPositiveInt(raw, fallback, label) {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    console.warn(`[monitor] ${label} is not a positive integer ("${raw}") — falling back to ${fallback}`);
    return fallback;
  }
  return parsed;
}

// Defaults to the same Mirth instance the proxy already forwards to, so the
// two can never drift apart, while MONITOR_BASE_URL allows watching a
// different host if that is ever needed.
const baseUrl = (MONITOR_BASE_URL || `https://${MIRTH_HOST}:${MIRTH_PORT}`).replace(/\/+$/, '');
const healthPath = MONITOR_HEALTH_PATH.startsWith('/') ? MONITOR_HEALTH_PATH : `/${MONITOR_HEALTH_PATH}`;

const monitoringConfig = Object.freeze({
  serverName: MONITOR_SERVER_NAME,
  baseUrl,
  healthPath,
  healthUrl: `${baseUrl}${healthPath}`,
  intervalMs: toPositiveInt(MONITOR_INTERVAL_MS, 60000, 'MONITOR_INTERVAL_MS'),
  timeoutMs: toPositiveInt(MONITOR_TIMEOUT_MS, 10000, 'MONITOR_TIMEOUT_MS'),
  // Opt-out switch for test runs and CI, where an unreachable Mirth would
  // otherwise log a failed check every interval.
  enabled: MONITOR_ENABLED !== 'false',
  // Mirth's admin API requires Basic Auth; without it every check would come
  // back 401 and the server would look permanently DOWN. Never included in
  // any API response — see monitoringService.getStatus().
  auth: Object.freeze({ username: MIRTH_USERNAME, password: MIRTH_PASSWORD }),
});

module.exports = monitoringConfig;
