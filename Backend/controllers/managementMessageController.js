const pagination = require("../utils/pagination");
const { emitPersonalEvent } = require("../utils/liveEvents");
const ManagementMessage = require("../models/ManagementMessage");
const User = require("../models/User");
const Complaint = require("../models/complaint");

// ============================================================
// HELPERS
// ============================================================

function getUserId(req) {
  return req.user?.id || req.user?.userId;
}

// ============================================================
// GET NORMAL ADMINS
// Management Admin uses this when selecting a recipient
// ============================================================

exports.getAdmins = async (req, res) => {
  try {
    const admins = await User.find({
      role: "Admin",
      isDeleted: false,
      isActive: true,
    })
      .select("_id name email adminLevel phone")
      .sort({ name: 1 })
      .lean();

    return res.json(admins);
  } catch (err) {
    console.error("getAdmins error:", err);

    return res.status(500).json({
      message: "Failed to fetch Admins",
    });
  }
};

// ============================================================
// SEND MESSAGE
// Management Admin -> Normal Admin
// ============================================================

exports.sendMessage = async (req, res) => {
  try {
    const senderId = getUserId(req);

    const {
      recipientId,
      subject,
      message,
      messageType,
      priority,
      ticketId,
    } = req.body;

    if (!recipientId || !subject || !message) {
      return res.status(400).json({
        message:
          "Recipient, subject and message are required",
      });
    }

    const recipient = await User.findOne({
      _id: recipientId,
      role: "Admin",
      isDeleted: false,
      isActive: true,
    });

    if (!recipient) {
      return res.status(404).json({
        message: "Admin recipient not found",
      });
    }

    let ticket = null;

    if (ticketId) {
      ticket = await Complaint.findOne({
        _id: ticketId,
        isDeleted: { $ne: true },
      }).select("_id ticketNumber title");

      if (!ticket) {
        return res.status(404).json({
          message: "Linked ticket not found",
        });
      }
    }

    const newMessage = await ManagementMessage.create({
      sender: senderId,
      senderRole: "ManagementAdmin",

      recipient: recipient._id,
      recipientRole: "Admin",

      subject: String(subject).trim(),
      message: String(message).trim(),

      messageType: messageType || "Instruction",
      priority: priority || "Normal",

      ticket: ticket ? ticket._id : null,

      isRead: false,
      acknowledged: false,
    });

    const populatedMessage =
      await ManagementMessage.findById(newMessage._id)
        .populate(
          "sender",
          "name email role adminLevel"
        )
        .populate(
          "recipient",
          "name email role adminLevel"
        )
        .populate(
          "ticket",
          "ticketNumber title status priority"
        )
        .lean();

    // ========================================================
    // REAL-TIME NOTIFICATION
    // ========================================================

    const io = req.app.get("io");

    if (io) {
      // Personal Admin room
      await emitPersonalEvent(io, recipient._id, "managementMessageReceived", populatedMessage);

      // Management Admin sender gets confirmation
      await emitPersonalEvent(io, senderId, "managementMessageSent", populatedMessage);
    }

    return res.status(201).json({
      message: "Message sent successfully",
      data: populatedMessage,
    });
  } catch (err) {
    console.error("sendMessage error:", err);

    return res.status(500).json({
      message: "Failed to send message",
    });
  }
};

// ============================================================
// MANAGEMENT ADMIN - SENT MESSAGES
// ============================================================

exports.getSentMessages = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { limit, skip } = pagination(req.query, 25);

    const messages = await ManagementMessage.find({
      sender: userId,
      senderRole: "ManagementAdmin",
    })
      .populate(
        "recipient",
        "name email role adminLevel"
      )
      .populate(
        "ticket",
        "ticketNumber title status priority"
      )
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit + 1)
      .lean();

    return res.json({
      messages: messages.slice(0, limit),
      hasMore: messages.length > limit,
      count: messages.length,
    });
  } catch (err) {
    console.error("getSentMessages error:", err);

    return res.status(500).json({
      message: "Failed to load sent messages",
    });
  }
};

// ============================================================
// ADMIN - INBOX
// ============================================================

exports.getInbox = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { limit, skip } = pagination(req.query, 25);

    const messages = await ManagementMessage.find({
      recipient: userId,
      recipientRole: "Admin",
    })
      .populate(
        "sender",
        "name email role adminLevel"
      )
      .populate(
        "ticket",
        "ticketNumber title status priority"
      )
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit + 1)
      .lean();

    return res.json({
      messages: messages.slice(0, limit),
      hasMore: messages.length > limit,
      count: messages.length,
    });
  } catch (err) {
    console.error("getInbox error:", err);

    return res.status(500).json({
      message: "Failed to load inbox",
    });
  }
};

// ============================================================
// UNREAD COUNT
// ============================================================

exports.getUnreadCount = async (req, res) => {
  try {
    const userId = getUserId(req);

    const count = await ManagementMessage.countDocuments({
      recipient: userId,
      recipientRole: "Admin",
      isRead: false,
    });

    return res.json({
      count,
    });
  } catch (err) {
    console.error("getUnreadCount error:", err);

    return res.status(500).json({
      message: "Failed to load unread count",
    });
  }
};

// ============================================================
// GET SINGLE MESSAGE
// ============================================================

exports.getMessage = async (req, res) => {
  try {
    const userId = getUserId(req);

    const message = await ManagementMessage.findById(
      req.params.id
    )
      .populate(
        "sender",
        "name email role adminLevel"
      )
      .populate(
        "recipient",
        "name email role adminLevel"
      )
      .populate(
        "ticket",
        "ticketNumber title status priority department"
      )
      .lean();

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    const isSender =
      String(message.sender?._id) === String(userId);

    const isRecipient =
      String(message.recipient?._id) === String(userId);

    if (!isSender && !isRecipient) {
      return res.status(403).json({
        message: "You are not allowed to view this message",
      });
    }

    return res.json(message);
  } catch (err) {
    console.error("getMessage error:", err);

    return res.status(500).json({
      message: "Failed to load message",
    });
  }
};

// ============================================================
// MARK AS READ
// ============================================================

exports.markAsRead = async (req, res) => {
  try {
    const userId = getUserId(req);

    const message = await ManagementMessage.findOne({
      _id: req.params.id,
      recipient: userId,
      recipientRole: "Admin",
    });

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    message.isRead = true;
    message.readAt = new Date();

    await message.save();

    return res.json({
      message: "Message marked as read",
      data: message,
    });
  } catch (err) {
    console.error("markAsRead error:", err);

    return res.status(500).json({
      message: "Failed to mark message as read",
    });
  }
};

// ============================================================
// ACKNOWLEDGE MESSAGE
// ============================================================

exports.acknowledgeMessage = async (req, res) => {
  try {
    const userId = getUserId(req);

    const message = await ManagementMessage.findOne({
      _id: req.params.id,
      recipient: userId,
      recipientRole: "Admin",
    });

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    message.isRead = true;
    message.readAt = message.readAt || new Date();

    message.acknowledged = true;
    message.acknowledgedAt = new Date();
    message.acknowledgedBy = userId;

    await message.save();

    const populatedMessage =
      await ManagementMessage.findById(message._id)
        .populate(
          "sender",
          "name email role adminLevel"
        )
        .populate(
          "recipient",
          "name email role adminLevel"
        )
        .populate(
          "ticket",
          "ticketNumber title status priority"
        )
        .lean();

    const io = req.app.get("io");

    if (io) {
      await emitPersonalEvent(io, message.sender, "managementMessageAcknowledged", populatedMessage);
    }

    return res.json({
      message: "Message acknowledged",
      data: populatedMessage,
    });
  } catch (err) {
    console.error(
      "acknowledgeMessage error:",
      err
    );

    return res.status(500).json({
      message: "Failed to acknowledge message",
    });
  }
};

// ============================================================
// REPLY
// Admin -> Management Admin
// ============================================================

exports.replyToMessage = async (req, res) => {
  try {
    const senderId = getUserId(req);

    const {
      message,
      subject,
    } = req.body;

    if (!message) {
      return res.status(400).json({
        message: "Reply message is required",
      });
    }

    const originalMessage =
      await ManagementMessage.findOne({
        _id: req.params.id,
      });

    if (!originalMessage) {
      return res.status(404).json({
        message: "Original message not found",
      });
    }

    if (
      String(originalMessage.recipient) !==
      String(senderId)
    ) {
      return res.status(403).json({
        message:
          "You are not allowed to reply to this message",
      });
    }

    const reply = await ManagementMessage.create({
      sender: senderId,
      senderRole: "Admin",

      recipient: originalMessage.sender,
      recipientRole: "ManagementAdmin",

      subject:
        subject ||
        `Re: ${originalMessage.subject}`,

      message: String(message).trim(),

      messageType: "Feedback",
      priority: originalMessage.priority,

      ticket: originalMessage.ticket || null,

      parentMessage: originalMessage._id,

      isRead: false,
      acknowledged: false,
    });

    const populatedReply =
      await ManagementMessage.findById(reply._id)
        .populate(
          "sender",
          "name email role adminLevel"
        )
        .populate(
          "recipient",
          "name email role adminLevel"
        )
        .populate(
          "ticket",
          "ticketNumber title status priority"
        )
        .populate(
          "parentMessage",
          "subject message"
        )
        .lean();

    const io = req.app.get("io");

    if (io) {
      await emitPersonalEvent(io, originalMessage.sender, "managementMessageReply", populatedReply);
    }

    return res.status(201).json({
      message: "Reply sent successfully",
      data: populatedReply,
    });
  } catch (err) {
    console.error("replyToMessage error:", err);

    return res.status(500).json({
      message: "Failed to send reply",
    });
  }
};

// ============================================================
// MANAGEMENT ADMIN - CONVERSATION
// ============================================================

exports.getConversation = async (req, res) => {
  try {
    const userId = getUserId(req);

    const rootMessage =
      await ManagementMessage.findById(
        req.params.id
      );

    if (!rootMessage) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    const isParticipant =
      String(rootMessage.sender) === String(userId) ||
      String(rootMessage.recipient) === String(userId);

    if (!isParticipant) {
      return res.status(403).json({
        message: "Access denied",
      });
    }

    const messages =
      await ManagementMessage.find({
        $or: [
          { _id: rootMessage._id },
          { parentMessage: rootMessage._id },
        ],
      })
        .populate(
          "sender",
          "name email role adminLevel"
        )
        .populate(
          "recipient",
          "name email role adminLevel"
        )
        .sort({ createdAt: 1 })
        .lean();

    return res.json({
      messages,
      count: messages.length,
    });
  } catch (err) {
    console.error(
      "getConversation error:",
      err
    );

    return res.status(500).json({
      message: "Failed to load conversation",
    });
  }
};