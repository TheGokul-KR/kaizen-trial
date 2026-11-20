const express = require("express");

const router = express.Router();
router.use((_req, res, next) => { res.set("Cache-Control", "private, no-store"); next(); });

const auth = require("../middleware/auth");

const controller = require("../controllers/managementMessageController");

// ============================================================
// MANAGEMENT ADMIN → ADMIN COMMUNICATION
// ============================================================

// Get active Normal Admins
router.get(
  "/admins",
  auth(["ManagementAdmin"]),
  controller.getAdmins
);

// Send message to Normal Admin
router.post(
  "/",
  auth(["ManagementAdmin"]),
  controller.sendMessage
);

// Management Admin sent messages
router.get(
  "/sent",
  auth(["ManagementAdmin"]),
  controller.getSentMessages
);

// ============================================================
// ADMIN INBOX
// ============================================================

// Get Admin inbox
router.get(
  "/inbox",
  auth(["Admin"]),
  controller.getInbox
);

// Unread message count
router.get(
  "/unread-count",
  auth(["Admin"]),
  controller.getUnreadCount
);

// ============================================================
// COMMON MESSAGE ACTIONS
// ============================================================

// Get a single message
router.get(
  "/:id",
  auth(["Admin", "ManagementAdmin"]),
  controller.getMessage
);

// Mark message as read
router.patch(
  "/:id/read",
  auth(["Admin"]),
  controller.markAsRead
);

// Acknowledge Management Admin message
router.patch(
  "/:id/acknowledge",
  auth(["Admin"]),
  controller.acknowledgeMessage
);

// Admin reply
router.post(
  "/:id/reply",
  auth(["Admin"]),
  controller.replyToMessage
);

// Get conversation/thread
router.get(
  "/:id/conversation",
  auth(["Admin", "ManagementAdmin"]),
  controller.getConversation
);

module.exports = router;