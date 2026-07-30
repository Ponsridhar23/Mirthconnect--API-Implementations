/**
 * Monitoring service — owns the current health state of the monitored server
 * and derives alerts from it.
 *
 * Deliberately has no timer and performs no I/O: the scheduler decides *when*
 * a check happens, the health checker decides *what* one check returned, and
 * this module decides *what that means*. Keeping the decision logic free of
 * both concerns is what makes it testable by feeding it synthetic results.
 *
 * State is in-memory and resets on restart. That is correct for "current
 * status" — a freshly booted process has genuinely not checked anything yet —
 * and alert history belongs in a store, which is out of scope for this session.
 */

const monitoringConfig = require('../config/monitoring');
const { getAllUsers } = require('../data/userStore');
const { notifyTransition } = require('./alertNotifier');

const STATUS = Object.freeze({
  UP: 'UP',
  DOWN: 'DOWN',
  // Before the first check completes the status is honestly unknown. Reporting
  // UP would be a lie and DOWN would raise a false alert on every restart.
  UNKNOWN: 'UNKNOWN',
});

const state = {
  status: STATUS.UNKNOWN,
  lastCheckedAt: null,
  lastStatusChangeAt: null,
  responseTimeMs: null,
  statusCode: null,
  consecutiveFailures: 0,
  consecutiveSuccesses: 0,
  lastFailureReason: null,
  lastFailureMessage: null,
  totalChecks: 0,
};

/**
 * Fold one check result into the current state.
 *
 * @param {object} result A healthChecker.checkHealth() result.
 * @returns {{ changed: boolean, previous: string, current: string }}
 *   `changed` is true only on an actual transition, so the caller can log or
 *   (in a later session) send mail exactly once per state change rather than
 *   once per interval.
 */
function recordResult(result) {
  const previous = state.status;
  const current = result.healthy ? STATUS.UP : STATUS.DOWN;

  state.totalChecks += 1;
  state.lastCheckedAt = result.checkedAt;
  state.responseTimeMs = result.responseTimeMs;
  state.statusCode = result.statusCode;

  if (result.healthy) {
    state.consecutiveSuccesses += 1;
    state.consecutiveFailures = 0;
    state.lastFailureReason = null;
    state.lastFailureMessage = null;
  } else {
    state.consecutiveFailures += 1;
    state.consecutiveSuccesses = 0;
    state.lastFailureReason = result.reason;
    state.lastFailureMessage = result.message;
  }

  const changed = previous !== current;
  if (changed) {
    // Anchors the outage. alertTime reports when the server went down, not
    // when the most recent check happened to notice it was still down.
    state.lastStatusChangeAt = result.checkedAt;
  }
  state.status = current;

  const transition = { changed, previous, current };

  // Notification is dispatched from here rather than from the scheduler
  // because the scheduler is deliberately unchanged — it already calls this
  // method and `changed` is the signal the email rules key off.
  //
  // Fired without await on purpose: recordResult stays synchronous, so the
  // scheduler's timing is unaffected by how slowly the mail server responds.
  // notifyTransition never throws, and the .catch is a backstop so a defect
  // inside it can never surface as an unhandled rejection.
  if (changed) {
    notifyTransition({
      transition,
      recipients: getEligibleRecipients(),
      status: getStatus(),
    }).catch((err) => console.error('[monitor] notification dispatch failed:', err.message));
  }

  return transition;
}

/**
 * Users who should receive alert email for this server.
 *
 * Both conditions are required: a deactivated account must stop receiving
 * mail regardless of its preference, and an active user who opted out must be
 * respected. Strict === true rather than truthiness, so a hand-edited
 * users.json carrying the string "false" cannot silently opt someone in.
 *
 * Reads through the existing userStore repository — users.json is never
 * touched directly from here.
 *
 * @returns {Array<object>} Eligible user records, or [] if the store is unreadable.
 */
function getEligibleRecipients() {
  try {
    return getAllUsers().filter((user) => user.active === true && user.receiveEmailAlerts === true);
  } catch (err) {
    // A missing or malformed users.json must not stop health checks; it only
    // means nobody can be notified this cycle.
    console.error('[monitor] could not read alert recipients:', err.message);
    return [];
  }
}

/**
 * Safe snapshot for API responses.
 *
 * Built field by field rather than spreading state or config — config carries
 * the Mirth credentials, and a spread would leak them to any authenticated
 * caller the moment a field was added.
 */
function getStatus() {
  return {
    serverName: monitoringConfig.serverName,
    baseUrl: monitoringConfig.baseUrl,
    healthPath: monitoringConfig.healthPath,
    intervalMs: monitoringConfig.intervalMs,
    timeoutMs: monitoringConfig.timeoutMs,
    status: state.status,
    lastCheckedAt: state.lastCheckedAt,
    lastStatusChangeAt: state.lastStatusChangeAt,
    responseTimeMs: state.responseTimeMs,
    statusCode: state.statusCode,
    consecutiveFailures: state.consecutiveFailures,
    lastFailureReason: state.lastFailureReason,
    lastFailureMessage: state.lastFailureMessage,
    totalChecks: state.totalChecks,
  };
}

/**
 * Current alerts, in the exact record shape the Alerts UI expects.
 *
 * Returns [] whenever the server is UP or not yet checked, which is what
 * drives the "No Active Server Down Alerts." empty state.
 *
 * Timestamps are ISO 8601. The UI formats them with formatDateTime()
 * (client/src/utils/dateFormat.js), which already parses ISO strings — so
 * presentation stays a frontend concern.
 *
 * One record per eligible recipient, all sharing the same server status and
 * alertTime — the outage is a single event, fanned out across the people who
 * should hear about it.
 *
 * @returns {Array<{
 *   id: string,
 *   username: string,
 *   email: string,
 *   status: string,
 *   alertTime: string,
 *   notificationsEnabled: boolean,
 * }>}
 */
function getAlerts() {
  if (state.status !== STATUS.DOWN) return [];

  const outageStartedAt = state.lastStatusChangeAt || state.lastCheckedAt;

  return getEligibleRecipients().map((user) => ({
    // Stable for the lifetime of one outage and unique per recipient, so the
    // UI's list keys do not churn on every poll.
    id: `server-down-${outageStartedAt}-${user.id}`,
    username: user.username,
    email: user.email,
    status: state.status,
    alertTime: outageStartedAt,
    // Always true given the eligibility filter above. Retained because it is
    // part of the record shape the UI renders, and stays meaningful if the
    // filter is ever loosened to list opted-out users too.
    notificationsEnabled: user.receiveEmailAlerts === true,
  }));
}

/** Test seam — restores the pre-first-check state. */
function reset() {
  state.status = STATUS.UNKNOWN;
  state.lastCheckedAt = null;
  state.lastStatusChangeAt = null;
  state.responseTimeMs = null;
  state.statusCode = null;
  state.consecutiveFailures = 0;
  state.consecutiveSuccesses = 0;
  state.lastFailureReason = null;
  state.lastFailureMessage = null;
  state.totalChecks = 0;
}

module.exports = { STATUS, recordResult, getStatus, getAlerts, getEligibleRecipients, reset };
