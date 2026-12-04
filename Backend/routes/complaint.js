const express = require("express");

const router = express.Router();
router.use((_req, res, next) => { res.set("Cache-Control", "private, no-store"); next(); });

const auth = require("../middleware/auth");
const { complaintEvidence, repairEvidence } = require("../middleware/upload");
const { resolutionPhotoSlots } = require("../utils/evidenceLimits");
const controller = require("../controllers/complaintController");
const Complaint = require("../models/complaint");
const mongoose = require("mongoose");
const { resolutionSubmissionStatuses } = require("../utils/ticketWorkflow");
const { serveTrialMedia } = require("../utils/trialTicketMedia");
const { getMonthlyComplaintReport } = require("../services/monthlyComplaintReport");

async function requireResolutionUploadAccess(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid ticket ID" });
  const ticket = await Complaint.findOne({
    _id: req.params.id, assignedTechnician: req.user.id, isDeleted: { $ne: true },
    status: { $in: resolutionSubmissionStatuses },
  }).select("resolutionAttachments repairImages").lean();
  if (!ticket) return res.status(409).json({ message: "This ticket is unavailable for repair." });
  req.repairPhotoSlots = resolutionPhotoSlots(ticket);
  next();
}

const { hasAdminPermission } = require("../utils/adminAccess");

// Enforce individual permissions for administrator ticket actions.
const requireAdminPermission = (permission) => (req, res, next) => {
  if (!hasAdminPermission(req.user, permission)) {
    return res.status(403).json({
      message: `You do not have permission to perform this action. Required permission: ${permission}`,
    });
  }

  next();
};

// =======================================================
// HOD ROUTES
// =======================================================

// Create official ticket
router.post(
  "/",
  auth(["HOD"], {
    requireDepartment: true,
  }),
  controller.resumeComplaintSubmission,
  complaintEvidence(controller.createComplaint)
);

router.get("/submissions/:key", auth(["HOD"], { requireDepartment: true }), controller.getComplaintSubmission);

// Tickets created by the logged-in HOD
router.get(
  "/my",
  auth(["HOD"], {
    requireDepartment: true,
  }),
  controller.getMyComplaints
);

// Tickets created by logged-in HOD
router.get(
  "/admin/all",
  auth(["Admin"]),
  requireAdminPermission("tickets.view"),
  controller.getAllComplaints
);

router.get(
  "/admin/reports/monthly",
  auth(["Admin"]),
  requireAdminPermission("tickets.view"),
  requireAdminPermission("oversight.reports"),
  getMonthlyComplaintReport
);

// Edit ticket before/while admin review
router.patch(
  "/:id/edit",
  auth(["HOD"], {
    requireDepartment: true,
  }),
  controller.editComplaint
);
// HOD verifies and forwards ticket to Admin
router.patch(
  "/:id/hod-verify",
  auth(["HOD"], {
    requireDepartment: true,
  }),
  controller.hodVerifyComplaint
);

// HOD requests correction before forwarding
router.patch(
  "/:id/hod-correction",
  auth(["HOD"], {
    requireDepartment: true,
  }),
  controller.hodRequestCorrection
);


// Dashboard statistics
router.get(
  "/admin/stats",
  auth(["Admin"]),
  requireAdminPermission("dashboard.view"),
  controller.getTicketStats
);
// Approve and verify ticket
router.patch(
  "/:id/verify",
  auth(["Admin"]),
  requireAdminPermission("approvals.approve"),
  controller.verifyComplaint
);

// Return ticket to HOD
router.patch(
  "/:id/return-to-hod",
  auth(["Admin"]),
  requireAdminPermission("approvals.reject"),
  controller.returnComplaintToHOD
);

// Add administrative remark
router.patch(
  "/:id/admin-remark",
  auth(["Admin"]),
  requireAdminPermission("tickets.update"),
  controller.saveAdminRemark
);

// Technician recommendation
router.get(
  "/:id/technician-suggestions",
  auth(["Admin"]),
  requireAdminPermission("technicians.view"),
  controller.getTechnicianSuggestions
);

// Assign / manually reassign technician
router.patch(
  "/:id/assign-technician",
  auth(["Admin"]),
  requireAdminPermission("tickets.assign"),
  controller.reassignTechnician
);
// HOD verifies technician resolution
router.patch(
  "/:id/verify-resolution",
  auth(["HOD"], {
    requireDepartment: true,
  }),
  controller.confirmComplaint
);

// HOD rejects technician resolution
router.patch(
  "/:id/reject-resolution",
  auth(["HOD"], {
    requireDepartment: true,
  }),
  controller.rejectComplaint
);

// Close completed ticket
router.patch(
  "/:id/close",
  auth(["Admin"]),
  requireAdminPermission("tickets.close"),
  controller.forceClose
);
// Reopen completed/closed ticket
router.patch(
  "/:id/reopen",
  auth(["Admin"]),
  requireAdminPermission("tickets.update"),
  controller.reopenComplaint
);

// Archive ticket
router.delete(
  "/:id",
  auth(["Admin"]),
  requireAdminPermission("tickets.close"),
  controller.deleteComplaint
);

// =======================================================
// TECHNICIAN ROUTES
// =======================================================

// Tickets assigned to logged-in technician
router.get(
  "/technician",
  auth(["Technician"]),
  controller.getTechnicianComplaints
);

// Accept assignment
router.patch(
  "/:id/accept",
  auth(["Technician"]),
  controller.acceptComplaint
);

// Start work
router.patch(
  "/:id/start",
  auth(["Technician"]),
  controller.startComplaint
);

// Submit resolution and upload evidence together
router.patch(
  "/:id/status",
  auth(["Technician"]),
  requireResolutionUploadAccess,
  repairEvidence(controller.updateComplaintStatus)
);

// Previous clients receive a clear response without uploading any files.
router.post(
  "/:id/repair-image",
  auth(["Technician"]),
  (_req, res) => res.status(409).json({ message: "Attach repair photos when submitting the resolution to the HOD." })
);

// Similar previous tickets
router.get(
  "/similar/:id",
  auth(["Technician"]),
  controller.getSimilarComplaints
);

// =======================================================
// GENERIC TICKET ROUTE
// =======================================================

router.get("/evidence/:fileId", auth(["HOD", "Admin", "Technician", "ManagementAdmin"]), serveTrialMedia);

// Keep this AFTER all specific routes.
router.get(
  "/:id",
  auth(["HOD", "Admin", "Technician"]),
  (req, res, next) => {
    if (
      req.user.role === "Admin" &&
      !hasAdminPermission(req.user, "tickets.view")
    ) {
      return res.status(403).json({
        message: "You do not have permission to view tickets.",
      });
    }

    next();
  },
  controller.getComplaintById
);

module.exports = router;
