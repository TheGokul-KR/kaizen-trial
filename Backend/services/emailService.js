// services/emailService.js
// Uses Brevo HTTP API instead of SMTP — works on Render free tier

const https = require("https");

// ── CORE HTTP SEND ────────────────────────────────────────
function brevoSend(payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);

    const options = {
      hostname: "api.brevo.com",
      path: "/v3/smtp/email",
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body)
      }
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ statusCode: res.statusCode, body: data });
        } else {
          reject(new Error(`Brevo API error ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on("error", reject);
    req.setTimeout(15000, () => {
      req.destroy(new Error("Brevo API request timeout"));
    });

    req.write(body);
    req.end();
  });
}

// ── SEND TO MANY with logging ─────────────────────────────
async function sendToMany(mailList, context) {
  const results = await Promise.allSettled(
    mailList.map(m => brevoSend(m))
  );

  results.forEach((result, i) => {
    const to = mailList[i]?.to?.[0]?.email;
    if (result.status === "fulfilled") {
      console.log(`[EmailService][${context}] SUCCESS — to: ${to}`);
    } else {
      console.error(`[EmailService][${context}] FAILED — to: ${to} | reason: ${result.reason?.message}`);
    }
  });
}

// ── SHARED FOOTER ─────────────────────────────────────────
const FOOTER = `
  <br/><hr style="border:none;border-top:1px solid #e0e0e0;margin:24px 0"/>
  <p style="font-size:12px;color:#888;margin:0">
    <strong>Hostel Grievance &amp; Compliance Management System</strong><br/>
    This is an automated message — please do not reply.
  </p>
`;

const wrap = (body) => `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;
              padding:24px;border:1px solid #e0e0e0;border-radius:8px;color:#333">
    ${body}${FOOTER}
  </div>
`;

// ── BUILD BREVO PAYLOAD ───────────────────────────────────
function makePayload(to, subject, html) {
  return {
    sender: {
      name: "Hostel Grievance System",
      email: process.env.BREVO_SENDER_EMAIL
    },
    to: [{ email: to }],
    subject,
    htmlContent: html
  };
}

// ============================================================
// 1. COMPLAINT ASSIGNED  →  technician + admins
// ============================================================
exports.sendComplaintAssignedEmail = async ({ complaint, technicianEmail, adminEmails }) => {
  try {
    const subject = `New Complaint Assigned — #${complaint._id}`;

    const html = wrap(`
      <h2 style="color:#1a73e8;margin-top:0">New Complaint Assigned</h2>
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:8px 0;font-weight:bold;width:40%">Complaint ID</td>
            <td style="padding:8px 0">${complaint._id}</td></tr>
        <tr style="background:#f9f9f9">
            <td style="padding:8px 0;font-weight:bold">Category</td>
            <td style="padding:8px 0;text-transform:capitalize">${complaint.category}</td></tr>
        <tr><td style="padding:8px 0;font-weight:bold">Room Number</td>
            <td style="padding:8px 0">${complaint.roomNumber}</td></tr>
        <tr style="background:#f9f9f9">
            <td style="padding:8px 0;font-weight:bold">Student Reg No</td>
            <td style="padding:8px 0">${complaint.studentRegNo}</td></tr>
        <tr><td style="padding:8px 0;font-weight:bold">Priority</td>
            <td style="padding:8px 0">${complaint.priority}</td></tr>
      </table>
      <p style="margin-top:16px">Please log in to the system to view and act on this complaint.</p>
    `);

    const mailList = [];

    if (technicianEmail) {
      mailList.push(makePayload(technicianEmail, subject, html));
    } else {
      console.warn("[EmailService][sendComplaintAssignedEmail] No technician email — skipping tech");
    }

    if (Array.isArray(adminEmails) && adminEmails.length > 0) {
      adminEmails.forEach(email => mailList.push(makePayload(email, subject, html)));
    } else {
      console.warn("[EmailService][sendComplaintAssignedEmail] No admin emails — skipping admins");
    }

    if (mailList.length === 0) {
      console.error("[EmailService][sendComplaintAssignedEmail] ABORTED — no recipients for complaint:", complaint._id);
      return;
    }

    await sendToMany(mailList, "sendComplaintAssignedEmail");

  } catch (err) {
    console.error("[EmailService] sendComplaintAssignedEmail error:", err.message);
  }
};

// ============================================================
// 2. COMPLAINT RESOLVED  →  student
// ============================================================
exports.sendComplaintResolvedEmail = async ({ complaint, studentEmail, loginUrl }) => {
  try {
    if (!studentEmail) {
      console.warn("[EmailService][sendComplaintResolvedEmail] No student email — skipped");
      return;
    }

    const subject = `Complaint Resolved — Confirmation Required (#${complaint._id})`;

    const html = wrap(`
      <h2 style="color:#34a853;margin-top:0">Your Complaint Has Been Resolved</h2>
      <p>The technician has marked your complaint as resolved.
         Please log in and confirm or reject the resolution.</p>
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:8px 0;font-weight:bold;width:40%">Complaint ID</td>
            <td style="padding:8px 0">${complaint._id}</td></tr>
        <tr style="background:#f9f9f9">
            <td style="padding:8px 0;font-weight:bold">Category</td>
            <td style="padding:8px 0;text-transform:capitalize">${complaint.category}</td></tr>
        <tr><td style="padding:8px 0;font-weight:bold">Room Number</td>
            <td style="padding:8px 0">${complaint.roomNumber}</td></tr>
        <tr style="background:#f9f9f9">
            <td style="padding:8px 0;font-weight:bold">Technician Remark</td>
            <td style="padding:8px 0">${complaint.technicianRemark || "No remark provided"}</td></tr>
      </table>
      <p style="margin-top:20px">
        <a href="${loginUrl || process.env.FRONTEND_URL}"
           style="background:#34a853;color:#fff;padding:10px 20px;
                  border-radius:4px;text-decoration:none;font-weight:bold">
          Log In to Confirm
        </a>
      </p>
    `);

    await sendToMany(
      [makePayload(studentEmail, subject, html)],
      "sendComplaintResolvedEmail"
    );

  } catch (err) {
    console.error("[EmailService] sendComplaintResolvedEmail error:", err.message);
  }
};

// ============================================================
// 3. ACCOUNT SUSPENSION  →  suspended student
// ============================================================
exports.sendSuspensionEmail = async ({ studentEmail, studentName, suspendReason, suspendedUntil }) => {
  try {
    if (!studentEmail) {
      console.warn("[EmailService][sendSuspensionEmail] No student email — skipped");
      return;
    }

    const subject = `Account Suspension Notice — Hostel Grievance System`;

    const untilText = suspendedUntil
      ? new Date(suspendedUntil).toLocaleDateString("en-IN", {
          day: "2-digit", month: "long", year: "numeric"
        })
      : "Permanently";

    const html = wrap(`
      <h2 style="color:#e53935;margin-top:0">Account Suspension Notice</h2>
      <p>Dear <strong>${studentName || "Student"}</strong>,</p>
      <p>Your account has been suspended from submitting complaints due to the following reason:</p>
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:8px 0;font-weight:bold;width:40%">Reason</td>
            <td style="padding:8px 0">${suspendReason || "Spam activity detected"}</td></tr>
        <tr style="background:#f9f9f9">
            <td style="padding:8px 0;font-weight:bold">Suspended Until</td>
            <td style="padding:8px 0">${untilText}</td></tr>
      </table>
      <h3 style="margin-top:24px">How to Appeal</h3>
      <ol style="padding-left:20px;line-height:1.8">
        <li>Log in to the Hostel Grievance System</li>
        <li>Go to <strong>My Account → Suspension Status</strong></li>
        <li>Click <strong>"Submit Appeal"</strong> and provide your reason</li>
        <li>The admin will review your appeal and notify you</li>
      </ol>
      <p style="color:#888;font-size:13px">
        If you believe this suspension is a mistake, please submit an appeal through the portal.
      </p>
    `);

    await sendToMany(
      [makePayload(studentEmail, subject, html)],
      "sendSuspensionEmail"
    );

  } catch (err) {
    console.error("[EmailService] sendSuspensionEmail error:", err.message);
  }
};

// ============================================================
// 4. NOTICE BROADCAST  →  all students
// ============================================================
exports.sendNoticeBroadcast = async ({ notice, studentEmails }) => {
  try {
    if (!Array.isArray(studentEmails) || studentEmails.length === 0) {
      console.warn("[EmailService][sendNoticeBroadcast] No student emails — skipped");
      return;
    }

    const subject = `[Notice] ${notice.title}`;

    const html = wrap(`
      <h2 style="color:#1a73e8;margin-top:0">📢 New Notice Posted</h2>
      <h3 style="margin-bottom:4px">${notice.title}</h3>
      <p style="margin-top:0;color:#555;font-size:13px">
        Category: <strong>${notice.category || "Hostel"}</strong> &nbsp;|&nbsp;
        Priority: <strong>${notice.priority || "Normal"}</strong>
      </p>
      <div style="background:#f5f5f5;padding:16px;border-radius:4px;
                  border-left:4px solid #1a73e8;margin:16px 0">
        ${notice.content}
      </div>
      <p>Log in to the portal to view the full notice and any attachments.</p>
    `);

    const BATCH_SIZE = 50;
    for (let i = 0; i < studentEmails.length; i += BATCH_SIZE) {
      const batch = studentEmails.slice(i, i + BATCH_SIZE);
      await sendToMany(
        batch.map(email => makePayload(email, subject, html)),
        `sendNoticeBroadcast batch ${Math.floor(i / BATCH_SIZE) + 1}`
      );
    }

  } catch (err) {
    console.error("[EmailService] sendNoticeBroadcast error:", err.message);
  }
};