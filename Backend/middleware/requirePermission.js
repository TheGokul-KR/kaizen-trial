// Backend/middleware/requirePermission.js

const { PERMISSIONS } = require("../config/adminpermissions");

/**
 * Checks whether the authenticated user has the required permission.
 *
 * Usage:
 * requirePermission(PERMISSIONS.TECHNICIANS_VIEW)
 *
 * IMPORTANT:
 * This middleware must run AFTER auth().
 */
module.exports = function requirePermission(permission) {
  return function (req, res, next) {
    try {
      if (!req.user) {
        return res.status(401).json({
          message: "Authentication required",
        });
      }

      // The trusted initial Admin has unrestricted application
      // permissions, but only if that status came from the database.
      if (
        req.user.role.toLowerCase() === "admin" &&
        req.user.isInitialAdmin === true
      ) {
        return next();
      }

      const userPermissions = Array.isArray(req.user.permissions)
        ? req.user.permissions
        : [];

      if (!userPermissions.includes(permission)) {
        return res.status(403).json({
          message: "You do not have permission to perform this action",
          requiredPermission: permission,
        });
      }

      next();
    } catch (error) {
      console.error("PERMISSION CHECK ERROR:", error.message);

      return res.status(500).json({
        message: "Unable to verify permissions",
      });
    }
  };
};