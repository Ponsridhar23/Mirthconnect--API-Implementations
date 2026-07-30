/**
 * SMTP configuration — the single source of truth for how alert mail is sent.
 *
 * Mirrors the shape and conventions of config/monitoring.js: every value is
 * environment-overridable, process.env is read directly (server.js owns the
 * one dotenv.config() call), and the exported object is frozen.
 *
 * Defaults target Microsoft 365 / Outlook, which is the intended transport for
 * this deployment. Host, port, and TLS mode remain configurable so an internal
 * relay or a different provider needs no code change.
 */

const {
  SMTP_HOST = 'smtp.office365.com',
  SMTP_PORT = '587',
  SMTP_SECURE = 'false',
  SMTP_USER = '',
  SMTP_PASSWORD = '',
  SMTP_FROM = '',
  SMTP_FROM_NAME = 'MirthOps Monitoring',
  SMTP_ENABLED = 'true',
} = process.env;

function toPositiveInt(raw, fallback, label) {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    console.warn(`[mailer] ${label} is not a positive integer ("${raw}") — falling back to ${fallback}`);
    return fallback;
  }
  return parsed;
}

// Credentials are what make the difference between "configured" and "declared
// but unusable". Without them the mailer degrades to a no-op rather than
// throwing on every transition — monitoring must keep working even when mail
// is not set up yet.
const configured = Boolean(SMTP_USER && SMTP_PASSWORD);

const smtpConfig = Object.freeze({
  host: SMTP_HOST,
  // 587 = STARTTLS (secure:false, upgraded after EHLO). 465 = implicit TLS
  // (secure:true). Office 365 uses 587; getting this pair wrong is the most
  // common cause of a silent connection hang.
  port: toPositiveInt(SMTP_PORT, 587, 'SMTP_PORT'),
  secure: SMTP_SECURE === 'true',
  auth: Object.freeze({ user: SMTP_USER, pass: SMTP_PASSWORD }),
  // Most providers reject a From that does not match the authenticated user,
  // so default to it rather than inventing an address.
  from: SMTP_FROM || SMTP_USER,
  fromName: SMTP_FROM_NAME,
  configured,
  enabled: SMTP_ENABLED !== 'false' && configured,
});

module.exports = smtpConfig;
