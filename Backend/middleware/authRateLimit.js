const { createHash } = require("node:crypto");

const windowMs = 15 * 60 * 1000;
const buckets = new Map();
const maxBuckets = 50_000;

setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.expiresAt <= now) buckets.delete(key);
  }
}, 60_000).unref();

module.exports = function authRateLimit(scope, perSource, perAccount) {
  return (req, res, next) => {
    const now = Date.now();
    const source = req.ip || req.socket.remoteAddress;
    const identifier = typeof req.body?.identifier === "string"
      ? req.body.identifier.trim().toLowerCase().slice(0, 254)
      : "";
    const accountKey = createHash("sha256").update(identifier).digest("hex");
    const keys = [[scope + ":ip:" + source, perSource]];
    if (identifier) keys.push([scope + ":account:" + accountKey, perAccount]);

    for (const [key, limit] of keys) {
      const previous = buckets.get(key);
      if (previous?.expiresAt > now && previous.count >= limit) {
        res.set("Retry-After", String(Math.ceil((previous.expiresAt - now) / 1000)));
        return res.status(429).json({ message: "Too many attempts. Please try again later." });
      }
    }

    for (const [key] of keys) {
      const previous = buckets.get(key);
      if (previous?.expiresAt > now) {
        previous.count++;
      } else if (buckets.size < maxBuckets || previous) {
        buckets.set(key, { count: 1, expiresAt: now + windowMs });
      } else {
        return res.status(429).json({ message: "Too many attempts. Please try again later." });
      }
    }
    next();
  };
};
