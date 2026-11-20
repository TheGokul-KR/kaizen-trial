const { loadSession } = require("../utils/session");

module.exports = function auth(allowedRoles = [], options = {}) {
  return async function (req, res, next) {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
          message: "No token provided",
        });
      }

      const token = authHeader.split(" ")[1];

      if (!token) {
        return res.status(401).json({
          message: "No token provided",
        });
      }

      const session = await loadSession(token);
      if (!session) return res.status(401).json({ message: "Session expired or access was revoked" });
      req.session = session;
      req.user = session.user;
      const normalizedRole = req.user.role;

      /*
       * Role authorization
       *
       * Example:
       * auth(["HOD"])
       * auth(["Admin"])
       * auth(["Technician"])
       * auth(["Admin", "HOD"])
       */
      if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
        const normalizedAllowedRoles = allowedRoles.map((role) =>
          String(role).trim().toLowerCase()
        );

        if (
          !normalizedAllowedRoles.includes(
            normalizedRole.toLowerCase()
          )
        ) {
          return res.status(403).json({
            message: "Access denied",
          });
        }
      }

      /*
       * Optional admin-level authorization.
       *
       * Example:
       * auth(["Admin"], {
       *   adminLevels: ["Staff", "Management"]
       * })
       */
      if (
        Array.isArray(options.adminLevels) &&
        options.adminLevels.length > 0
      ) {
        if (normalizedRole.toLowerCase() !== "admin") {
          return res.status(403).json({
            message: "Admin access required",
          });
        }

        const allowedLevels = options.adminLevels.map((level) =>
          String(level).trim().toLowerCase()
        );

        if (
          !req.user.adminLevel ||
          !allowedLevels.includes(
            req.user.adminLevel.toLowerCase()
          )
        ) {
          return res.status(403).json({
            message: "Insufficient admin permissions",
          });
        }
      }

      /*
       * Optional department authorization.
       *
       * This is useful for HOD routes where the controller
       * must make sure the HOD only operates within their
       * own department.
       *
       * The actual ticket-department comparison should still
       * happen inside the controller/service because the
       * ticket is database data.
       */
      if (options.requireDepartment) {
        if (!req.user.department) {
          return res.status(403).json({
            message: "Department assignment required",
          });
        }
      }

      next();
    } catch (err) {
      console.error("AUTH ERROR:", err.message);

      if (err.name === "TokenExpiredError") {
        return res.status(401).json({
          message: "Session expired",
        });
      }

      return res.status(401).json({
        message: "Invalid or expired token",
      });
    }
  };
};