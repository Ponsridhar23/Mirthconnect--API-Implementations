import { useQuery } from '@tanstack/react-query';
import { fetchMonitoringStatus, fetchServerAlerts } from '../api/mirthApi.js';

/**
 * Poll cadence for the Alerts page.
 *
 * Deliberately FASTER than the backend's 60s health-check interval. Matching
 * the two at 60s each stacked the delays: a status change could sit in the
 * backend for a full poll cycle before the UI asked for it, so the page lagged
 * reality by up to ~120s and appeared to only update on a manual refresh.
 *
 * Polling here is cheap — /api/monitoring/status is an in-memory read on the
 * proxy and never touches Mirth — so a short interval costs nothing and bounds
 * the UI lag to this value plus however long the backend takes to notice.
 *
 * Deliberately NOT tied to SettingsContext.refreshInterval: that setting drives
 * Mirth channel/statistics polling, and a user who sets it to "manual only"
 * should not silently stop seeing server-down alerts.
 */
export const MONITORING_REFRESH_MS = 15000;

const QUERY_OPTIONS = {
  refetchInterval: MONITORING_REFRESH_MS,
  // Keep polling while the tab is backgrounded so an outage that starts while
  // the user is elsewhere is already on screen when they come back.
  refetchIntervalInBackground: true,
  // ...and refresh immediately on focus, rather than waiting out the interval.
  refetchOnWindowFocus: true,
  // The backend holds monitoring state in memory, so a remount should show the
  // current snapshot immediately rather than a cached one from minutes ago.
  staleTime: 0,
  retry: 1,
};

/**
 * Current health of the monitored Mirth server.
 * @see GET /api/monitoring/status
 */
export function useMonitoringStatus() {
  return useQuery({
    queryKey: ['monitoring-status'],
    queryFn: fetchMonitoringStatus,
    ...QUERY_OPTIONS,
  });
}

/**
 * Active server-down alerts — one record per notified recipient.
 *
 * Returns [] while the server is UP. Note that an empty array does NOT by
 * itself mean the server is healthy: it is also empty when the server is DOWN
 * and no active user has receiveEmailAlerts enabled. Callers must read the
 * authoritative state from useMonitoringStatus().
 *
 * @see GET /api/alerts
 */
export function useServerAlerts() {
  return useQuery({
    queryKey: ['server-alerts'],
    queryFn: fetchServerAlerts,
    ...QUERY_OPTIONS,
  });
}
