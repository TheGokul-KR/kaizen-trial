const Complaint = require("../models/complaint");

const indiaOffsetMs = (5 * 60 + 30) * 60_000;
const pageSize = 40;
const finalStatuses = ["Completed", "Closed", "Cancelled", "Canceled"];
const terminalEvents = new Set(["TICKET_COMPLETED", "TICKET_CLOSED", "TICKET_ARCHIVED", "TICKET_CANCELLED", "TICKET_CANCELED"]);
const milestones = {
  "Reported": "createdAt",
  "HOD verified": "hodVerifiedAt",
  "Admin verified": "adminVerifiedAt",
  "Assigned": "assignedAt",
  "Work started": "technicianStartedAt",
  "Repair submitted": "resolutionSubmittedAt",
  "HOD repair decision": "hodResolutionDecisionAt",
  "Completed": "completedAt",
  "Closed": "closedAt",
  "Reopened": "reopenedAt",
};
const milestoneFields = Object.values(milestones);

function lastCompletedMonth(now) {
  const indiaNow = new Date(now.getTime() + indiaOffsetMs);
  return new Date(Date.UTC(indiaNow.getUTCFullYear(), indiaNow.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
}

function monthBounds(month) {
  const [year, number] = month.split("-").map(Number);
  return {
    start: new Date(Date.UTC(year, number - 1, 1) - indiaOffsetMs),
    end: new Date(Date.UTC(year, number, 1) - indiaOffsetMs),
  };
}

function terminalAtStart(ticket, events, start) {
  let transition;
  for (const [at, terminal] of [
    [ticket.completedAt, true],
    [ticket.closedAt, true],
    [ticket.reopenedAt, false],
    ...events.flatMap(({ action, createdAt }) =>
      terminalEvents.has(action) || action === "TICKET_REOPENED"
        ? [[createdAt, terminalEvents.has(action)]] : []),
  ]) {
    if (at && at < start && (!transition || at >= transition.at)) transition = { at, terminal };
  }
  if (transition) return transition.terminal;
  if (ticket.completedAt || ticket.closedAt || events.some(event => terminalEvents.has(event.action))) return false;
  return (ticket.isDeleted || finalStatuses.includes(ticket.status)) && (!ticket.updatedAt || ticket.updatedAt < start);
}

function presentComplaint(ticket, start, end) {
  const events = Array.isArray(ticket.timeline) ? ticket.timeline : [];
  const assignments = Array.isArray(ticket.technicianHistory) ? ticket.technicianHistory : [];
  const newComplaint = ticket.createdAt >= start;
  const inMonth = date => date >= start && date < end;
  const activityInMonth = events.some(({ createdAt }) => createdAt >= start && createdAt < end)
    || milestoneFields.some(field => inMonth(ticket[field]))
    || assignments.some(({ assignedAt, unassignedAt }) => inMonth(assignedAt) || inMonth(unassignedAt));
  if (!newComplaint && !activityInMonth && terminalAtStart(ticket, events, start)) return null;

  const timeline = events
    .filter(({ createdAt }) => createdAt && createdAt < end)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(({ action, description, performedByName, performedByRole, createdAt }) =>
      ({ action, description, performedByName, performedByRole, createdAt }));
  const assignmentHistory = assignments
    .filter(({ assignedAt }) => assignedAt && assignedAt < end)
    .map(({ technicianName, assignedByName, assignedAt, unassignedAt, reason }) =>
      ({ technicianName, assignedByName, assignedAt, unassignedAt: unassignedAt && unassignedAt < end ? unassignedAt : null, reason }));
  const dates = Object.entries(milestones)
    .filter(([, field]) => ticket[field] && ticket[field] < end)
    .map(([label, field]) => ({ label, date: ticket[field] }))
    .sort((a, b) => a.date - b.date);

  return {
    _id: ticket._id,
    ticketNumber: ticket.ticketNumber,
    title: ticket.title,
    complaintText: ticket.complaintText,
    createdAt: ticket.createdAt,
    department: ticket.department,
    location: ticket.location,
    issueType: ticket.issueType,
    category: ticket.category,
    priority: ticket.priority,
    status: ticket.isDeleted ? "Archived" : ticket.status,
    reportedBy: ticket.createdByName,
    technician: ticket.technicianNameSnapshot || ticket.assignedTechnician?.name,
    resolution: ticket.resolutionSummary,
    attachmentCount: ticket.attachments?.length || 0,
    repairAttachmentCount: ticket.resolutionAttachments?.length || ticket.repairImages?.length || 0,
    newComplaint,
    assignmentHistory,
    dates,
    timeline,
  };
}

async function getMonthlyComplaintReport(req, res) {
  const now = new Date();
  const latestMonth = lastCompletedMonth(now);
  const { month = latestMonth, after } = req.query;
  if (typeof month !== "string" || !/^20\d\d-(0[1-9]|1[0-2])$/.test(month) || month > latestMonth) {
    return res.status(400).json({ message: "Choose a completed month." });
  }
  if (after !== undefined && (typeof after !== "string" || !/^[a-f\d]{24}$/i.test(after))) {
    return res.status(400).json({ message: "Invalid report page." });
  }

  const { start, end } = monthBounds(month);
  const inMonth = { $gte: start, $lt: end };
  const query = {
    createdAt: { $lt: end },
    $or: [
      { createdAt: inMonth },
      { timeline: { $elemMatch: { createdAt: inMonth } } },
      ...milestoneFields.filter(field => field !== "createdAt").map(field => ({ [field]: inMonth })),
      { "technicianHistory.assignedAt": inMonth },
      { "technicianHistory.unassignedAt": inMonth },
      { completedAt: { $gte: start } },
      { closedAt: { $gte: start } },
      { status: { $nin: finalStatuses }, isDeleted: { $ne: true } },
      { updatedAt: { $gte: start } },
    ],
  };
  if (after) query._id = { $gt: after };

  const rows = await Complaint.find(query)
    .select("ticketNumber title complaintText updatedAt department location issueType category priority status isDeleted createdByName technicianNameSnapshot assignedTechnician resolutionSummary attachments._id resolutionAttachments._id repairImages._id timeline technicianHistory " +
      milestoneFields.join(" "))
    .populate("assignedTechnician", "name")
    .sort({ _id: 1 })
    .limit(pageSize + 1)
    .lean();
  const page = rows.slice(0, pageSize);
  res.json({
    month,
    generatedAt: now,
    tickets: page.map(ticket => presentComplaint(ticket, start, end)).filter(Boolean),
    next: rows.length > pageSize ? String(page.at(-1)._id) : null,
  });
}

module.exports = { getMonthlyComplaintReport };
