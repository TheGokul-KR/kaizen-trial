// controllers/pushController.js
const PushSubscription = require("../models/PushSubscription");
const { normalizePushEndpoint } = require("../utils/pushEndpoint");
const { sessionAudience } = require("../utils/session");
const { androidPushAvailable } = require("../utils/androidPush");
const validKey = (value, bytes) => typeof value === "string" && /^[A-Za-z0-9_-]+={0,2}$/.test(value) && Buffer.from(value, "base64url").length === bytes;
const validBinding = value => typeof value === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
const validAndroidToken = value => typeof value === "string" && /^[a-zA-Z0-9_:-]{24,4096}$/.test(value);

exports.getAndroidPushStatus = (_req, res) => res.json({ available: androidPushAvailable() });

exports.subscribeAndroid = async (req, res) => {
  if (!androidPushAvailable()) return res.status(503).json({ message: "Android alerts are not available yet." });
  const { binding, token } = req.body || {};
  if (!validBinding(binding) || !validAndroidToken(token)) return res.status(400).json({ message: "Invalid Android alert registration." });

  const endpoint = "android:" + binding;
  try {
    await PushSubscription.updateOne({ endpoint, userId: req.user.id }, { $set: {
      endpoint,
      userId: req.user.id,
      role: req.user.role,
      androidToken: token,
      sessionKey: req.session.key,
      sessionAudience,
      sessionVersion: req.session.version,
      sessionExpiresAt: req.session.expiresAt,
      lastUsed: new Date(),
    } }, { upsert: true });
    return res.sendStatus(204);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "Turn off Android alerts on this device, then turn them on again." });
    console.error("Android push registration failed:", error.name);
    return res.status(500).json({ message: "Could not save Android alerts." });
  }
};

exports.unsubscribeAndroid = async (req, res) => {
  const { binding } = req.body || {};
  if (!validBinding(binding)) return res.status(400).json({ message: "Invalid Android alert registration." });
  await PushSubscription.deleteOne({ endpoint: "android:" + binding, userId: req.user.id });
  return res.sendStatus(204);
};

// ── SUBSCRIBE ────────────────────────────────────────────
// POST /api/push/subscribe
// Called by frontend after user grants notification permission
exports.subscribe = async (req, res) => {
  try {
    const endpoint = normalizePushEndpoint(req.body?.endpoint);
    const { keys } = req.body || {};

    if (!endpoint || !validKey(keys?.p256dh, 65) || !validKey(keys?.auth, 16)) {
      return res.status(400).json({
        message: "Invalid subscription object — missing endpoint or keys"
      });
    }

    const userId = req.user.id;
    const role   = req.user.role;
    const userAgent = req.headers["user-agent"] || "";

    // Upsert — if endpoint already exists update it, otherwise create
    await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        userId,
        role,
        endpoint,
        keys: { p256dh: keys.p256dh, auth: keys.auth },
        sessionKey: req.session.key,
        sessionAudience,
        sessionVersion: req.session.version,
        sessionExpiresAt: req.session.expiresAt,
        userAgent,
        lastUsed: new Date()
      },
      { upsert: true, new: true }
    );

    console.log(`[PushService] Subscribed: userId=${userId} role=${role}`);

    return res.status(201).json({
      message: "Push subscription saved"
    });
  } catch (err) {
    console.error("[pushController] subscribe error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
};

// ── UNSUBSCRIBE ──────────────────────────────────────────
// DELETE /api/push/unsubscribe
// Called on logout to clean up this device's subscription
exports.unsubscribe = async (req, res) => {
  try {
    const endpoint = normalizePushEndpoint(req.body?.endpoint);

    if (!endpoint) {
      return res.status(400).json({
        message: "Push subscription endpoint is required",
      });
    }

    const result = await PushSubscription.deleteOne({
      endpoint,
      userId: req.user.id,
    });

    return res.status(200).json({
      success: true,
      message: result.deletedCount
        ? "Push subscription removed"
        : "Subscription not found",
    });
  } catch (error) {
    console.error("Push unsubscribe error:", error);
    return res.status(500).json({
      message: "Failed to unsubscribe from push notifications",
    });
  }
};
// ── GET VAPID PUBLIC KEY ─────────────────────────────────
// GET /api/push/vapid-public-key
// Frontend needs this to create a subscription
exports.getVapidPublicKey = (req, res) => {
  const key = process.env.VAPID_PUBLIC_KEY;
  if (!key) {
    return res.status(500).json({ message: "VAPID not configured" });
  }
  return res.json({ publicKey: key });
};

exports.testPush = async (req, res) => {
  try {
    if (process.env.NODE_ENV === "production") {
      return res.status(403).json({
        message: "Test push is disabled in production",
      });
    }

    const { sendPushToUsers } = require("../utils/pushService");

    const result = await sendPushToUsers([req.user.id], {
      title: "KAIZEN Test Notification",
      body: "Your browser push notifications are working!",
      data: { url: "/" },
      tag: "kaizen-test-push",
    });

    if (result.error) {
      return res.status(500).json({
        message: "Push delivery could not be processed.",
        result,
      });
    }

    if (result.attempted === 0) {
      return res.status(404).json({
        message: "No saved push subscription was found for this user.",
        result,
      });
    }

    if (result.succeeded === 0) {
      return res.status(502).json({
        message: "Push delivery failed. Check the subscription and backend logs.",
        result,
      });
    }

    return res.json({
      message: "Test push sent to the push service.",
      result,
    });
  } catch (error) {
    console.error("[pushController] testPush error:", error);

    return res.status(500).json({
      message: "Failed to attempt test push",
    });
  }
};
