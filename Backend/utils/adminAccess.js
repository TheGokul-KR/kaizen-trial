// Backend/utils/adminAccess.js

const {
  ALL_PERMISSIONS,
  PERMISSION_PROFILES,
} = require("../config/adminpermissions");
/**
 * Check whether the current user can grant a permission.
 *
 * The initial Admin can grant any permission in the catalogue.
 * Other Admins can grant only permissions they currently possess.
 */
function canGrantPermission(actor, permission) {
  if (!actor || actor.role !== "Admin") {
    return false;
  }

  if (actor.isInitialAdmin === true) {
    return ALL_PERMISSIONS.includes(permission);
  }

  return (
    Array.isArray(actor.permissions) &&
    actor.permissions.includes("permissions.assign") &&
    actor.permissions.includes(permission)
  );
}
/**
 * Check whether an administrator can perform an action.
 *
 * The initial administrator has system authority.
 * Other administrators must possess the requested permission.
 */
function hasAdminPermission(actor, permission) {
  if (!actor || actor.role !== "Admin") {
    return false;
  }

  // Reject unknown permissions, including for the initial Admin.
  if (!ALL_PERMISSIONS.includes(permission)) {
    return false;
  }

  // The initial Admin retains full authority over valid permissions.
  if (actor.isInitialAdmin === true) {
    return true;
  }

  // Other administrators must explicitly possess the permission.
  return (
    Array.isArray(actor.permissions) &&
    actor.permissions.includes(permission)
  );
}
/**
 * Validate a requested list of permissions.
 *
 * Unknown permissions are rejected.
 * The actor must be authorised to grant every requested permission.
 */
function validatePermissionAssignment(actor, requestedPermissions) {
  if (!Array.isArray(requestedPermissions)) {
    return {
      valid: false,
      message: "Permissions must be provided as an array",
    };
  }

  const uniquePermissions = [...new Set(requestedPermissions)];

  const invalidPermissions = uniquePermissions.filter(
    (permission) => !ALL_PERMISSIONS.includes(permission)
  );

  if (invalidPermissions.length > 0) {
    return {
      valid: false,
      message: "One or more permissions are invalid",
      invalidPermissions,
    };
  }

  const unauthorizedPermissions = uniquePermissions.filter(
    (permission) => !canGrantPermission(actor, permission)
  );

  if (unauthorizedPermissions.length > 0) {
    return {
      valid: false,
      message: "You cannot grant one or more requested permissions",
      unauthorizedPermissions,
    };
  }

  return {
    valid: true,
    permissions: uniquePermissions,
  };
}

/**
 * Return the predefined permissions for a profile.
 */
function getProfilePermissions(profile) {
  return PERMISSION_PROFILES[profile] || null;
}

module.exports = {
  canGrantPermission,
  hasAdminPermission,
  validatePermissionAssignment,
  getProfilePermissions,
};