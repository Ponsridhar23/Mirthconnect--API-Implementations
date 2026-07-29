import { useEffect, useState } from 'react';

/**
 * Ticks once a second and returns the number of whole seconds remaining
 * until the next auto-refresh, for display in the header countdown.
 * intervalMs <= 0 means auto-refresh is off (manual only).
 */
export function useAutoRefresh(dataUpdatedAt, intervalMs) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!intervalMs || intervalMs <= 0) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [intervalMs]);

  if (!intervalMs || intervalMs <= 0 || !dataUpdatedAt) return null;

  const elapsed = now - dataUpdatedAt;
  const remaining = Math.max(0, Math.ceil((intervalMs - elapsed) / 1000));
  return remaining;
}
