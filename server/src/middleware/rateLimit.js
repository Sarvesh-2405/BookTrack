/**
 * Lightweight sliding-window in-memory rate limiter for auth endpoints.
 */
function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 30 } = {}) {
  const hits = new Map();

  return (req, res, next) => {
    // Skip rate limiting during local automated test runs
    if (process.env.NODE_ENV === 'test') return next();

    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();

    // Prevent unbounded growth on long-running servers
    if (hits.size > 500) {
      for (const [entryKey, entryVal] of hits.entries()) {
        if (now > entryVal.resetAt) hits.delete(entryKey);
      }
    }

    const record = hits.get(key);

    if (!record || now > record.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    record.count += 1;
    if (record.count > max) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please wait a few minutes and try again.',
      });
    }

    return next();
  };
}

module.exports = createRateLimiter;
