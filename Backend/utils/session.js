const { createHash, randomUUID } = require("node:crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const RevokedSession = require("../models/RevokedSession");

const hash = (value) => createHash("sha256").update(value).digest("hex");
const sessionAudience = "kaizen-session-v2";
const oneHour = 60 * 60 * 1000;
const trustedSessionLifetime = 30 * 24 * oneHour;

function sessionCookieName() {
  return process.env.NODE_ENV === "production" ? "__Host-kaizen-session" : "kaizen-session";
}

function cookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" };
}

function sessionLifetime(role, trustedDevice = false) {
  if (trustedDevice) return trustedSessionLifetime;
  return role === "Admin" || role === "ManagementAdmin" ? 4 * oneHour : 7 * 24 * oneHour;
}

function issueSession(res, user, trustedDevice = false) {
  const maxAge = sessionLifetime(user.role, trustedDevice);
  const token = jwt.sign({
    id: String(user._id), version: user.sessionVersion || 0, trustedDevice,
  }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    audience: sessionAudience,
    expiresIn: maxAge / 1000,
    jwtid: randomUUID(),
  });
  res.cookie(sessionCookieName(), token, { ...cookieOptions(), maxAge });
}

function clearSessionCookie(res) {
  res.clearCookie(sessionCookieName(), cookieOptions());
}

function readSessionCookie(req) {
  const token = req.cookies?.[sessionCookieName()];
  return typeof token === "string" ? token : null;
}

function sessionVersionFilter(version = 0) {
  return { sessionVersion: version === 0 ? { $in: [0, null] } : version };
}

async function loadSession(token) {
  const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"], audience: sessionAudience });
  const id = claims.id;
  if (!id || !claims.exp || !claims.iat) return null;

  const key = hash(token);
  const [account, revoked] = await Promise.all([
    User.findOne({
      _id: id,
      isDeleted: { $ne: true },
      isActive: true,
      accountActivated: true,
      ...sessionVersionFilter(claims.version),
    })
      .select("name email role adminLevel designation customDesignation department facultyId academicYear photo techId phone skills availabilityStatus activeJobCount isActive isEmailVerified accountActivated permissions permissionProfile +isInitialAdmin")
      .lean(),
    RevokedSession.exists({ _id: key }),
  ]);
  if (!account?.role || revoked || (claims.exp - claims.iat) * 1000 > sessionLifetime(account.role, claims.trustedDevice === true)) return null;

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

module.exports = { hash, loadSession, revokeSession, sessionVersionFilter, issueSession, clearSessionCookie, readSessionCookie, sessionAudience };
