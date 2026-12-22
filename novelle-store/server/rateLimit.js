// Rate limiter بسيط في الذاكرة، من غير أي مكتبات خارجية.
// ملحوظة: العدّاد بيتصفّر لو السيرفر اتعملّه restart، ولو الباك اشتغل
// على أكتر من instance كل واحد هيعد لوحده — كفاية لحجم المتجر الحالي.

function createRateLimiter({ windowMs, max, message }) {
  const hits = new Map(); // key -> { count, resetAt }

  // تنظيف دوري عشان الخريطة ما تكبرش بلا حدود
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, windowMs);
  if (cleanup.unref) cleanup.unref();

  return function rateLimiter(req, res, next) {
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();

    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;

    if (entry.count > max) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((entry.resetAt - now) / 1000)
      );
      res.set("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        message:
          message ||
          "طلبات كتير في وقت قصير، استنى شوية وجرّب تاني.",
        retryAfterSeconds,
      });
    }

    return next();
  };
}

module.exports = { createRateLimiter };
