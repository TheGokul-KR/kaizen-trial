const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    // User who should receive the notification
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Recipient's current role
    role: {
      type: String,
      enum: ["HOD", "Admin", "Technician", "System"],
      required: true,
      index: true,
    },

    // Notification heading
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    // Notification message
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    // Type of workflow event
    type: {
      type: String,
      enum: [
        "TicketCreated",
        "TicketReturned",
        "TicketVerified",
        "TechnicianAssigned",
        "TicketAccepted",
        "TicketStarted",
        "ResolutionSubmitted",
        "ResolutionRejected",
        "TicketCompleted",
        "TicketClosed",
        "TicketReopened",
        "System",
      ],
      default: "System",
      index: true,
    },

    // Related ticket
    complaintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Complaint",
      default: null,
      index: true,
    },

    // Read/unread state
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Notification importance
    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      default: "Low",
      index: true,
    },

    // Optional automatic expiry
    expiresAt: {
      type: Date,
      default: null,
    },

    // Soft deletion
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Automatically remove expired notifications
notificationSchema.index(
  { expiresAt: 1 },
  {
    expireAfterSeconds: 0,
    partialFilterExpression: {
      expiresAt: { $ne: null },
    },
  }
);

module.exports =
  mongoose.models.Notification ||
  mongoose.model("Notification", notificationSchema);