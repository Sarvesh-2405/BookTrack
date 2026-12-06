/**
 * Deduplicates simultaneous identical in-flight read queries (singleflight).
 * Unlike a TTL cache, entries are deleted immediately once resolved so reads
 * after any write always reflect the latest committed PostgreSQL state.
 */
const inFlight = new Map();

function coalesceInFlight(key, workFn) {
  const existing = inFlight.get(key);
  if (existing) {
    return existing;
  }

  const promise = Promise.resolve()
    .then(workFn)
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
}

module.exports = { coalesceInFlight };
