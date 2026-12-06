import { useEffect } from 'react';

/**
 * Keeps page data fresh across multiple devices logged into the same account
 * by refreshing silently on tab focus, sync events, and a periodic interval.
 */
export function useLiveSync(refreshFn, { intervalMs = 15000, paused = false } = {}) {
  useEffect(() => {
    if (paused) return undefined;

    const triggerSilent = () => {
      if (document.visibilityState === 'visible') {
        refreshFn({ silent: true });
      }
    };

    const timer = window.setInterval(triggerSilent, intervalMs);
    window.addEventListener('focus', triggerSilent);
    document.addEventListener('visibilitychange', triggerSilent);
    window.addEventListener('booktrack:sync-needed', triggerSilent);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', triggerSilent);
      document.removeEventListener('visibilitychange', triggerSilent);
      window.removeEventListener('booktrack:sync-needed', triggerSilent);
    };
  }, [refreshFn, intervalMs, paused]);
}
