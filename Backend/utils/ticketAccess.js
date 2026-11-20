const { hasAdminPermission } = require("./adminAccess");

const closedStatuses = ["Completed", "Closed", "Cancelled"];

function sameId(value, id) {
  return String(value?._id || value || "") === String(id || "");
}

function sameDepartment(ticket, user) {
  return Boolean(user.department) &&
    String(ticket.department || "").toLowerCase() === user.department.toLowerCase();
}

function canReadTicket(ticket, user) {
  if (user.role === "Admin") return hasAdminPermission(user, "tickets.view");
  if (user.role === "ManagementAdmin") return true;
  if (user.role === "Technician") return sameId(ticket.assignedTechnician, user.id);
  return user.role === "HOD" && sameDepartment(ticket, user) &&
    (sameId(ticket.createdBy, user.id) || sameId(ticket.resolutionVerifiedBy, user.id) ||
      !closedStatuses.includes(ticket.status));
}

function hodTicketFilter(user) {
  return {
    department: String(user.department || "").toLowerCase(),
    $or: [
      { createdBy: user._id },
      { resolutionVerifiedBy: user._id },
      { status: { $nin: closedStatuses } },
    ],
  };
}

module.exports = { canReadTicket, hodTicketFilter, sameDepartment, sameId };
