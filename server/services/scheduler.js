/**
 * Scheduler — owns *when* health checks run, and nothing else.
 *
 * Holds no health state and makes no judgements: it calls the health checker,
 * hands the result to the monitoring service, and logs transitions. Swapping
 * setInterval for a cron library later touches only this file.
 */

const monitoringConfig = require('../config/monitoring');
const { checkHealth } = require('./healthChecker');
const monitoringService = require('./monitoringService');

let timer = null;
let running = false;
// Guards against overlap: if Mirth hangs and a probe takes longer than the
// interval, the next tick must not start a second in-flight request. Without
// this, a slow server accumulates concurrent probes until something breaks.
let checkInProgress = false;

function logTransition({ changed, previous, current }) {
  if (!changed) return;

  const status = monitoringService.getStatus();
  if (current === monitoringService.STATUS.DOWN) {
    console.error(
      `[monitor] ${monitoringConfig.serverName} is DOWN — ${status.lastFailureMessage} (was ${previous})`
    );
  } else {
    console.log(
      `[monitor] ${monitoringConfig.serverName} is UP — responded in ${status.responseTimeMs}ms (was ${previous})`
    );
  }
}

/**
 * Run one cycle. Never rejects — an unexpected throw here would become an
 * unhandled rejection inside a timer callback and could take the process down.
 */
async function runCheck() {
  if (checkInProgress) {
    console.warn('[monitor] previous check still in flight — skipping this interval');
    return;
  }

  checkInProgress = true;
  try {
    const result = await checkHealth();
    logTransition(monitoringService.recordResult(result));
  } catch (err) {
    // checkHealth is written not to throw, so reaching here means a genuine
    // defect rather than an unreachable server. Log it and keep the loop alive.
    console.error('[monitor] unexpected error during health check:', err.message);
  } finally {
    checkInProgress = false;
  }
}

/**
 * Begin monitoring. Idempotent — calling it twice will not create a second
 * timer. Runs one check immediately so status is meaningful straight away
 * rather than UNKNOWN for the first full interval.
 */
function start() {
  if (running) return;
  running = true;

  runCheck();
  timer = setInterval(runCheck, monitoringConfig.intervalMs);

  console.log(
    `[monitor] watching ${monitoringConfig.serverName} at ${monitoringConfig.healthUrl} ` +
      `every ${monitoringConfig.intervalMs / 1000}s (timeout ${monitoringConfig.timeoutMs / 1000}s)`
  );
}

/** Stop monitoring. Idempotent. */
function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  running = false;
}

function isRunning() {
  return running;
}

module.exports = { start, stop, isRunning, runCheck };
