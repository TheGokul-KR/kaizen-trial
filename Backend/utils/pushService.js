// utils/pushService.js
const webpush = require("web-push");
const PushSubscription = require("../models/PushSubscription");
const User = require("../models/User");
const RevokedSession = require("../models/RevokedSession");
const { hasAdminPermission } = require("./adminAccess");
const { normalizePushEndpoint } = require("./pushEndpoint");
const { sessionAudience } = require("./session");
const { androidPushAvailable, sendAndroidPush } = require("./androidPush");

const reportDelivery = sub => PushSubscription.updateOne(
  { _id: sub._id, sessionKey: sub.sessionKey }, { lastUsed: new Date() }
);

async function sendToAndroid(sub, payload) {
  try {
    const result = await sendAndroidPush(sub, payload);
    if (result === "unregistered") {
      await PushSubscription.deleteOne({ _id: sub._id, sessionKey: sub.sessionKey, androidToken: sub.androidToken });
      return false;
    }
    if (result !== "sent") return false;
    await reportDelivery(sub);
    return true;
  } catch (error) {
    console.error("Android push delivery failed:", error.status || error.name);
    return false;
  }
}

async function sendToSubscription(sub, payload) {
  const endpoint = normalizePushEndpoint(sub.endpoint);
  if (!endpoint || !sub.sessionKey || sub.sessionExpiresAt <= new Date()) return false;
  try {
    await webpush.sendNotification({ endpoint, keys: sub.keys }, JSON.stringify(payload), {
      TTL: 3600,
      timeout: 5000,
      vapidDetails: {
        subject: process.env.VAPID_SUBJECT,
        publicKey: process.env.VAPID_PUBLIC_KEY,
        privateKey: process.env.VAPID_PRIVATE_KEY,
      },
    });
    await reportDelivery(sub);
    return true;
  } catch (error) {
    if ([404, 410].includes(error.statusCode)) {
      await PushSubscription.deleteOne({ _id: sub._id, sessionKey: sub.sessionKey });
    } else {
      console.error("Push delivery failed:", error.statusCode || error.name);
    }
    return false;
  }
}

async function sendPushToUsers(userIds, payload) {
  const ids = (Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean);
  try {
    const users = await User.find({
      _id: { $in: ids }, isActive: true, accountActivated: true, isDeleted: { $ne: true },
    }).select("role permissions +isInitialAdmin +sessionVersion").lean();
    const eligible = new Map(users.filter(user => user.role !== "Admin" || hasAdminPermission(user, "tickets.view"))
      .map(user => [String(user._id), user]));
    const androidAvailable = androidPushAvailable();
    const subscriptions = await PushSubscription.find({
      userId: { $in: [...eligible.keys()] }, sessionAudience, sessionExpiresAt: { $gt: new Date() },
      ...(androidAvailable ? {} : { androidToken: { $exists: false } }),
    }).lean();
    const revoked = new Set((await RevokedSession.find({ _id: { $in: subscriptions.map(sub => sub.sessionKey) } }).lean()).map(session => session._id));
    const current = subscriptions.filter(sub => {
      const user = eligible.get(String(sub.userId));
      return sub.sessionKey && !revoked.has(sub.sessionKey) && sub.role === user.role && sub.sessionVersion === (user.sessionVersion || 0);
    });
    const results = await Promise.all(current.map(sub => sub.androidToken ? sendToAndroid(sub, payload) : sendToSubscription(sub, payload)));
    const succeeded = results.filter(Boolean).length;
    return { attempted: current.length, succeeded, failed: current.length - succeeded };
  } catch (error) {
    console.error("Push delivery could not be processed:", error.message);
    return { attempted: 0, succeeded: 0, failed: 0, error: "Push delivery failed" };
  }
}

async function sendPushToRole(role, payload) {
  const users = await User.find({ role, isActive: true, accountActivated: true, isDeleted: { $ne: true } }).select("_id").lean();
  return sendPushToUsers(users.map(user => user._id), payload);
}


// ── PAYLOAD BUILDERS ─────────────────────────────────────
// These build the notification object the browser displays

// Trigger 1: New complaint assigned → technician
function buildComplaintAssignedPayload({ complaintId, roomNumber, category, priority }) {
  const priorityEmoji =
    priority === "High"   ? "🔴" :
    priority === "Medium" ? "🟡" : "🟢";

  return {
    title: "🔧 New Job Assigned",
    body:  `Room ${roomNumber} · ${category} · ${priorityEmoji} ${priority} Priority`,
    icon:  "/icon-192.png",
    badge: "/icon-72.png",
    tag:   `complaint-${complaintId}`,   // replaces previous notification for same complaint
    data: {
      url: `/technician/complaint/${complaintId}`
    },
    actions: [
      { action: "view", title: "View Job" }
    ],
    vibrate: [200, 100, 200],
    requireInteraction: priority === "High"  // stays on screen until dismissed for High priority
  };
}
// Trigger: Technician accepts an assigned complaint → HOD and admins
function buildComplaintAcceptedPayload({
  complaintId,
  roomNumber,
  category,
  technicianName,
}) {
  return {
    title: "✅ Job Accepted",
    body: `Room ${roomNumber} · ${category} · Accepted by ${technicianName}`,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: `accepted-${complaintId}`,
    data: {
      url: `/admin/complaints/${complaintId}`,
    },
  };
}
// Trigger 2: Technician marks Resolved → student
function buildComplaintResolvedPayload({ complaintId, roomNumber, category, technicianName }) {
  return {
    title: "✅ Complaint Resolved",
    body:  `Room ${roomNumber} · ${category} · Fixed by ${technicianName}. Please confirm or reject.`,
    icon:  "/icon-192.png",
    badge: "/icon-72.png",
    tag:   `resolved-${complaintId}`,
    data: {
      url: `/student/history`
    },
    actions: [
      { action: "view", title: "Confirm Now" }
    ],
    vibrate: [200, 100, 200],
    requireInteraction: true  // important — student must act on this
  };
}

// Trigger 3: Complaint pending 12h+ → admin
function buildPendingAlertPayload({ complaintId, roomNumber, category, hoursOld, technicianName }) {
  return {
    title: "⚠️ Complaint Unattended",
    body:  `Room ${roomNumber} · ${category} · ${Math.floor(hoursOld)}h without resolution · ${technicianName || "Unassigned"}`,
    icon:  "/icon-192.png",
    badge: "/icon-72.png",
    tag:   `pending-alert-${complaintId}`,
    data: {
      url: `/admin/complaints/${complaintId}`
    },
    actions: [
      { action: "view", title: "Review Now" }
    ],
    vibrate: [300, 100, 300, 100, 300],
    requireInteraction: true
  };
}
function buildResolutionSubmittedPayload({
  complaintId,
  roomNumber,
  category,
}) {
  return {
    title: "Resolution Awaiting Review",
    body: `Room ${roomNumber} · ${category} · Please review the technician's resolution.`,
    tag: `resolution-submitted-${complaintId}`,
    data: {
      url: `/hod/tickets/${complaintId}`,
    },
  };
}

function buildResolutionApprovedPayload({
  complaintId,
  roomNumber,
  category,
}) {
  return {
    title: "Job Completed",
    body: `Room ${roomNumber} · ${category} · Your resolution was approved by the HOD.`,
    tag: `resolution-approved-${complaintId}`,
    data: {
      url: `/technician/complaint/${complaintId}`,
    },
  };
}

module.exports = {
  sendPushToUsers,
  sendPushToRole,
  buildComplaintAssignedPayload,
  buildComplaintAcceptedPayload,
  buildComplaintResolvedPayload,
  buildPendingAlertPayload,
  buildResolutionSubmittedPayload,
  buildResolutionApprovedPayload,
};
