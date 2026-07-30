/**
 * Alert notifier — decides whether a status transition warrants an email,
 * composes it, and hands it to the mailer.
 *
 * Sits between monitoringService (which knows the state) and mailer (which
 * knows SMTP), so neither has to know about the other. Recipients are passed
 * in rather than looked up here: that keeps the user-store dependency in one
 * place and avoids a require cycle back into monitoringService.
 */

const monitoringConfig = require('../config/monitoring');
const { sendMail } = require('./mailer');

/**
 * Decide which email, if any, a transition warrants.
 *
 * The four specified cases, plus the two UNKNOWN edges that only occur on the
 * first check after a restart:
 *
 *   UP      -> DOWN   send outage        (changed)
 *   DOWN    -> DOWN   nothing            (changed === false, never reaches here)
 *   DOWN    -> UP     send recovery      (changed)
 *   UP      -> UP     nothing            (changed === false, never reaches here)
 *   UNKNOWN -> DOWN   send outage        — Mirth was already down at boot and
 *                                          an operator still needs to know
 *   UNKNOWN -> UP     nothing            — a healthy boot recovered nothing,
 *                                          so a "recovered" email would be a lie
 *
 * @param {{ changed: boolean, previous: string, current: string }} transition
 * @returns {'OUTAGE'|'RECOVERY'|null}
 */
function classifyTransition({ changed, previous, current }) {
  if (!changed) return null;
  if (current === 'DOWN') return 'OUTAGE';
  if (current === 'UP' && previous === 'DOWN') return 'RECOVERY';
  return null;
}

/**
 * Compact, unambiguous timestamp for email subjects: "2026-07-30 15:42 UTC".
 *
 * The subject carries the event time because mail clients thread by subject —
 * two outages with an identical subject collapse into one conversation, and the
 * second alert becomes invisible to the recipient.
 */
function subjectStamp(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return ` — ${d.toISOString().replace('T', ' ').slice(0, 16)} UTC`;
}

function buildOutageEmail(status) {
  const subject = `[MirthOps] ${status.serverName} is DOWN${subjectStamp(status.lastStatusChangeAt)}`;
  const lines = [
    `${status.serverName} is not responding.`,
    '',
    `Server      : ${status.serverName}`,
    `URL         : ${status.baseUrl}${status.healthPath}`,
    `Status      : DOWN`,
    `Detected at : ${status.lastStatusChangeAt}`,
    `Reason      : ${status.lastFailureMessage || 'Unknown'}`,
    status.statusCode ? `HTTP status : ${status.statusCode}` : null,
    '',
    `Checks are continuing every ${status.intervalMs / 1000} seconds. You will`,
    'receive a follow-up email when the server recovers.',
    '',
    '— MirthOps Monitoring',
  ].filter((line) => line !== null);

  return { subject, text: lines.join('\n') };
}

function buildRecoveryEmail(status) {
  const subject = `[MirthOps] ${status.serverName} has RECOVERED${subjectStamp(status.lastStatusChangeAt)}`;
  const lines = [
    `${status.serverName} is responding again.`,
    '',
    `Server        : ${status.serverName}`,
    `URL           : ${status.baseUrl}${status.healthPath}`,
    `Status        : UP`,
    `Recovered at  : ${status.lastStatusChangeAt}`,
    status.responseTimeMs != null ? `Response time : ${status.responseTimeMs}ms` : null,
    '',
    'No further action is required.',
    '',
    '— MirthOps Monitoring',
  ].filter((line) => line !== null);

  return { subject, text: lines.join('\n') };
}

/**
 * Send the email a transition warrants, if any.
 *
 * One email per transition, addressed to every eligible recipient — not one
 * email each. A three-hour outage therefore produces exactly two emails
 * (outage, then recovery) rather than one per check interval.
 *
 * Never throws: notification is a side effect of monitoring and must not be
 * able to interrupt it.
 *
 * @param {object} params
 * @param {{changed: boolean, previous: string, current: string}} params.transition
 * @param {Array<{username: string, email: string}>} params.recipients
 * @param {object} params.status A monitoringService.getStatus() snapshot.
 * @returns {Promise<{ sent: boolean, kind?: string, skipped?: boolean, reason?: string }>}
 */
async function notifyTransition({ transition, recipients, status }) {
  const kind = classifyTransition(transition);
  if (!kind) return { sent: false, skipped: true, reason: 'No email required for this transition' };

  const addresses = (recipients || []).map((r) => r.email).filter(Boolean);
  if (addresses.length === 0) {
    console.warn(
      `[notifier] ${monitoringConfig.serverName} ${kind} — no eligible recipients ` +
        '(no active user has receiveEmailAlerts enabled)'
    );
    return { sent: false, kind, skipped: true, reason: 'No eligible recipients' };
  }

  const { subject, text } = kind === 'OUTAGE' ? buildOutageEmail(status) : buildRecoveryEmail(status);
  const result = await sendMail({ to: addresses.join(', '), subject, text });

  if (result.sent) {
    console.log(`[notifier] ${kind} email sent to ${addresses.length} recipient(s)`);
  }
  return { ...result, kind };
}

module.exports = { notifyTransition, classifyTransition };
