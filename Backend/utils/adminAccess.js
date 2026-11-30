// Backend/utils/adminAccess.js

const {
  ALL_PERMISSIONS,
  PERMISSION_PROFILES,
  OPTIONAL_OVERSIGHT_PERMISSIONS,
  CUSTOM_TICKET_ACTIONS,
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

function resolveAdministratorPermissions(profile, selection, existing) {
  if (profile === "Full Access") return { permissions: [...ALL_PERMISSIONS] };
  if (profile !== "Oversight" && profile !== "Custom Permissions") {
    return { error: "Select View only, Custom ticket access or Full Access." };
  }

  const custom = profile === "Custom Permissions";
  const available = custom ? Object.keys(CUSTOM_TICKET_ACTIONS) : OPTIONAL_OVERSIGHT_PERMISSIONS;
  const base = PERMISSION_PROFILES.Oversight;
  const grants = existing?.permissions || [];
  if (selection === undefined && existing?.permissionProfile === profile) {
    return { permissions: [...grants] };
  }

  if (selection === undefined && !custom) selection = [];
  if (!Array.isArray(selection)) return { error: "Permissions must be provided as an array." };
  const preserved = custom && existing?.permissionProfile === profile
    ? grants.filter((permission) => !base.includes(permission) && !available.includes(permission))
    : [];
  if (selection.some((permission) => !available.includes(permission))) {
    return { error: "One or more selected permissions are unavailable for this profile." };
  }
  if (custom && !selection.length && !preserved.length) {
    return { error: "Select at least one ticket action, or choose View only." };
  }

  return { permissions: [...new Set([...base, ...selection, ...preserved])] };
}

module.exports = {
  canGrantPermission,
  hasAdminPermission,
  validatePermissionAssignment,
  resolveAdministratorPermissions,
};
