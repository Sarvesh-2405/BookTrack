/**
 * Short-lived in-memory idempotency cache for checkout requests.
 * Prevents duplicate sales if flaky stall Wi-Fi or rapid taps retry the exact same request.
 */
const DEFAULT_TTL_MS = 2 * 60 * 1000;
const store = new Map();

function pruneExpired(now = Date.now()) {
  if (store.size < 200) return;
  for (const [key, entry] of store.entries()) {
    if (entry.status === 'DONE' && entry.expiresAt <= now) {
      store.delete(key);
    }
  }
}

async function runIdempotent(scopeKey, rawKey, workFn, ttlMs = DEFAULT_TTL_MS) {
  const key = typeof rawKey === 'string' ? rawKey.trim() : '';
  if (!key || key.length > 128) {
    return workFn();
  }

  const now = Date.now();
  pruneExpired(now);

  const fullKey = `${scopeKey}:${key}`;
  const existing = store.get(fullKey);
  if (existing) {
    if (existing.status === 'PENDING') {
      return existing.promise;
    }
    if (existing.expiresAt > now) {
      return existing.result;
    }
    store.delete(fullKey);
  }

  const promise = (async () => {
    try {
      const result = await workFn();
      store.set(fullKey, {
        status: 'DONE',
        result,
        expiresAt: Date.now() + ttlMs,
      });
      return result;
    } catch (err) {
      store.delete(fullKey);
      throw err;
    }
  })();

  store.set(fullKey, { status: 'PENDING', promise });
  return promise;
}

module.exports = { runIdempotent };
