 const express = require("express");

const router = express.Router();

const controller = require("../controllers/authController");
const auth = require("../middleware/auth");
const authRateLimit = require("../middleware/authRateLimit");
// ============================================================
// LOGIN
// ============================================================

router.post("/login", authRateLimit("login", 80, 15), controller.login);
router.get("/session", auth(), controller.getSession);
router.post("/logout", auth(), controller.logout);

// ============================================================
// HOD ACTIVATION
// ============================================================

router.get(
  "/verify-hod-activation",
  controller.verifyHODActivationToken
);

router.post(
  "/activate-hod",
  controller.activateHODAccount
);

// ============================================================
// TECHNICIAN ACTIVATION
// ============================================================

router.get(
  "/verify-technician-activation",
  controller.verifyTechnicianActivationToken
);

router.post(
  "/activate-technician",
  controller.activateTechnicianAccount
);

// ============================================================
// EXISTING MANAGEMENT REPRESENTATIVE ACTIVATION
// Keep during migration; remove after the new flow is tested.
// ============================================================

router.get(
  "/verify-management-admin-activation",
  controller.verifyManagementAdminActivationToken
);

router.post(
  "/activate-management-admin",
  controller.activateManagementAdminAccount
);

// ============================================================
// NEW ADMINISTRATOR ACTIVATION
// ============================================================

router.get(
  "/verify-admin-activation",
  controller.verifyAdminActivationToken
);

router.post(
  "/activate-admin",
  controller.activateAdminAccount
);

// ============================================================
// PASSWORD RESET
// ============================================================

router.post(
  "/forgot-password",
  authRateLimit("reset-request", 30, 5),
  controller.forgotPassword
);

router.post(
  "/verify-forgot-otp",
  authRateLimit("reset-verify", 50, 15),
  controller.verifyForgotOTP
);

router.post(
  "/reset-password",
  authRateLimit("reset-finish", 30, 10),
  controller.resetPassword
);
// ============================================================
// AUTHENTICATED CHANGE PASSWORD
// ============================================================

router.post(
  "/change-password",
  auth(["HOD", "Admin", "ManagementAdmin", "Technician"]),
  controller.changePassword
);
module.exports = router;
