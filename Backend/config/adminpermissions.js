// Backend/config/adminPermissions.js

/*
 * KAIZEN administrator access configuration.
 *
 * Oversight:
 * - Read-only access by default.
 * - Legacy accounts may have review or assignment grants.
 *
 * Custom Permissions:
 * - Oversight plus individually selected ticket actions.
 *
 * Full Access:
 * - All permissions in the catalogue.
 *
 * Initial Admin:
 * - Retains permanent system authority.
 */

const PERMISSIONS = Object.freeze({
  DASHBOARD_VIEW: "dashboard.view",

  TICKETS_VIEW: "tickets.view",
  TICKETS_ASSIGN: "tickets.assign",
  TICKETS_UPDATE: "tickets.update",
  TICKETS_CLOSE: "tickets.close",
  TICKETS_ESCALATE: "tickets.escalate",

  TECHNICIANS_VIEW: "technicians.view",
  TECHNICIANS_MANAGE: "technicians.manage",

  HODS_VIEW: "hods.view",
  HODS_MANAGE: "hods.manage",

  ADMINS_VIEW: "admins.view",
  ADMINS_CREATE: "admins.create",
  ADMINS_EDIT: "admins.edit",
  ADMINS_DEACTIVATE: "admins.deactivate",

  PERMISSIONS_VIEW: "permissions.view",
  PERMISSIONS_ASSIGN: "permissions.assign",

  OVERSIGHT_VIEW: "oversight.view",
  OVERSIGHT_REPORTS: "oversight.reports",

  APPROVALS_REVIEW: "approvals.review",
  APPROVALS_APPROVE: "approvals.approve",
  APPROVALS_REJECT: "approvals.reject",
});

const ALL_PERMISSIONS = Object.freeze(
  Object.values(PERMISSIONS)
);

const PERMISSION_PROFILES = Object.freeze({
  Oversight: Object.freeze([
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.TICKETS_VIEW,
    PERMISSIONS.TECHNICIANS_VIEW,
    PERMISSIONS.HODS_VIEW,
    PERMISSIONS.OVERSIGHT_VIEW,
    PERMISSIONS.OVERSIGHT_REPORTS,
  ]),

  "Full Access": ALL_PERMISSIONS,
});

const OPTIONAL_OVERSIGHT_PERMISSIONS = Object.freeze([
  PERMISSIONS.APPROVALS_REVIEW,
  PERMISSIONS.TICKETS_ASSIGN,
]);

const CUSTOM_TICKET_ACTIONS = Object.freeze({
  [PERMISSIONS.APPROVALS_APPROVE]: "Verify complaints",
  [PERMISSIONS.APPROVALS_REJECT]: "Return complaints to HOD",
  [PERMISSIONS.TICKETS_ASSIGN]: "Assign or reassign technicians",
  [PERMISSIONS.TICKETS_UPDATE]: "Add internal remarks and reopen tickets",
  [PERMISSIONS.TICKETS_CLOSE]: "Close or archive tickets",
});

module.exports = {
  PERMISSIONS,
  ALL_PERMISSIONS,
  PERMISSION_PROFILES,
  OPTIONAL_OVERSIGHT_PERMISSIONS,
  CUSTOM_TICKET_ACTIONS,
};
