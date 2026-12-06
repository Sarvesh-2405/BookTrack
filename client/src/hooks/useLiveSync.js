import { useEffect, useRef } from 'react';

const SYNC_EVENT = 'booktrack:sync-needed';
const CHANNEL_NAME = 'booktrack_sync_v1';

/**
 * Notifies both the current tab and any other open tabs on the same device
 * that inventory, sales, or shop data changed.
 */
export function notifySyncNeeded() {
  window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: SYNC_EVENT, ts: Date.now() });
      ch.close();
    } catch {
      // Ignore BroadcastChannel restriction in private modes
    }
  }
}

/**
 * Keeps page data fresh across multiple devices and tabs logged into the same account
 * by refreshing silently on tab focus, broadcast sync events, and a jittered interval.
 */
export function useLiveSync(refreshFn, { intervalMs = 15000, paused = false } = {}) {
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (paused) return undefined;

    const triggerSilent = async () => {
      if (document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (inFlightRef.current) return;

      inFlightRef.current = true;
      try {
        await refreshFn({ silent: true });
      } finally {
        inFlightRef.current = false;
      }
    };

    // Add 0-3s random jitter so 10+ connected devices don't poll at the exact same millisecond
    const jitterMs = Math.floor(Math.random() * 3000);
    const timer = window.setInterval(triggerSilent, intervalMs + jitterMs);

    window.addEventListener('focus', triggerSilent);
    window.addEventListener('online', triggerSilent);
    document.addEventListener('visibilitychange', triggerSilent);
    window.addEventListener(SYNC_EVENT, triggerSilent);

    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = () => triggerSilent();
      } catch {
        channel = null;
      }
    }

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', triggerSilent);
      window.removeEventListener('online', triggerSilent);
      document.removeEventListener('visibilitychange', triggerSilent);
      window.removeEventListener(SYNC_EVENT, triggerSilent);
      if (channel) channel.close();
    };
  }, [refreshFn, intervalMs, paused]);
}
