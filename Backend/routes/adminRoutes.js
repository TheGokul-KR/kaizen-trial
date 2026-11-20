const express = require("express");

const router = express.Router();
router.use((_req, res, next) => { res.set("Cache-Control", "private, no-store"); next(); });

const auth = require("../middleware/auth");

const controller = require("../controllers/adminController");

const { hasAdminPermission } = require("../utils/adminAccess");

// ============================================================
// ADMIN PERMISSION MIDDLEWARE
// ============================================================

const requireAdminPermission = (permission) => (req, res, next) => {
  if (!hasAdminPermission(req.user, permission)) {
    return res.status(403).json({
      message: `You do not have permission to perform this action. Required permission: ${permission}`,
    });
  }

  next();
};
// TEMPORARY: Only the initial Admin can manage legacy Management Admin accounts.
const requireInitialAdmin = (req, res, next) => {
  if (req.user?.role !== "Admin" || req.user?.isInitialAdmin !== true) {
    return res.status(403).json({
message:
  "Only the initial administrator can permanently delete accounts or manage legacy Management Admin accounts.",
    });
  }

  next();
};
// ADMINISTRATOR ACCOUNT MANAGEMENT

// Current administrator's effective permissions
router.get(
  "/my-access",
  auth(["Admin"]),
  controller.getMyAdminAccess
);

// List administrators
router.get(
  "/administrators",
  auth(["Admin"]),
  requireAdminPermission("admins.view"),
  controller.getAdministrators
);

// Create administrator
router.post(
  "/administrators",
  auth(["Admin"]),
  requireAdminPermission("admins.create"),
  controller.addAdministrator
);



router.patch("/administrators/:id", auth(["Admin"]), requireAdminPermission("admins.edit"), controller.updateAdministrator);
router.post("/administrators/:id/resend-activation", auth(["Admin"]), requireAdminPermission("admins.create"), controller.resendAdministratorActivation);

// Deactivate another administrator
router.patch(
  "/administrators/:id/deactivate",
  auth(["Admin"]),
  requireAdminPermission("admins.deactivate"),
  controller.deactivateAdministrator
);

// Reactivate an administrator
router.patch(
  "/administrators/:id/reactivate",
  auth(["Admin"]),
  requireAdminPermission("admins.deactivate"),
  controller.reactivateAdministrator
);
// Permanently delete another administrator — Initial Admin only
router.delete(
  "/administrators/:id",
  auth(["Admin"]),
  requireInitialAdmin,
  controller.deleteAdministrator
);
// ============================================================
// TECHNICIAN MANAGEMENT
// ============================================================

// Add technician
router.post(
  "/technicians",
  auth(["Admin"]),
  requireAdminPermission("technicians.manage"),
  controller.addTechnician
);

// Get all technicians
router.get(
  "/technicians",
  auth(["Admin"]),
  requireAdminPermission("technicians.view"),
  controller.getTechnicians
);

// Get single technician
router.get(
  "/technicians/:id",
  auth(["Admin"]),
  requireAdminPermission("technicians.view"),
  controller.getTechnician
);

// Update technician
router.patch(
  "/technicians/:id",
  auth(["Admin"]),
  requireAdminPermission("technicians.manage"),
  controller.updateTechnician
);

// Resend Technician activation email
router.post(
  "/technicians/:id/resend-activation",
  auth(["Admin"]),
  requireAdminPermission("technicians.manage"),
  controller.resendTechnicianActivation
);

// Deactivate technician
router.patch(
  "/technicians/:id/deactivate",
  auth(["Admin"]),
  requireAdminPermission("technicians.manage"),
  controller.deactivateTechnician
);
// Reactivate technician
router.patch(
  "/technicians/:id/reactivate",
  auth(["Admin"]),
  requireAdminPermission("technicians.manage"),
  controller.reactivateTechnician
);

// Remove technician
router.delete(
  "/technicians/:id",
  auth(["Admin"]),
  requireAdminPermission("technicians.manage"),
  controller.deleteTechnician
);



// Permanently delete technician — Initial Admin only
router.delete(
  "/technicians/:id/permanent-delete",
  auth(["Admin"]),
  requireInitialAdmin,
  controller.permanentlyDeleteTechnician
);
// ============================================================
// HOD MANAGEMENT
// ============================================================

// Add HOD
router.post(
  "/hods",
  auth(["Admin"]),
  requireAdminPermission("hods.manage"),
  controller.addHOD
);

// Get all HODs
router.get(
  "/hods",
  auth(["Admin"]),
  requireAdminPermission("hods.view"),
  controller.getHODs
);

// Get single HOD
router.get(
  "/hods/:id",
  auth(["Admin"]),
  requireAdminPermission("hods.view"),
  controller.getHOD
);

// Update HOD
router.patch(
  "/hods/:id",
  auth(["Admin"]),
  requireAdminPermission("hods.manage"),
  controller.updateHOD
);

// Resend HOD activation email
router.post(
  "/hods/:id/resend-activation",
  auth(["Admin"]),
  requireAdminPermission("hods.manage"),
  controller.resendHODActivation
);

// Deactivate HOD
router.patch(
  "/hods/:id/deactivate",
  auth(["Admin"]),
  requireAdminPermission("hods.manage"),
  controller.deactivateHOD
);

// Reactivate HOD
router.patch(
  "/hods/:id/reactivate",
  auth(["Admin"]),
  requireAdminPermission("hods.manage"),
  controller.reactivateHOD
);

// Remove HOD
router.delete(
  "/hods/:id",
  auth(["Admin"]),
  requireAdminPermission("hods.manage"),
  controller.deleteHOD
);
// Permanently delete HOD — Initial Admin only
router.delete(
  "/hods/:id/permanent-delete",
  auth(["Admin"]),
  requireInitialAdmin,
  controller.permanentlyDeleteHOD
);
// ============================================================
// MANAGEMENT ADMIN MANAGEMENT
// ============================================================

// Add Management Admin
router.post(
  "/management-admins",
  auth(["Admin"]),
  requireInitialAdmin,
  controller.addManagementAdmin
);
// Get all Management Admins
router.get(
  "/management-admins",
  auth(["Admin"]),
  requireInitialAdmin,
  controller.getManagementAdmins
);

// Get single Management Admin
router.get(
  "/management-admins/:id",
  auth(["Admin"]),
  requireInitialAdmin,
  controller.getManagementAdmin
);

// Update Management Admin
router.patch(
  "/management-admins/:id",
  auth(["Admin"]),
  requireInitialAdmin,
  controller.updateManagementAdmin
);

// Deactivate Management Admin
router.patch(
  "/management-admins/:id/deactivate",
  auth(["Admin"]),
  requireInitialAdmin,
  controller.deactivateManagementAdmin
);

// Reactivate Management Admin
router.patch(
  "/management-admins/:id/reactivate",
  auth(["Admin"]),
  requireInitialAdmin,
  controller.reactivateManagementAdmin
);

// Remove Management Admin
router.delete(
  "/management-admins/:id",
  auth(["Admin"]),
  requireInitialAdmin,
  controller.deleteManagementAdmin
);

router.post(
  "/management-admins/:id/resend-activation",
  auth(["Admin"]),
  requireInitialAdmin,
  controller.resendManagementAdminActivation
);

// ============================================================
// ADMIN MONITORING (NEW)
// ============================================================

// Monitoring overview
router.get(
  "/monitoring/overview",
  auth(["Admin"]),
  requireAdminPermission("oversight.view"),
  controller.getManagementAdminOverview
);

// Read-only ticket registry for monitoring
router.get(
  "/monitoring/tickets",
  auth(["Admin"]),
  requireAdminPermission("tickets.view"),
  controller.getManagementAdminTickets
);

// Read-only ticket details for monitoring
router.get(
  "/monitoring/tickets/:id",
  auth(["Admin"]),
  requireAdminPermission("tickets.view"),
  controller.getManagementAdminTicket
);

// ============================================================
// MANAGEMENT ADMIN MONITORING
// ============================================================

// Management Admin dashboard overview
router.get(
  "/management-admin/overview",
  auth(["ManagementAdmin"]),
  controller.getManagementAdminOverview
);

// Management Admin ticket list
router.get(
  "/management-admin/tickets",
  auth(["ManagementAdmin"]),
  controller.getManagementAdminTickets
);

// Management Admin single ticket details
router.get(
  "/management-admin/tickets/:id",
  auth(["ManagementAdmin"]),
  controller.getManagementAdminTicket
);
module.exports = router;