const { createHash } = require("node:crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const RevokedSession = require("../models/RevokedSession");

const hash = (value) => createHash("sha256").update(value).digest("hex");

function sessionVersionFilter(version = 0) {
  return { sessionVersion: version === 0 ? { $in: [0, null] } : version };
}

async function loadSession(token) {
  const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  const id = claims.id || claims.userId;
  if (!id || !claims.exp) return null;

  const key = hash(token);
  const [account, revoked] = await Promise.all([
    User.findOne({
      _id: id,
      isDeleted: { $ne: true },
      isActive: true,
      accountActivated: true,
      ...sessionVersionFilter(claims.version),
    })
      .select("role adminLevel designation customDesignation department techId permissions permissionProfile +isInitialAdmin")
      .lean(),
    RevokedSession.exists({ _id: key }),
  ]);
  if (!account?.role || revoked) return null;

  return {
    user: { ...account, id: String(account._id), userId: String(account._id) },
    key,
    version: claims.version || 0,
    expiresAt: new Date(claims.exp * 1000),
  };
}

async function revokeSession(session) {
  await RevokedSession.updateOne(
    { _id: session.key },
    { $setOnInsert: { expiresAt: session.expiresAt } },
    { upsert: true }
  );
}

module.exports = { hash, loadSession, revokeSession, sessionVersionFilter };
