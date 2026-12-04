const resolutionSubmissionStatuses = ["In Progress", "Resolution Rejected"];
const activeAssignmentStatuses = ["Assigned", "Accepted", ...resolutionSubmissionStatuses, "Resolution Submitted", "Resolved"];
const assignableStatuses = ["Ready for Assignment", "Assigned", "Accepted", "In Progress"];

module.exports = { activeAssignmentStatuses, assignableStatuses, resolutionSubmissionStatuses };
