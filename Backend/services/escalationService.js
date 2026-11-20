const Complaint = require("../models/complaint");
const User = require("../models/User");
const { createHash, randomUUID } = require("node:crypto");
const { sendEmail } = require("../utils/mailer");
const { escapeHtml } = require("../utils/emailTemplate");
const { hasAdminPermission } = require("../utils/adminAccess");
const { emitTicketEvent } = require("../utils/liveEvents");
const JobLease = require("../models/JobLease");
const {
  sendPushToUsers,
  sendPushToRole,
} = require("../utils/pushService");
/*
|--------------------------------------------------------------------------
| ESCALATION SERVICE
|--------------------------------------------------------------------------
|
| Level 1:
| Technician has not started the assigned ticket within 24 hours.
|
| Level 2:
| Technician ETA has passed and ticket is still unresolved.
|
|--------------------------------------------------------------------------
*/

const EMAIL_RETRY_INTERVAL_MS = 15 * 60 * 1000;
const getEscalationRecipients = async (ticket) => {
  const users = await User.find({
    $or: [{ role: "Admin" }, { role: "HOD", department: ticket.department }],
    isActive: true, accountActivated: true, isDeleted: { $ne: true }, email: { $exists: true, $ne: "" },
  }).select("name email role permissions +isInitialAdmin").lean();

  const unique = new Map();

  for (const user of users) {
    if (user.role === "Admin" && !hasAdminPermission(user, "tickets.view")) continue;
    const email = user.email?.trim().toLowerCase();

    if (email && !unique.has(email)) {
      unique.set(email, user);
    }
  }

  return Array.from(unique.values());
};
/*
|--------------------------------------------------------------------------
| SEND ESCALATION EMAILS
|--------------------------------------------------------------------------
*/

const sendEscalationEmails = async ({
  ticket,
  type,
  level,
  message,
  historyEntry,
  respectRetryDelay = false,
}) => {
  try {
const recipients = await getEscalationRecipients(ticket);
    if (!recipients.length) {
      console.log(
        "⚠️ No active Admin / Management Admin email recipients found"
      );

      return false;
    }

    const complaintId =
      ticket.complaintId || ticket._id?.toString();

const subject =
  level === 1
    ? `⚠️ KAIZEN | Assignment Delay | ${complaintId}`
    : `🚨 KAIZEN | ETA Exceeded | ${complaintId}`;

    const location = [
      ticket.location?.floor,
      ticket.location?.area,
      ticket.location?.roomName,
      ticket.location?.roomNumber,
    ]
      .filter(Boolean)
      .join(" • ") || "Engineering Block";

const technician =
  ticket.technicianNameSnapshot ||
  ticket.assignedTechnicianName ||
  ticket.assignedTechnician?.name ||
  "Assigned Technician";

    const eta = ticket.technicianExpectedResolutionAt
      ? new Date(
          ticket.technicianExpectedResolutionAt
        ).toLocaleString("en-IN", {
          dateStyle: "medium",
          timeStyle: "short",
        })
      : "Not available";

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
<title>KAIZEN | Ticket Escalation</title>
</head>
<body style="
  margin:0;
  padding:0;
  background:#f4f6f8;
  font-family:Arial,Helvetica,sans-serif;
">
  <div style="
    max-width:650px;
    margin:30px auto;
    background:#ffffff;
    border-radius:14px;
    padding:32px;
    box-shadow:0 4px 20px rgba(0,0,0,0.08);
  ">
    <h2 style="margin-top:0;color:#111827;">
KAIZEN  
  </h2>

    <div style="
      background:#fff4e5;
      border-left:5px solid #f59e0b;
      padding:16px;
      margin:20px 0;
      border-radius:8px;
    ">
      <strong>
        ${escapeHtml(level === 1
          ? "Assignment Delay Escalation"
          : "ETA Exceeded Escalation")}
      </strong>

      <p style="margin-bottom:0;color:#4b5563;">
        ${escapeHtml(message)}
      </p>
    </div>

    <table style="
      width:100%;
      border-collapse:collapse;
      margin-top:20px;
    ">
      <tr>
        <td style="padding:9px 0;color:#6b7280;">Ticket ID</td>
        <td style="padding:9px 0;font-weight:bold;">
          ${escapeHtml(complaintId)}
        </td>
      </tr>

      <tr>
        <td style="padding:9px 0;color:#6b7280;">
          Escalation Level
        </td>
        <td style="padding:9px 0;font-weight:bold;">
          Level ${escapeHtml(level)}
        </td>
      </tr>

      <tr>
        <td style="padding:9px 0;color:#6b7280;">
          Escalation Type
        </td>
        <td style="padding:9px 0;font-weight:bold;">
          ${escapeHtml(type)}
        </td>
      </tr>

      <tr>
        <td style="padding:9px 0;color:#6b7280;">
          Current Status
        </td>
        <td style="padding:9px 0;font-weight:bold;">
          ${escapeHtml(ticket.status || "Unknown")}
        </td>
      </tr>

      <tr>
        <td style="padding:9px 0;color:#6b7280;">
          Technician
        </td>
        <td style="padding:9px 0;font-weight:bold;">
          ${escapeHtml(technician)}
        </td>
      </tr>

      <tr>
        <td style="padding:9px 0;color:#6b7280;">Location</td>
        <td style="padding:9px 0;font-weight:bold;">
          ${escapeHtml(location)}
        </td>
      </tr>

      <tr>
        <td style="padding:9px 0;color:#6b7280;">
          Expected Resolution
        </td>
        <td style="padding:9px 0;font-weight:bold;">
          ${escapeHtml(eta)}
        </td>
      </tr>
    </table>

    <hr style="
      border:none;
      border-top:1px solid #e5e7eb;
      margin:25px 0;
    " />

    <p style="
      color:#6b7280;
      font-size:13px;
      line-height:1.6;
    ">
      Please review this ticket in the IIET Engineering Block
      Maintenance System and take the necessary action.
    </p>

    <p style="
      color:#9ca3af;
      font-size:12px;
      margin-bottom:0;
    ">
KAIZEN | Small Fixes, Better Campus.
    </p>
  </div>
</body>
</html>
`;

const text = `
KAIZEN | TICKET ESCALATION
Small Fixes, Better Campus.
IIET Maintenance System
Indira Gandhi Institute of Engineering and Technology

Ticket ID: ${complaintId}
Escalation Level: ${level}
Escalation Type: ${type}

Message:
${message}

Current Status:
${ticket.status || "Unknown"}

Technician:
${technician}

Location:
${location}

Expected Resolution:
${eta}

Please review the ticket in the KAIZEN IIET Maintenance System and take the necessary action.

KAIZEN | Small Fixes, Better Campus.
`;
    // Initialize recipient tracking for this escalation event.
    if (!historyEntry.emailRecipients) {
      historyEntry.emailRecipients = [];
    }

    const now = Date.now();

    for (const recipient of recipients) {
      const email = recipient.email.trim().toLowerCase();

      let tracking = historyEntry.emailRecipients.find(
        (item) => item.email?.trim().toLowerCase() === email
      );

      // Add newly discovered recipients to this escalation event.
      if (!tracking) {
        historyEntry.emailRecipients.push({
          email,
          sent: false,
          attempts: 0,
          lastAttemptAt: null,
          lastError: "",
        });

        tracking = historyEntry.emailRecipients.find(
          (item) => item.email?.trim().toLowerCase() === email
        );
      }

      // Never resend an email that was already successfully delivered.
      if (tracking.sent === true) {
        continue;
      }

      // During retries, enforce the delay separately for each recipient.
      if (respectRetryDelay && tracking.lastAttemptAt) {
        const lastAttempt = new Date(
          tracking.lastAttemptAt
        ).getTime();

        if (
          Number.isFinite(lastAttempt) &&
          now - lastAttempt < EMAIL_RETRY_INTERVAL_MS
        ) {
          continue;
        }
      }

      tracking.attempts = Number(tracking.attempts || 0) + 1;
      tracking.lastAttemptAt = new Date();
      tracking.lastError = "";

      try {
        const data = createHash("sha256").update(String(historyEntry._id) + ":" + email).digest();
        data[6] = (data[6] & 0x0f) | 0x40;
        data[8] = (data[8] & 0x3f) | 0x80;
        const idempotencyKey = data.subarray(0, 16).toString("hex").replace(/^(........)(....)(....)(....)(............)$/, "$1-$2-$3-$4-$5");
        await sendEmail({
          idempotencyKey,
          to: email,
          subject,
          text,
          html,
        });

        tracking.sent = true;
        tracking.lastError = "";

        console.log(`📩 Escalation email sent to ${email}`);
      } catch (emailError) {
        tracking.sent = false;
        tracking.lastError =
          emailError.message || "Unknown email delivery error";

        console.error(
          `❌ Escalation email failed for ${email}:`,
          tracking.lastError
        );
      }
    }

    // Mark the event complete only when all current recipients succeeded.
    const allRecipientsSent =
      recipients.length > 0 &&
      recipients.every((recipient) => {
        const email = recipient.email.trim().toLowerCase();

        const tracking = historyEntry.emailRecipients.find(
          (item) => item.email?.trim().toLowerCase() === email
        );

        return tracking?.sent === true;
      });

    historyEntry.emailSent = allRecipientsSent;
    historyEntry.notifiedAdmin = recipients.some(recipient => recipient.role === "Admin" && historyEntry.emailRecipients.some(delivery => delivery.email === recipient.email && delivery.sent));
    historyEntry.notifiedManagementAdmin = false;

    // Save recipient-level delivery status.
    await ticket.save();

    console.log(
      `📊 Escalation email status for ${complaintId}: ${
        allRecipientsSent ? "ALL SENT" : "PENDING OR FAILED"
      }`
    );

    return allRecipientsSent;
  } catch (error) {
    console.error("❌ ESCALATION EMAIL ERROR:", error);
    return false;
  }
};
/*
|--------------------------------------------------------------------------
| MAIN ESCALATION CHECK
|--------------------------------------------------------------------------
*/

const runEscalationCycle = async (io) => {
  try {
    const now = new Date();

    /*
    |--------------------------------------------------------------------------
    | LEVEL 1 — ASSIGNMENT DELAY
    |--------------------------------------------------------------------------
    */

    const assignmentDeadline = new Date(
      now.getTime() - 24 * 60 * 60 * 1000
    );

const assignmentDelayedTickets = await Complaint.find({
  assignedTechnician: {
    $exists: true,
    $ne: null,
  },
  status: {
    $in: ["Assigned", "Accepted"],
  },
  assignmentEscalated: {
    $ne: true,
  },
  isDeleted: {
    $ne: true,
  },
});
for (const ticket of assignmentDelayedTickets) {
  // Prefer the current assignment timestamp.
  let assignmentTime = ticket.assignedAt;

  // Fall back to technician history for older tickets.
  if (!assignmentTime && ticket.technicianHistory?.length) {
    const currentTechnicianId = String(
      ticket.assignedTechnician?._id ||
      ticket.assignedTechnician
    );

    const currentAssignment = [...ticket.technicianHistory]
      .reverse()
      .find(
        (entry) =>
          String(entry.technicianId) === currentTechnicianId &&
          !entry.unassignedAt
      );

    assignmentTime = currentAssignment?.assignedAt || null;
  }

  // Do not escalate without a reliable assignment timestamp.
  if (!assignmentTime) {
    console.warn(
      `Skipping assignment escalation for ticket ${
        ticket.complaintId || ticket._id
      }: assignment timestamp not found`
    );
    continue;
  }

// Validate the assignment timestamp before checking the deadline.
const assignmentTimestamp =
  new Date(assignmentTime).getTime();

if (!Number.isFinite(assignmentTimestamp)) {
  console.warn(
    `Skipping assignment escalation for ticket ${
      ticket.complaintId || ticket._id
    }: invalid assignment timestamp`
  );

  continue;
}

// Escalate only after 24 hours have passed.
if (
  assignmentTimestamp >
  assignmentDeadline.getTime()
) {
  continue;
}


  const message =
    "Technician has not started the assigned ticket within 24 hours.";

      ticket.assignmentEscalated = true;
      ticket.assignmentEscalatedAt = now;

      ticket.escalationLevel = Math.max(
        Number(ticket.escalationLevel || 0),
        1
      );

      // Create the escalation record before sending emails.
      ticket.escalationHistory.push({
        level: 1,
        type: "Assignment Delay",
        message,
        escalatedAt: now,
        notifiedAdmin: false,
        notifiedManagementAdmin: false,
        emailSent: false,
        emailRecipients: [],
      });

      const historyEntry =
        ticket.escalationHistory[
          ticket.escalationHistory.length - 1
        ];

      await ticket.save();
      await sendEscalationEmails({
        ticket,
        type: "Assignment Delay",
        level: 1,
        message,
        historyEntry,
      });

      await ticket.save();

      /*
      |--------------------------------------------------------------------------
      | REAL-TIME ADMIN NOTIFICATION
      |--------------------------------------------------------------------------
      */
await emitTicketEvent(io, "ticketEscalated", ticket);

// Background push notifications.
const pushPayload = {
  title: "⚠️ KAIZEN: Assignment Delay",
  body: message,
  data: {
    url: `/admin/complaints/${ticket._id}`,
    ticketId: String(ticket._id),
    level: 1,
    type: "Assignment Delay",
  },
};

const pushTasks = [
  sendPushToRole("Admin", pushPayload),
];

const currentHod = await User.findOne({ role: "HOD", department: ticket.department, isActive: true, accountActivated: true, isDeleted: { $ne: true } }).select("_id");
if (currentHod) {
  pushTasks.push(
    sendPushToUsers([currentHod._id], {
      ...pushPayload,
      data: {
        ...pushPayload.data,
        url: `/hod/tickets/${ticket._id}`,
      },
    })
  );
}

await Promise.allSettled(pushTasks);

console.log(
        `⚠️ Assignment escalation created for ticket ${ticket._id}`
      );
    }

    /*
    |--------------------------------------------------------------------------
    | LEVEL 2 — ETA EXCEEDED
    |--------------------------------------------------------------------------
    */

    const etaExceededTickets = await Complaint.find({
      technicianExpectedResolutionAt: {
        $lte: now,
      },

status: {
  $nin: [
    "Resolution Submitted",
    "Completed",
    "Closed",
    "Cancelled",
  ],
},

      etaEscalated: {
        $ne: true,
      },

      isDeleted: {
        $ne: true,
      },
    });

    for (const ticket of etaExceededTickets) {
      const message =
        "Technician's expected resolution time has passed and the ticket is still unresolved.";

      ticket.etaEscalated = true;
      ticket.etaEscalatedAt = now;

      ticket.escalationLevel = Math.max(
        Number(ticket.escalationLevel || 0),
        2
      );

      // Create the escalation record before sending emails.
      ticket.escalationHistory.push({
        level: 2,
        type: "ETA Exceeded",
        message,
        escalatedAt: now,
        notifiedAdmin: false,
        notifiedManagementAdmin: false,
        emailSent: false,
        emailRecipients: [],
      });

      const historyEntry =
        ticket.escalationHistory[
          ticket.escalationHistory.length - 1
        ];

      await ticket.save();
      await sendEscalationEmails({
        ticket,
        type: "ETA Exceeded",
        level: 2,
        message,
        historyEntry,
      });

      await ticket.save();

      /*
      |--------------------------------------------------------------------------
      | REAL-TIME ADMIN NOTIFICATION
      |--------------------------------------------------------------------------
      */


await emitTicketEvent(io, "ticketEscalated", ticket);

// Push notification.
const pushPayload = {
  title: "🚨 KAIZEN: ETA Exceeded",
  body: message,
  data: {
    url: `/admin/complaints/${ticket._id}`,
    ticketId: String(ticket._id),
    level: 2,
    type: "ETA Exceeded",
  },
};

const pushTasks = [
  sendPushToRole("Admin", pushPayload),
];

const currentHod = await User.findOne({ role: "HOD", department: ticket.department, isActive: true, accountActivated: true, isDeleted: { $ne: true } }).select("_id");
if (currentHod) {
  pushTasks.push(
    sendPushToUsers([currentHod._id], {
      ...pushPayload,
      data: {
        ...pushPayload.data,
        url: `/hod/tickets/${ticket._id}`,
      },
    })
  );
}

await Promise.allSettled(pushTasks);
    }


        /*
    |--------------------------------------------------------------------------
    | RETRY FAILED ESCALATION EMAILS
    |--------------------------------------------------------------------------
    */

    const ticketsWithPendingEmails = await Complaint.find({
      "escalationHistory.emailSent": false,
      isDeleted: { $ne: true },
    });

    for (const ticket of ticketsWithPendingEmails) {
      for (const historyEntry of ticket.escalationHistory) {
        // Skip escalation emails that were already sent successfully.
        if (historyEntry.emailSent === true) {
          continue;
        }

        // Only retry the two supported escalation types.
        if (
          !["Assignment Delay", "ETA Exceeded"].includes(
            historyEntry.type
          )
        ) {
          continue;
        }

        try {
          await sendEscalationEmails({
            ticket,
            type: historyEntry.type,
            level: historyEntry.level,
            message:
              historyEntry.message ||
              "Please review this escalated maintenance ticket.",
            historyEntry,
            respectRetryDelay: true,
          });
        } catch (retryError) {
          console.error(
            `❌ Failed to retry escalation email for ticket ${
              ticket.complaintId || ticket._id
            }:`,
            retryError.message || retryError
          );
        }
      }
    }

    return {
      assignmentEscalations: assignmentDelayedTickets.length,
      etaEscalations: etaExceededTickets.length,
    };
  } catch (error) {
    console.error("❌ ESCALATION CHECK ERROR:", error);

    return {
      assignmentEscalations: 0,
      etaEscalations: 0,
    };
  }
};

async function runEscalationCheck(io) {
  const owner = randomUUID();
  const key = "ticket-escalation";
  const expires = () => new Date(Date.now() + 120_000);
  try {
    await JobLease.findOneAndUpdate({ _id: key, expiresAt: { $lte: new Date() } },
      { $set: { owner, expiresAt: expires() } }, { upsert: true });
  } catch (error) {
    if (error.code === 11000) return;
    throw error;
  }
  const heartbeat = setInterval(() => {
    void JobLease.updateOne({ _id: key, owner }, { $set: { expiresAt: expires() } })
      .catch(error => console.error("Escalation lease renewal failed:", error.message));
  }, 30_000).unref();
  try {
    return await runEscalationCycle(io);
  } finally {
    clearInterval(heartbeat);
    await JobLease.deleteOne({ _id: key, owner });
  }
}

module.exports = { runEscalationCheck };
