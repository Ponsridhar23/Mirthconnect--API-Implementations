/**
 * Health checker — performs exactly one health probe and classifies the
 * outcome. Stateless by design: it knows nothing about previous checks,
 * current status, or alerts. monitoringService owns all of that.
 *
 * This separation is what makes the checker trivially testable — call it,
 * assert on the returned shape, no clock or accumulated state involved.
 */

const https = require('https');
const axios = require('axios');
const monitoringConfig = require('../config/monitoring');

/**
 * Machine-readable failure reasons mapped to the human labels the UI shows.
 * Callers switch on the key; the label is what reaches a person.
 */
const FAILURE_REASONS = Object.freeze({
  CONNECTION_REFUSED: 'Connection Refused',
  TIMEOUT: 'Timeout',
  NETWORK_ERROR: 'Network Error',
  AUTH_FAILURE: 'Authentication Failure',
  HTTP_ERROR: 'HTTP Error',
});

// Mirth ships with a self-signed certificate. Scope the trust bypass to a
// single agent used only for these probes, rather than setting
// NODE_TLS_REJECT_UNAUTHORIZED=0 and disabling verification process-wide —
// the same reasoning as the agent in server.js.
const insecureAgent = new https.Agent({ rejectUnauthorized: false });

function basicAuthHeader(username, password) {
  return `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
}

/**
 * Map a thrown transport error onto a failure reason.
 *
 * @param {Error & { code?: string }} error
 * @returns {keyof FAILURE_REASONS}
 */
function classifyTransportError(error) {
  const code = error.code;

  if (code === 'ECONNREFUSED') return 'CONNECTION_REFUSED';

  // ECONNABORTED is what axios raises when its own timeout fires; ETIMEDOUT
  // comes from the OS socket layer. Both mean the same thing to an operator.
  if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') return 'TIMEOUT';

  // DNS failures, unreachable hosts, resets, and TLS handshake problems are
  // all "the network did not deliver us to a working server".
  return 'NETWORK_ERROR';
}

/**
 * Map a completed HTTP response onto a failure reason, or null when healthy.
 *
 * @param {number} status
 * @returns {keyof FAILURE_REASONS | null}
 */
function classifyHttpStatus(status) {
  if (status >= 200 && status < 300) return null;
  // Credentials are wrong or lacking permission — the server is reachable but
  // we cannot confirm its health, which counts as DOWN.
  if (status === 401 || status === 403) return 'AUTH_FAILURE';
  return 'HTTP_ERROR';
}

/**
 * Probe the configured health endpoint once.
 *
 * Never throws: a failed probe is a normal outcome of monitoring, not an
 * exceptional one, so the failure is returned as data. That keeps the
 * scheduler free of try/catch noise around its main path.
 *
 * @returns {Promise<{
 *   healthy: boolean,
 *   statusCode: number|null,
 *   responseTimeMs: number,
 *   reason: string|null,
 *   message: string|null,
 *   checkedAt: string,
 * }>}
 */
async function checkHealth() {
  const startedAt = Date.now();

  try {
    const response = await axios.get(monitoringConfig.healthUrl, {
      httpsAgent: insecureAgent,
      timeout: monitoringConfig.timeoutMs,
      // Inspect the status ourselves rather than letting axios throw, so a 401
      // is classified as an auth failure instead of a generic transport error.
      validateStatus: () => true,
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        Accept: 'application/json',
        Authorization: basicAuthHeader(monitoringConfig.auth.username, monitoringConfig.auth.password),
      },
    });

    const reason = classifyHttpStatus(response.status);

    return {
      healthy: reason === null,
      statusCode: response.status,
      responseTimeMs: Date.now() - startedAt,
      reason,
      message: reason ? FAILURE_REASONS[reason] : null,
      checkedAt: new Date().toISOString(),
    };
  } catch (error) {
    const reason = classifyTransportError(error);

    return {
      healthy: false,
      statusCode: null,
      responseTimeMs: Date.now() - startedAt,
      reason,
      message: FAILURE_REASONS[reason],
      checkedAt: new Date().toISOString(),
    };
  }
}

module.exports = { checkHealth, FAILURE_REASONS };
