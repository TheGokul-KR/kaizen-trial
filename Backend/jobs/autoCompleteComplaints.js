// jobs/autoCompleteComplaints.js
const Complaint   = require("../models/complaint");
const Notification = require("../models/Notification");
const {
  sendPushToRole,
  buildPendingAlertPayload
} = require("../utils/pushService");

const HOURS = (h) => h * 60 * 60 * 1000;

// Track which complaints already had push sent this session
// (prevents spamming admin every hour for same complaint)
const pushSentSet = new Set();

const autoCompleteComplaints = async () => {
  try {
    const now = new Date();

    // ══════════════════════════════════════════
    // 1. AUTO CONFIRM RESOLVED COMPLAINTS
    //    After 48h student hasn't confirmed →
    //    auto mark as Completed
    // ══════════════════════════════════════════
    const expiredResolved = await Complaint.find({
      status: "Resolved",
      studentConfirmation: "Pending",
      resolvedAt: { $ne: null },
      isDeleted: false
    });

    let autoCount = 0;
    for (const c of expiredResolved) {
      const diff = now - new Date(c.resolvedAt);
      if (diff >= HOURS(48)) {
        c.status = "Completed";
        c.studentConfirmation = "Confirmed";
        c.completedAt = new Date();
        c.statusHistory.push({
          status: "Completed",
          changedByRole: "System",
          changedById: null,
          remark: "Auto-completed — student did not respond within 48h"
        });
        await c.save();
        autoCount++;
      }
    }

    if (autoCount > 0) {
      console.log(`[AutoJob] Auto confirmed ${autoCount} complaints`);
    }

    // ══════════════════════════════════════════
    // 2. RESOLVED → STUDENT REMINDER (12-24h)
    //    Student hasn't confirmed 12h after resolve
    // ══════════════════════════════════════════
    const resolvedWaiting = await Complaint.find({
      status: "Resolved",
      studentConfirmation: "Pending",
      resolvedAt: { $ne: null },
      isDeleted: false
    });

    for (const c of resolvedWaiting) {
      const diff = now - new Date(c.resolvedAt);

      if (diff >= HOURS(12) && diff < HOURS(24)) {
        // In-app notification to student
        await Notification.create({
          userId:     c.userId,
          role:       "Student",
          complaintId: c._id,
          title:      "Action Required",
          message:    "Your complaint is resolved. Please confirm or it will auto-complete in 24 hours.",
          type:       "StatusUpdate",
          priority:   "High"
        });
      }
    }

    // ══════════════════════════════════════════
    // 3. PENDING OVERDUE → ADMIN PUSH (12h+)
    //    This is Trigger 3 for push notifications
    // ══════════════════════════════════════════
    const pendingComplaints = await Complaint.find({
      status: "Pending",
      isDeleted: false,
      isRagging: false
    });

    const pendingPushBatch = [];

    for (const c of pendingComplaints) {
      const diff    = now - new Date(c.createdAt);
      const hoursOld = diff / HOURS(1);

      // In-app notification for technician at 24h
      if (diff >= HOURS(24) && c.assignedTechnician) {
        await Notification.create({
          userId:     c.assignedTechnician,
          role:       "Technician",
          complaintId: c._id,
          title:      "Complaint Overdue",
          message:    `Room ${c.roomNumber} — ${c.category} complaint has been pending for more than 24 hours.`,
          type:       "StatusUpdate",
          priority:   "High"
        });
      }

      // Push notification to admins at 12h+ (only once per complaint per server restart)
      if (hoursOld >= 12 && !pushSentSet.has(c._id.toString())) {
        pendingPushBatch.push({
          complaintId:    c._id,
          roomNumber:     c.roomNumber,
          category:       c.category,
          hoursOld,
          technicianName: c.technicianNameSnapshot || null
        });
        pushSentSet.add(c._id.toString());
      }
    }

    // Send push to all admins for each overdue complaint
    if (pendingPushBatch.length > 0) {
      console.log(`[AutoJob] Sending ${pendingPushBatch.length} overdue push alerts to admins`);

      for (const item of pendingPushBatch) {
        sendPushToRole(
          "Admin",
          buildPendingAlertPayload(item)
        ).catch(err =>
          console.error("[Push] pendingAlertPush error:", err.message)
        );

        // Also create in-app notification for admin
        await Notification.create({
          userId:     null,
          role:       "Admin",
          complaintId: item.complaintId,
          title:      "⚠️ Complaint Unattended",
          message:    `Room ${item.roomNumber} — ${item.category} has been pending for ${Math.floor(item.hoursOld)} hours.`,
          type:       "StatusUpdate",
          priority:   "High"
        });
      }
    }

    // ══════════════════════════════════════════
    // 4. IN PROGRESS OVERDUE → ADMIN (48h+)
    // ══════════════════════════════════════════
    const inProgress = await Complaint.find({
      status: "In Progress",
      isDeleted: false
    });

    for (const c of inProgress) {
      const lastUpdate = c.updatedAt || c.createdAt;
      const diff = now - new Date(lastUpdate);

      if (diff >= HOURS(48)) {
        await Notification.create({
          userId:     null,
          role:       "Admin",
          complaintId: c._id,
          title:      "Complaint Stalled",
          message:    `Room ${c.roomNumber} — ${c.category} has been In Progress for more than 48 hours.`,
          type:       "StatusUpdate",
          priority:   "High"
        });
      }
    }

    console.log("[AutoJob] Reminder & auto-complete job executed successfully");

  } catch (err) {
    console.error("[AutoJob] Error:", err.message);
  }
};

module.exports = autoCompleteComplaints;