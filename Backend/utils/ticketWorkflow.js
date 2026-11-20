const resolutionUploadStatuses = ["Assigned", "Accepted", "In Progress", "Resolution Rejected"];
const activeAssignmentStatuses = [...resolutionUploadStatuses, "Resolution Submitted", "Resolved"];
const assignableStatuses = ["Ready for Assignment", "Assigned", "Accepted", "In Progress"];

module.exports = { activeAssignmentStatuses, assignableStatuses, resolutionUploadStatuses };
