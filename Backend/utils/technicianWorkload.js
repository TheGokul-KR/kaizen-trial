const Complaint = require("../models/complaint");
const { activeAssignmentStatuses } = require("./ticketWorkflow");

function activeAssignments(technician) {
  return {
    assignedTechnician: technician,
    status: { $in: activeAssignmentStatuses },
    isDeleted: { $ne: true },
  };
}

async function withTechnicianWorkload(technicians) {
  if (!technicians.length) return technicians;
  const totals = await Complaint.aggregate([
    { $match: { assignedTechnician: { $in: technicians.map(tech => tech._id) }, isDeleted: { $ne: true } } },
    { $group: {
      _id: "$assignedTechnician", total: { $sum: 1 },
      active: { $sum: { $cond: [{ $in: ["$status", activeAssignmentStatuses] }, 1, 0] } },
      resolved: { $sum: { $cond: [{ $in: ["$status", ["Completed", "Closed"]] }, 1, 0] } },
    } },
  ]);
  const counts = new Map(totals.map(total => [String(total._id), total]));
  return technicians.map(technician => {
    const jobs = counts.get(String(technician._id));
    const activeJobCount = jobs?.active || 0;
    const availabilityStatus = !technician.isActive || technician.availabilityStatus === "Offline"
      ? "Offline" : activeJobCount ? "Busy" : "Available";
    return { ...technician, activeJobCount, availabilityStatus, totalJobs: jobs?.total || 0, resolvedJobs: jobs?.resolved || 0 };
  });
}

module.exports = { activeAssignments, withTechnicianWorkload };
