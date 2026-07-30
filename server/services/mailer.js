/**
 * Mailer — owns the SMTP transport and nothing else.
 *
 * Knows how to send an email; knows nothing about monitoring, alerts, or
 * transitions. Same separation as healthChecker: one job, no accumulated
 * state, trivially testable in isolation.
 */

const nodemailer = require('nodemailer');
const smtpConfig = require('../config/smtp');

// Created lazily and reused. nodemailer pools connections internally, so
// building a transport per send would open a new TCP+TLS handshake every
// time — wasteful, and enough of a burst to trip provider rate limits during
// a flapping outage.
let transport = null;
// The "not configured" warning is worth saying once at the first attempt, not
// on every transition for the lifetime of the process.
let warnedNotConfigured = false;

function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: smtpConfig.host,
      port: smtpConfig.port,
      secure: smtpConfig.secure,
      auth: { user: smtpConfig.auth.user, pass: smtpConfig.auth.pass },
    });
  }
  return transport;
}

/**
 * Send one email.
 *
 * Never throws. A failed send is an expected operational outcome — the mail
 * server can be down independently of Mirth — and must not take down the
 * monitoring loop that called it.
 *
 * @param {{ to: string, subject: string, text: string, html?: string }} message
 * @returns {Promise<{ sent: boolean, skipped?: boolean, reason?: string, messageId?: string }>}
 */
async function sendMail({ to, subject, text, html }) {
  if (!smtpConfig.enabled) {
    const reason = smtpConfig.configured
      ? 'SMTP disabled via SMTP_ENABLED=false'
      : 'SMTP not configured — set SMTP_USER and SMTP_PASSWORD in server/.env';

    if (!warnedNotConfigured) {
      console.warn(`[mailer] ${reason}. Alert emails will be skipped.`);
      warnedNotConfigured = true;
    }
    return { sent: false, skipped: true, reason };
  }

  if (!to) {
    return { sent: false, skipped: true, reason: 'No recipients' };
  }

  try {
    const info = await getTransport().sendMail({
      from: smtpConfig.fromName ? `"${smtpConfig.fromName}" <${smtpConfig.from}>` : smtpConfig.from,
      to,
      subject,
      text,
      html,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[mailer] failed to send "${subject}":`, err.message);
    return { sent: false, reason: err.message };
  }
}

/**
 * Verify the SMTP connection and credentials without sending anything.
 * Not called during normal operation — exposed for a future settings/test
 * endpoint and for manual diagnosis.
 */
async function verifyConnection() {
  if (!smtpConfig.enabled) {
    return { ok: false, reason: smtpConfig.configured ? 'SMTP disabled' : 'SMTP not configured' };
  }
  try {
    await getTransport().verify();
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}

module.exports = { sendMail, verifyConnection };
