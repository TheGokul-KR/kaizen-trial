const { sendPushToRole, sendPushToUsers } = require("./pushService");
const { ticketPushPath } = require("./androidPush");

const messages = {
  submitted: {
    Admin: ["New complaint submitted", "A department sent a complaint for administrative review."],
  },
  resubmitted: {
    Admin: ["Complaint resubmitted", "The HOD updated a returned complaint for another review."],
  },
  forwarded: {
    Admin: ["Complaint verified by HOD", "The HOD forwarded a verified complaint to administration."],
  },
  verified: {
    HOD: ["Complaint verified by Admin", "Your department’s complaint is ready for technician assignment."],
  },
  returned: {
    HOD: ["Complaint returned for changes", "Open the complaint to read the Admin’s reason and make corrections."],
  },
  assigned: {
    Technician: ["New complaint assigned", "Open the complaint to review and accept the repair job."],
    HOD: ["Technician assigned", "A technician has been assigned to your department’s complaint."],
  },
  accepted: {
    Admin: ["Assignment accepted", "The technician accepted the repair job."],
    HOD: ["Assignment accepted", "The technician accepted your department’s repair job."],
  },
  started: {
    HOD: ["Repair started", "The technician started work. Open the complaint to see the expected completion time."],
  },
  repairSubmitted: {
    HOD: ["Repair ready for review", "Check the technician’s work and approve it or send it back."],
  },
  approved: {
    Technician: ["Repair approved by HOD", "The HOD confirmed your repair and marked the complaint complete."],
    Admin: ["Repair approved by HOD", "The HOD confirmed the repair and marked the complaint complete."],
  },
  rejected: {
    Technician: ["Repair rejected by HOD", "Open the complaint to read the reason and see what needs more work."],
    Admin: ["Repair rejected by HOD", "The HOD sent the repair back to the assigned technician."],
  },
  reopened: {
    Technician: ["Complaint reopened", "This complaint needs more work. Open it to read the reason."],
    HOD: ["Complaint reopened", "Administration reopened your department’s complaint."],
  },
  closed: {
    HOD: ["Complaint closed", "Administration closed your department’s completed complaint."],
  },
};

function notifyTicketAction(action, ticket, actorId) {
  const options = { ticket, actorId };
  for (const [role, [title, body]] of Object.entries(messages[action])) {
    const payload = {
      title,
      body,
      tag: `${action}-${ticket._id}`,
      data: { url: ticketPushPath(role, ticket._id) },
      androidText: { title, body },
    };
    const delivery = role === "Technician"
      ? sendPushToUsers(ticket.assignedTechnician, payload, options)
      : sendPushToRole(role, payload, options);
    void delivery.catch(error => console.error("Ticket alert failed:", action, role, error.name));
  }
}

module.exports = { notifyTicketAction };
