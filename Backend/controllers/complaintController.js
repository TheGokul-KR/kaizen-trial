const pagination = require("../utils/pagination");
const mongoose = require("mongoose");

const Complaint = require("../models/complaint");
const User = require("../models/User");
const { canReadTicket, hodTicketFilter, sameDepartment } = require("../utils/ticketAccess");
const { emitTicketEvent } = require("../utils/liveEvents");
const { presentTicket } = require("../utils/ticketMedia");
const { assignableStatuses, resolutionUploadStatuses } = require("../utils/ticketWorkflow");
const { withTechnicianWorkload } = require("../utils/technicianWorkload");
const { notifyTicketAction } = require("../utils/ticketNotifications");
const { repairPhotoSlots } = require("../utils/evidenceLimits");
// =======================================================
// HELPERS
// =======================================================

const getUserId = (req) =>
  req.user?.id || req.user?.userId;

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

const getCurrentUser = async (req) => {
  const userId = getUserId(req);

  if (!userId || !isValidObjectId(userId)) {
    return null;
  }

  return User.findOne({
    _id: userId,
    isDeleted: { $ne: true },
  });
};

const addTimelineEvent = (
  ticket,
  user,
  action,
  description
) => {
  ticket.timeline.push({
    action,
    description,
    performedBy: user?._id || null,
    performedByName: user?.name || "System",
    performedByRole: user?.role || "System",
    createdAt: new Date(),
  });
};

const emitTicketUpdate = (req, event, ticket, previousTechnician, previousStatus) => {
  void emitTicketEvent(req.app.get("io"), event, ticket, previousTechnician, previousStatus)
    .catch(error => console.error("Ticket update delivery failed:", error.message));
};

const parseObject = (value, fallback = {}) => {
  if (!value) return fallback;

  if (typeof value === "object") {
    return value;
  }

  try {
    const parsed = JSON.parse(value);

    return parsed && typeof parsed === "object"
      ? parsed
      : fallback;
  } catch {
    return fallback;
  }
};

const parseBoolean = (value) => {
  if (value === true || value === "true") {
    return true;
  }

  return false;
};

const createAttachmentObject = (file) => {
  if (!file) {
    return null;
  }

  let url = "";

  // Cloud/storage URL
  if (file.location) {
    url = String(file.location);
  } else if (file.url) {
    url = String(file.url);
  } else if (file.secure_url) {
    url = String(file.secure_url);
  }

  // Local Multer upload
  // Always convert the uploaded filename
  // into a browser-accessible /uploads URL.
  if (!url && file.filename) {
    url = `/uploads/${String(file.filename)
      .replace(/\\/g, "/")
      .split("/")
      .pop()}`;
  }

  // Fallback if only a filesystem path exists
  if (!url && file.path) {
    const filename = String(file.path)
      .replace(/\\/g, "/")
      .split("/")
      .pop();

    if (filename) {
      url = `/uploads/${filename}`;
    }
  }

  return {
    url,

    publicId:
      file.filename ||
      file.public_id ||
      file.publicId ||
      "",

    originalName:
      file.originalname ||
      file.originalName ||
      "",

    resourceType:
      file.mimetype?.startsWith("video/")
        ? "video"
        : file.mimetype?.startsWith("image/")
        ? "image"
        : "document",

    mimeType:
      file.mimetype || "",

    size:
      file.size || 0,

    uploadedAt: new Date(),
  };
};

const getUploadedAttachments = (files) => {
  if (!Array.isArray(files)) {
    return [];
  }

  return files
    .map(createAttachmentObject)
    .filter((file) => file.url);
};

const generateTicketNumber = () => {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(
    now.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    now.getDate()
  ).padStart(2, "0");

  const hours = String(
    now.getHours()
  ).padStart(2, "0");

  const minutes = String(
    now.getMinutes()
  ).padStart(2, "0");

  const seconds = String(
    now.getSeconds()
  ).padStart(2, "0");

  const random = Math.floor(
    1000 + Math.random() * 9000
  );

  return `IIET-ENG-${year}${month}${day}-${hours}${minutes}${seconds}-${random}`;
};

const normalizeDepartment = (value) =>
  String(value || "")
    .trim()
    .toLowerCase();

const isAdmin = (user) =>
  user?.role === "Admin";

const isHOD = (user) =>
  user?.role === "HOD";

const isTechnician = (user) =>
  user?.role === "Technician";

// =======================================================
// CREATE TICKET
// =======================================================

function findHodSubmission(req) {
  return Complaint.findOne({ createdBy: req.user.id, submissionKey: req.submissionKey });
}

function readSubmissionKey(value) {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value || "")) {
    return value.toLowerCase();
  }
}

function sendExistingSubmission(req, res, ticket) {
  if (ticket.isDeleted || !canReadTicket(ticket, req.user)) {
    return res.status(409).json({ message: "This complaint was already submitted and has since been archived." });
  }
  return res.json({ success: true, message: "Ticket already submitted", ticket: presentTicket(req, ticket) });
}

exports.resumeComplaintSubmission = async (req, res, next) => {
  const key = req.get("X-Kaizen-Submission");
  if (!key) return next();
  req.submissionKey = readSubmissionKey(key);
  if (!req.submissionKey) {
    return res.status(400).json({ message: "This complaint draft has an invalid submission reference." });
  }
  await Complaint.init();
  const existing = await findHodSubmission(req);
  if (existing) return sendExistingSubmission(req, res, existing);
  next();
};

exports.getComplaintSubmission = async (req, res) => {
  req.submissionKey = readSubmissionKey(req.params.key);
  if (!req.submissionKey) return res.sendStatus(400);
  const existing = await findHodSubmission(req);
  if (!existing) return res.sendStatus(404);
  return sendExistingSubmission(req, res, existing);
};

exports.createComplaint = async (req, res) => {
  try {
    const user = await getCurrentUser(req);

    if (!user) {
      return res.status(401).json({
        message: "Authenticated user not found",
      });
    }

    if (!isHOD(user)) {
      return res.status(403).json({
        message:
          "Only HOD users can create official tickets",
      });
    }

    const {
      title,
      complaintText,
      category,
      subCategory,
      priority,
      department,
      reportSource,
      reportSourceName,
      reportSourceRemarks,
      studentDetails,
      issueType,
      location,
      classroom,
      slaDueAt,
    } = req.body;

    // ---------------------------------------------------
    // BASIC VALIDATION
    // ---------------------------------------------------

    if (!title?.trim()) {
      return res.status(400).json({
        message: "Ticket title is required",
      });
    }

    if (!complaintText?.trim()) {
      return res.status(400).json({
        message: "Issue description is required",
      });
    }

    if (!category?.trim()) {
      return res.status(400).json({
        message: "Category is required",
      });
    }

    if (!issueType) {
      return res.status(400).json({
        message: "Issue type is required",
      });
    }

    // ---------------------------------------------------
    // DEPARTMENT
    // ---------------------------------------------------

    const hodDepartment =
      normalizeDepartment(user.department);

    if (!hodDepartment) {
      return res.status(403).json({
        message:
          "HOD department is not configured",
      });
    }

    if (
      department &&
      normalizeDepartment(department) !==
        hodDepartment
    ) {
      return res.status(403).json({
        message:
          "HOD can only create tickets for their own department",
      });
    }

    // ---------------------------------------------------
    // LOCATION
    // ---------------------------------------------------

    const parsedLocation =
      parseObject(location);

    if (
      !parsedLocation.floor ||
      !parsedLocation.area
    ) {
      return res.status(400).json({
        message:
          "Floor and exact area/location are required",
      });
    }

    // ---------------------------------------------------
    // CLASSROOM
    // ---------------------------------------------------

    const parsedClassroom =
      parseObject(classroom);

    if (
      issueType === "Classroom" &&
      !parsedClassroom.className?.trim()
    ) {
      return res.status(400).json({
        message:
          "Classroom name/number is required for classroom issues",
      });
    }

    // ---------------------------------------------------
    // STUDENT DETAILS
    // ---------------------------------------------------

    const parsedStudentDetails =
      parseObject(studentDetails);

    parsedStudentDetails.provided =
      parseBoolean(
        parsedStudentDetails.provided
      ) ||
      Boolean(parsedStudentDetails.name) ||
      Boolean(
        parsedStudentDetails.registerNumber
      );

    // ---------------------------------------------------
    // ATTACHMENTS
    // ---------------------------------------------------

    const attachments =
      getUploadedAttachments(req.files);

    // ---------------------------------------------------
    // CREATE TICKET
    // ---------------------------------------------------

    const ticket = new Complaint({
      ticketNumber: generateTicketNumber(),
      submissionKey: req.submissionKey,

      title: title.trim(),

      complaintText:
        complaintText.trim(),

      category:
        category.trim().toLowerCase(),

      subCategory:
        subCategory?.trim().toLowerCase() ||
        "",

      priority:
        priority || "Medium",

      department:
        hodDepartment,

      createdBy:
        user._id,

      createdByName:
        user.name,

      createdByRole:
        "HOD",

      reportSource:
        reportSource || "Other",

      reportSourceName:
        reportSourceName?.trim() || "",

      reportSourceRemarks:
        reportSourceRemarks?.trim() || "",

      studentDetails:
        parsedStudentDetails,

      issueType,

      location: {
        floor:
          String(parsedLocation.floor).trim(),

        area:
          String(parsedLocation.area).trim(),

        roomName:
          parsedLocation.roomName || "",

        roomNumber:
          parsedLocation.roomNumber || "",

        locationRemarks:
          parsedLocation.locationRemarks || "",
      },

      classroom: {
        className:
          parsedClassroom.className || "",

        department:
          normalizeDepartment(
            parsedClassroom.department ||
              hodDepartment
          ),
      },

      attachments,

status: "Admin Review",

hodVerified: true,

hodVerifiedAt: new Date(),

hodRemark: "",

      slaDueAt:
        slaDueAt
          ? new Date(slaDueAt)
          : null,
    });

    // ---------------------------------------------------
    // AUDIT TIMELINE
    // ---------------------------------------------------

addTimelineEvent(
  ticket,
  user,
  "TICKET_CREATED",
  `Ticket inspected and submitted by HOD ${user.name}`
);

addTimelineEvent(
  ticket,
  user,
  "ADMIN_REVIEW_REQUIRED",
  "Ticket submitted to Administration for review and approval"
);

    await ticket.save();
    req.attachmentsSaved = true;
    notifyTicketAction("submitted", ticket, user._id);

    emitTicketUpdate(
      req,
      "newTicket",
      ticket
    );

    return res.status(201).json({
      success: true,
      message:
        "Ticket created successfully",
      ticket: presentTicket(req, ticket),
    });
  } catch (err) {
    if (err.code === 11000 && req.submissionKey && err.keyPattern?.submissionKey) {
      const existing = await findHodSubmission(req);
      if (existing) return sendExistingSubmission(req, res, existing);
    }
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: "Check the complaint details and try submitting again." });
    }
    console.error("CREATE TICKET ERROR:", err.name, err.code);
    return res.status(500).json({ message: "Unable to create ticket. Your draft is still available." });
  }
};

// =======================================================
// GET ALL TICKETS
// =======================================================

exports.getAllComplaints = async (
  req,
  res
) => {
  try {
    const user =
      await getCurrentUser(req);

    if (!user) {
      return res.status(401).json({
        message:
          "Authenticated user not found",
      });
    }

    let filter = {
      isDeleted: {
        $ne: true,
      },
    };

    // HOD sees only own tickets
    if (isHOD(user)) {
      filter.department =
        user.department;

      filter.createdBy =
        user._id;
    }

    // Only Admin and HOD allowed
    else if (!isAdmin(user)) {
      return res.status(403).json({
        message: "Unauthorized",
      });
    }

    const {
      status,
      priority,
      department,
      issueType,
      floor,
      search,
    } = req.query;

    if (typeof status === "string" && status) filter.status = status;
    if (typeof priority === "string" && priority) filter.priority = priority;
    if (typeof department === "string" && department) filter.department = normalizeDepartment(department);
    if (typeof issueType === "string" && issueType) filter.issueType = issueType;
    if (typeof floor === "string" && floor) filter["location.floor"] = floor;

    const { overdue, attention, sort, from, to } = req.query;
    const terminal = ["Completed", "Closed", "Cancelled", "Resolved"];
    const overdueBefore = new Date();
    const overdueQuery = { $or: [{ isOverdue: true }, { slaDueAt: { $lt: overdueBefore } }] };
    const startDate = typeof from === "string" && new Date(from);
    const endDate = typeof to === "string" && new Date(to);
    if (Number.isFinite(startDate?.getTime?.())) filter.createdAt = { $gte: startDate };
    if (Number.isFinite(endDate?.getTime?.())) filter.createdAt = { ...filter.createdAt, $lte: endDate };
    if (overdue === "true") {
      filter.$and = [{ status: { $nin: terminal }, ...overdueQuery }];
    }
    if (attention === "true") {
      filter.$and = [...(filter.$and || []), {
        status: { $nin: terminal },
        $or: [
          { status: { $in: ["Admin Review", "Ready for Assignment", "Resolution Submitted", "Resolution Rejected", "Returned to HOD"] } },
          { priority: { $in: ["Critical", "High"] } },
          overdueQuery,
        ],
      }];
    }

    if (typeof search === "string" && search.trim()) {
      const safeSearch = [...search.trim().slice(0, 120)].map(char =>
        "\\^$.*+?()[]{}|".includes(char) ? "\\" + char : char
      ).join("");

      filter.$or = [
        "ticketNumber", "title", "complaintText", "category", "subCategory", "issueType",
        "department", "createdByName", "reportSource", "reportSourceName", "studentDetails.name",
        "studentDetails.registerNumber", "location.floor", "location.area", "location.roomName",
        "location.roomNumber", "location.locationRemarks", "classroom.className", "technicianNameSnapshot",
      ].map(field => ({ [field]: { $regex: safeSearch, $options: "i" } }));
    }

    const { limit, skip } = pagination(req.query);

    const direction = sort === "oldest" ? 1 : -1;
    let orderedIds;
    if (sort === "priority" || sort === "overdue") {
      const rank = sort === "priority"
        ? { $indexOfArray: [["Low", "Medium", "High", "Critical"], "$priority"] }
        : { $cond: [{ $and: [
            { $not: [{ $in: ["$status", terminal] }] },
            { $or: [
              { $eq: ["$isOverdue", true] },
              { $and: [{ $ne: [{ $ifNull: ["$slaDueAt", null] }, null] }, { $lt: ["$slaDueAt", overdueBefore] }] },
            ] },
          ] }, 1, 0] };
      const rows = await Complaint.aggregate([
        { $match: filter },
        { $addFields: { rank } },
        { $sort: { rank: -1, createdAt: -1, _id: -1 } },
        { $skip: skip },
        { $limit: limit },
        { $project: { _id: 1 } },
      ]);
      orderedIds = rows.map(row => row._id);
    }

    let query = Complaint.find(orderedIds ? { ...filter, _id: { $in: orderedIds } } : filter);
    if (!orderedIds) query = query.sort({ createdAt: direction, _id: direction }).skip(skip).limit(limit);
    const tickets =
      await query
        .populate(
          "createdBy",
          "name email role department"
        )
        .populate(
          "assignedTechnician",
          "name email techId skills availabilityStatus activeJobCount phone"
        )
        .populate(
          "adminVerifiedBy",
          "name email role adminLevel"
        )
        .populate(
          "resolutionVerifiedBy",
          "name email role adminLevel"
        )
        .select("-attachments -resolutionAttachments -repairImages -timeline -technicianHistory")
        .lean();

    res.set("X-Total-Count", String(await Complaint.countDocuments(filter)));
    if (orderedIds) {
      const ticketsById = new Map(tickets.map(ticket => [String(ticket._id), ticket]));
      return res.json(orderedIds.map(id => ticketsById.get(String(id))).filter(Boolean));
    }
    return res.json(tickets);
  } catch (err) {
    console.error(
      "GET ALL TICKETS ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to fetch tickets",
    });
  }
};

// =======================================================
// GET SINGLE TICKET
// =======================================================

exports.getComplaintById = async (
  req,
  res
) => {
  try {
    const user =
      await getCurrentUser(req);

    if (!user) {
      return res.status(401).json({
        message:
          "Authenticated user not found",
      });
    }

    if (
      !isValidObjectId(req.params.id)
    ) {
      return res.status(400).json({
        message:
          "Invalid ticket ID",
      });
    }

    const ticket =
      await Complaint.findOne({
        _id: req.params.id,
        isDeleted: {
          $ne: true,
        },
      })
        .populate(
          "createdBy",
          "name email role department"
        )
        .populate(
          "assignedTechnician",
          "name email techId skills availabilityStatus activeJobCount phone"
        )
        .populate(
          "adminVerifiedBy",
          "name email role adminLevel"
        )
        .populate(
          "resolutionVerifiedBy",
          "name email role adminLevel"
        )
        .lean();

    if (!ticket) {
      return res.status(404).json({
        message: "Ticket not found",
      });
    }

    if (!canReadTicket(ticket, { ...req.user, id: user._id })) {
      return res.status(403).json({ message: "You cannot access this ticket" });
    }

    return res.json(presentTicket(req, ticket));
  } catch (err) {
    console.error(
      "GET TICKET ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to fetch ticket",
    });
  }
};

// =======================================================
// GET HOD TICKETS
// =======================================================

exports.getMyComplaints = async (
  req,
  res
) => {
  try {
    const user =
      await getCurrentUser(req);

    if (!user || !isHOD(user)) {
      return res.status(403).json({
        message:
          "Only HOD users can access this view",
      });
    }

    const tickets =
      await Complaint.find({
        ...hodTicketFilter(user),
        isDeleted: {
          $ne: true,
        },
      })
        .populate(
          "assignedTechnician",
          "name techId skills availabilityStatus activeJobCount"
        )
        .sort({
          createdAt: -1,
        })
        .lean();

    return res.json(tickets.map(ticket => presentTicket(req, ticket)));
  } catch (err) {
    console.error(
      "GET HOD TICKETS ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to fetch HOD tickets",
    });
  }
};

// =======================================================
// HOD EDIT TICKET
// =======================================================

exports.editComplaint = async (
  req,
  res
) => {
  try {
    const user =
      await getCurrentUser(req);

    if (!user || !isHOD(user)) {
      return res.status(403).json({
        message:
          "Only HOD users can edit tickets",
      });
    }

    if (
      !isValidObjectId(req.params.id)
    ) {
      return res.status(400).json({
        message:
          "Invalid ticket ID",
      });
    }

    const ticket =
      await Complaint.findOne({
        _id: req.params.id,
        isDeleted: {
          $ne: true,
        },
      });

    if (!ticket) {
      return res.status(404).json({
        message:
          "Ticket not found",
      });
    }

    if (!sameDepartment(ticket, user)) {
      return res.status(403).json({ message: "You can only edit tickets from your department" });
    }

if (
  ![
    "HOD Review",
    "Admin Review",
    "Returned to HOD",
  ].includes(ticket.status)
) {
      return res.status(400).json({
        message:
          "This ticket can no longer be edited",
      });
    }

    const {
      title,
      complaintText,
      category,
      subCategory,
      priority,
      reportSource,
      reportSourceName,
      reportSourceRemarks,
      studentDetails,
      issueType,
      location,
      classroom,
      slaDueAt,
      hodRemark,
    } = req.body;

    const changedFields = [];

    // ---------------------------------------------------
    // BASIC FIELDS
    // ---------------------------------------------------

    if (title !== undefined) {
      if (!String(title).trim()) {
        return res.status(400).json({
          message:
            "Ticket title cannot be empty",
        });
      }

      ticket.title =
        String(title).trim();

      changedFields.push("title");
    }

    if (complaintText !== undefined) {
      if (!String(complaintText).trim()) {
        return res.status(400).json({
          message:
            "Issue description cannot be empty",
        });
      }

      ticket.complaintText =
        String(complaintText).trim();

      changedFields.push(
        "complaintText"
      );
    }

    if (category !== undefined) {
      if (!String(category).trim()) {
        return res.status(400).json({
          message:
            "Category cannot be empty",
        });
      }

      ticket.category =
        String(category)
          .trim()
          .toLowerCase();

      changedFields.push(
        "category"
      );
    }

    if (subCategory !== undefined) {
      ticket.subCategory =
        String(subCategory)
          .trim()
          .toLowerCase();

      changedFields.push(
        "subCategory"
      );
    }

    if (priority !== undefined) {
      ticket.priority =
        priority;

      changedFields.push(
        "priority"
      );
    }

    // ---------------------------------------------------
    // REPORT SOURCE
    // ---------------------------------------------------

    if (reportSource !== undefined) {
      ticket.reportSource =
        reportSource;

      changedFields.push(
        "reportSource"
      );
    }

    if (reportSourceName !== undefined) {
      ticket.reportSourceName =
        String(reportSourceName).trim();

      changedFields.push(
        "reportSourceName"
      );
    }

    if (reportSourceRemarks !== undefined) {
      ticket.reportSourceRemarks =
        String(
          reportSourceRemarks
        ).trim();

      changedFields.push(
        "reportSourceRemarks"
      );
    }

    // ---------------------------------------------------
    // STUDENT DETAILS
    // ---------------------------------------------------

    if (studentDetails !== undefined) {
      const parsedStudentDetails =
        parseObject(
          studentDetails
        );

      parsedStudentDetails.provided =
        parseBoolean(
          parsedStudentDetails.provided
        ) ||
        Boolean(
          parsedStudentDetails.name
        ) ||
        Boolean(
          parsedStudentDetails.registerNumber
        );

      ticket.studentDetails =
        parsedStudentDetails;

      changedFields.push(
        "studentDetails"
      );
    }

    // ---------------------------------------------------
    // ISSUE TYPE
    // ---------------------------------------------------

    if (issueType !== undefined) {
      ticket.issueType =
        issueType;

      changedFields.push(
        "issueType"
      );
    }

    // ---------------------------------------------------
    // LOCATION
    // ---------------------------------------------------

    if (location !== undefined) {
      const parsedLocation =
        parseObject(location);

      if (
        !parsedLocation.floor ||
        !parsedLocation.area
      ) {
        return res.status(400).json({
          message:
            "Floor and exact area/location are required",
        });
      }

      ticket.location = {
        floor:
          String(
            parsedLocation.floor
          ).trim(),

        area:
          String(
            parsedLocation.area
          ).trim(),

        roomName:
          parsedLocation.roomName || "",

        roomNumber:
          parsedLocation.roomNumber || "",

        locationRemarks:
          parsedLocation.locationRemarks ||
          "",
      };

      changedFields.push(
        "location"
      );
    }

    // ---------------------------------------------------
    // CLASSROOM
    // ---------------------------------------------------

    if (classroom !== undefined) {
      ticket.classroom =
        parseObject(classroom);

      changedFields.push(
        "classroom"
      );
    }

    if (
      ticket.issueType === "Classroom" &&
      !ticket.classroom?.className
    ) {
      return res.status(400).json({
        message:
          "Classroom name/number is required",
      });
    }

    // ---------------------------------------------------
    // SLA
    // ---------------------------------------------------

    if (slaDueAt !== undefined) {
      ticket.slaDueAt =
        slaDueAt
          ? new Date(slaDueAt)
          : null;

      changedFields.push(
        "slaDueAt"
      );
    }

    if (hodRemark !== undefined) {
      ticket.hodRemark =
        String(hodRemark).trim();

      changedFields.push(
        "hodRemark"
      );
    }

    if (
      changedFields.length === 0
    ) {
      return res.status(400).json({
        message:
          "No editable fields were provided",
      });
    }

    // Once HOD corrects a returned ticket,
    // send it back to Admin Review.
    const resubmitted = ticket.status === "Returned to HOD";
    if (resubmitted) {
      ticket.status =
        "Admin Review";

      ticket.returnedToHod =
        false;

      addTimelineEvent(
        ticket,
        user,
        "TICKET_RESUBMITTED",
        "HOD corrected the ticket and resubmitted it for administrative review"
      );
    }

    addTimelineEvent(
      ticket,
      user,
      "TICKET_EDITED",
      `HOD updated: ${changedFields.join(
        ", "
      )}`
    );

await ticket.save();
if (resubmitted) notifyTicketAction("resubmitted", ticket, user._id);

// Preserve existing Socket.IO updates.
emitTicketUpdate(
  req,
  "complaintUpdated",
  ticket
);



return res.json(presentTicket(req, ticket));
  } catch (err) {
    console.error(
      "EDIT TICKET ERROR:",
      err
    );

    return res.status(500).json({
      message:
        err.message ||
        "Unable to edit ticket",
    });
  }
};

// =======================================================
// ADMIN VERIFY TICKET
// =======================================================

exports.verifyComplaint = async (
  req,
  res
) => {
  try {
    const user =
      await getCurrentUser(req);

    if (!user || !isAdmin(user)) {
      return res.status(403).json({
        message:
          "Only administration can verify tickets",
      });
    }

    const ticket =
      await Complaint.findOne({
        _id: req.params.id,
        isDeleted: {
          $ne: true,
        },
      });

    if (!ticket) {
      return res.status(404).json({
        message:
          "Ticket not found",
      });
    }

    if (
      ![
        "Admin Review",
        "Verified",
      ].includes(ticket.status)
    ) {
      return res.status(400).json({
        message:
          "Ticket is not awaiting administrative verification",
      });
    }

    ticket.adminVerified =
      true;

    ticket.adminVerifiedBy =
      user._id;

    ticket.adminVerifiedByName =
      user.name;

    ticket.adminVerifiedAt =
      new Date();

    ticket.returnedToHod =
      false;

    ticket.status =
      "Ready for Assignment";

    addTimelineEvent(
      ticket,
      user,
      "TICKET_VERIFIED",
      `Ticket verified by ${user.name}${
        user.adminLevel
          ? ` (${user.adminLevel})`
          : ""
      }`
    );

    addTimelineEvent(
      ticket,
      user,
      "READY_FOR_ASSIGNMENT",
      "Ticket is ready for technician assignment"
    );

    await ticket.save();
    notifyTicketAction("verified", ticket, user._id);

    emitTicketUpdate(
      req,
      "complaintUpdated",
      ticket
    );

    return res.json(presentTicket(req, ticket));
  } catch (err) {
    console.error(
      "VERIFY TICKET ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to verify ticket",
    });
  }
};

// =======================================================
// RETURN TICKET TO HOD
// =======================================================

exports.returnComplaintToHOD = async (
  req,
  res
) => {
  try {
    const user =
      await getCurrentUser(req);

    if (!user || !isAdmin(user)) {
      return res.status(403).json({
        message:
          "Only administration can return tickets",
      });
    }

    const { reason } =
      req.body;

    if (
      !reason ||
      reason.trim().length < 5
    ) {
      return res.status(400).json({
        message:
          "A clear return reason is required",
      });
    }

    const ticket =
      await Complaint.findOne({
        _id: req.params.id,
        isDeleted: {
          $ne: true,
        },
      });

    if (!ticket) {
      return res.status(404).json({
        message:
          "Ticket not found",
      });
    }

    const alreadyReturned = ticket.status === "Returned to HOD";
    ticket.status =
      "Returned to HOD";

    ticket.returnedToHod =
      true;

    ticket.returnReason =
      reason.trim();

    ticket.returnedBy =
      user._id;

    ticket.returnedAt =
      new Date();

    addTimelineEvent(
      ticket,
      user,
      "RETURNED_TO_HOD",
      `Ticket returned to HOD: ${reason.trim()}`
    );

    await ticket.save();
    if (!alreadyReturned) notifyTicketAction("returned", ticket, user._id);

    emitTicketUpdate(
      req,
      "ticketReturned",
      ticket
    );

    return res.json(presentTicket(req, ticket));
  } catch (err) {
    console.error(
      "RETURN TICKET ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to return ticket to HOD",
    });
  }
};

// =======================================================
// ADMIN REMARK
// =======================================================

exports.saveAdminRemark = async (
  req,
  res
) => {
  try {
    const user =
      await getCurrentUser(req);

    if (!user || !isAdmin(user)) {
      return res.status(403).json({
        message:
          "Only administration can add remarks",
      });
    }

    const { remark } =
      req.body;

    if (!remark?.trim()) {
      return res.status(400).json({
        message:
          "Remark is required",
      });
    }

    const ticket =
      await Complaint.findOne({
        _id: req.params.id,
        isDeleted: {
          $ne: true,
        },
      });

    if (!ticket) {
      return res.status(404).json({
        message:
          "Ticket not found",
      });
    }

    ticket.adminRemark =
      remark.trim();

    addTimelineEvent(
      ticket,
      user,
      "ADMIN_REMARK",
      remark.trim()
    );

    await ticket.save();

    emitTicketUpdate(
      req,
      "complaintUpdated",
      ticket
    );

    return res.json(presentTicket(req, ticket));
  } catch (err) {
    console.error(
      "ADMIN REMARK ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to save remark",
    });
  }
};

// =======================================================
// TECHNICIAN SUGGESTIONS
// =======================================================

exports.getTechnicianSuggestions =
  async (req, res) => {
    try {
      const user =
        await getCurrentUser(req);

      if (!user || !isAdmin(user)) {
        return res.status(403).json({
          message:
            "Only administration can request technician suggestions",
        });
      }

      const ticket =
        await Complaint.findOne({
          _id: req.params.id,
          isDeleted: {
            $ne: true,
          },
        }).lean();

      if (!ticket) {
        return res.status(404).json({
          message:
            "Ticket not found",
        });
      }

      const technicians = await withTechnicianWorkload(
        await User.find({
          role: "Technician",
          isActive: true,
          accountActivated: true,
          isDeleted: {
            $ne: true,
          },
        })
          .select("name email techId department skills availabilityStatus isActive phone")
          .lean()
      );

      const issueText = [
        ticket.title,
        ticket.complaintText,
        ticket.category,
        ticket.subCategory,
        ticket.issueType,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const ticketDepartment =
        normalizeDepartment(
          ticket.department
        );

      const suggestions =
        technicians.map(
          (tech) => {
            let score = 0;

            const reasons = [];

            // Availability
            if (
              tech.availabilityStatus ===
              "Available"
            ) {
              score += 40;

              reasons.push(
                "Available"
              );
            } else if (
              tech.availabilityStatus ===
              "Busy"
            ) {
              score += 10;

              reasons.push(
                "Currently busy"
              );
            } else {
              score -= 20;

              reasons.push(
                "Offline"
              );
            }

            // Skills
            const matchingSkills =
              (tech.skills || []).filter(
                (skill) =>
                  issueText.includes(
                    String(
                      skill
                    ).toLowerCase()
                  )
              );

            if (
              matchingSkills.length
            ) {
              score +=
                matchingSkills.length *
                20;

              reasons.push(
                `Skill match: ${matchingSkills.join(
                  ", "
                )}`
              );
            }

            // Department
            if (
              normalizeDepartment(
                tech.department
              ) === ticketDepartment
            ) {
              score += 15;

              reasons.push(
                "Department match"
              );
            }

            // Workload
            const workload =
              Number(
                tech.activeJobCount ||
                  0
              );

            score -= Math.min(
              workload * 5,
              30
            );

            reasons.push(
              `Active jobs: ${workload}`
            );

            return {
              technician: tech,
              score,
              reasons,
            };
          }
        );

      suggestions.sort(
        (a, b) =>
          b.score - a.score
      );

      return res.json(
        suggestions.slice(0, 10)
      );
    } catch (err) {
      console.error(
        "TECHNICIAN SUGGESTION ERROR:",
        err
      );

      return res.status(500).json({
        message:
          "Unable to generate technician suggestions",
      });
    }
  };

// =======================================================
// ASSIGN / REASSIGN TECHNICIAN
// =======================================================

exports.reassignTechnician =
  async (req, res) => {
    try {
      const user =
        await getCurrentUser(req);

      if (!user || !isAdmin(user)) {
        return res.status(403).json({
          message:
            "Only administration can assign technicians",
        });
      }

      const {
        technicianId,
        technicianUserId,
        assignmentMethod,
        reason,
      } = req.body;

      const selectedId =
        technicianUserId ||
        technicianId;

      if (
        !selectedId ||
        !isValidObjectId(
          selectedId
        )
      ) {
        return res.status(400).json({
          message:
            "Valid technician user ID is required",
        });
      }

      const ticket =
        await Complaint.findOne({
          _id: req.params.id,
          isDeleted: {
            $ne: true,
          },
        });

      if (!ticket) {
        return res.status(404).json({
          message:
            "Ticket not found",
        });
      }

      if (!assignableStatuses.includes(ticket.status)) {
        return res.status(409).json({ message: "This ticket is not ready to be assigned or reassigned." });
      }

      const technician =
        await User.findOne({
          _id: selectedId,
          role: "Technician",
          isActive: true,
          accountActivated: true,
          isDeleted: {
            $ne: true,
          },
        });

      if (!technician) {
        return res.status(404).json({
          message:
            "Technician not found or inactive",
        });
      }

      // ---------------------------------------------------
      // PREVIOUS TECHNICIAN
      // ---------------------------------------------------

      let previousTechnician = null;

      if (
        ticket.assignedTechnician &&
        String(
          ticket.assignedTechnician
        ) !== String(technician._id)
      ) {
        previousTechnician =
          await User.findOne({
            _id:
              ticket.assignedTechnician,
            role: "Technician",
          });
      }

      // ---------------------------------------------------
      // DETERMINE METHOD
      // ---------------------------------------------------

      const method =
        assignmentMethod ===
        "Recommended"
          ? "Recommended"
          : ticket.assignedTechnician
          ? "Reassigned"
          : "Manual";
// Prevent assigning the ticket to the same technician again.
if (
  ticket.assignedTechnician &&
  String(ticket.assignedTechnician) ===
    String(technician._id)
) {
  return res.status(400).json({
    message:
      "This ticket is already assigned to the selected technician.",
  });
}
      // ---------------------------------------------------
      // CLOSE PREVIOUS ASSIGNMENT
      // ---------------------------------------------------

      if (
        previousTechnician
      ) {
        const previousHistory =
          ticket.technicianHistory
            .filter(
              (entry) =>
                String(
                  entry.technicianId
                ) ===
                  String(
                    previousTechnician._id
                  ) &&
                !entry.unassignedAt
            )
            .pop();

        if (
          previousHistory
        ) {
          previousHistory.unassignedAt =
            new Date();

          previousHistory.reason =
            reason?.trim() ||
            "Technician reassigned";
        }

      }

// ---------------------------------------------------
// ASSIGN NEW TECHNICIAN
// ---------------------------------------------------

      const assignmentTime = new Date();

      ticket.assignedTechnician =
        technician._id;

ticket.assignedAt =
  assignmentTime;

// Reset assignment-delay escalation for the new assignment.
ticket.assignmentEscalated = false;
ticket.assignmentEscalatedAt = null;

// Reset the previous technician's ETA escalation.
ticket.etaEscalated = false;
ticket.etaEscalatedAt = null;

// Clear the previous technician's resolution deadline.
// The newly assigned technician must receive a fresh ETA.
ticket.technicianExpectedResolutionAt = null;
ticket.technicianExpectedResolutionSetAt = null;
ticket.technicianExpectedResolutionSetBy = null;
ticket.technicianStartedAt = null;

ticket.technicianNameSnapshot =
  technician.name;

      ticket.technicianHistory.push({
        technicianId:
          technician._id,

        technicianName:
          technician.name,

        assignedBy:
          user._id,

        assignedByName:
          user.name,

        assignmentMethod:
          method,

        assignedAt:
          assignmentTime,

        reason:
          reason?.trim() || "",
      });

      ticket.status =
        "Assigned";

      addTimelineEvent(
        ticket,
        user,
        "TECHNICIAN_ASSIGNED",
        `${technician.name} assigned to ticket (${method})`
      );

      await ticket.save();
      emitTicketUpdate(req, "ticketAssigned", ticket, previousTechnician?._id);
      notifyTicketAction("assigned", ticket, user._id);

      return res.json(presentTicket(req, ticket));
    } catch (err) {
      console.error(
        "ASSIGN TECHNICIAN ERROR:",
        err
      );

      return res.status(500).json({
        message:
          "Unable to assign technician",
      });
    }
  };

// =======================================================
// TECHNICIAN TICKETS
// =======================================================

exports.getTechnicianComplaints =
  async (req, res) => {
    try {
      const user =
        await getCurrentUser(req);

      if (
        !user ||
        !isTechnician(user)
      ) {
        return res.status(403).json({
          message:
            "Only technicians can access this view",
        });
      }

      const tickets =
        await Complaint.find({
          assignedTechnician:
            user._id,

          isDeleted: {
            $ne: true,
          },
        })
          .sort({
            createdAt: -1,
          })
          .lean();

      return res.json(tickets.map(ticket => presentTicket(req, ticket)));
    } catch (err) {
      console.error(
        "GET TECHNICIAN TICKETS ERROR:",
        err
      );

      return res.status(500).json({
        message:
          "Unable to fetch technician tickets",
      });
    }
  };

// =======================================================
// ACCEPT TICKET
// =======================================================

exports.acceptComplaint =
  async (req, res) => {
    try {
      const user =
        await getCurrentUser(req);

      if (
        !user ||
        !isTechnician(user)
      ) {
        return res.status(403).json({
          message:
            "Only technicians can accept tickets",
        });
      }

      const ticket =
        await Complaint.findOne({
          _id: req.params.id,

          assignedTechnician:
            user._id,

          isDeleted: {
            $ne: true,
          },
        });

      if (!ticket) {
        return res.status(404).json({
          message:
            "Assigned ticket not found",
        });
      }

      if (
        ticket.status !==
        "Assigned"
      ) {
        return res.status(400).json({
          message:
            "Only assigned tickets can be accepted",
        });
      }

      ticket.status =
        "Accepted";

      addTimelineEvent(
        ticket,
        user,
        "TICKET_ACCEPTED",
        `Technician ${user.name} accepted the assignment`
      );

      await ticket.save();


      emitTicketUpdate(
        req,
        "complaintUpdated",
        ticket
      );

      notifyTicketAction("accepted", ticket, user._id);

      return res.json(presentTicket(req, ticket));

    } catch (err) {
      console.error(
        "ACCEPT TICKET ERROR:",
        err
      );

      return res.status(500).json({
        message:
          "Unable to accept ticket",
      });
    }
  };

// =======================================================
// START WORK
// =======================================================
// =======================================================
// START WORK
// =======================================================

exports.startComplaint = async (req, res) => {
  try {
    const user = await getCurrentUser(req);

    if (!user || !isTechnician(user)) {
      return res.status(403).json({
        message: "Only technicians can start work",
      });
    }

    const {
      expectedResolutionAt,
      eta,
    } = req.body;

    // Support both names temporarily
    const etaValue =
      expectedResolutionAt || eta;

    if (!etaValue) {
      return res.status(400).json({
        message:
          "Expected resolution date and time are required before starting work",
      });
    }

    const expectedResolutionDate =
      new Date(etaValue);

    if (
      Number.isNaN(
        expectedResolutionDate.getTime()
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid expected resolution date and time",
      });
    }

    // ETA must be in the future
    if (
      expectedResolutionDate.getTime() <=
      Date.now()
    ) {
      return res.status(400).json({
        message:
          "Expected resolution time must be in the future",
      });
    }

    const ticket =
      await Complaint.findOne({
        _id: req.params.id,

        assignedTechnician:
          user._id,

        isDeleted: {
          $ne: true,
        },
      });

    if (!ticket) {
      return res.status(404).json({
        message:
          "Assigned ticket not found",
      });
    }

    if (
      ![
        "Assigned",
        "Accepted",
      ].includes(ticket.status)
    ) {
      return res.status(400).json({
        message:
          "Ticket cannot be started from its current state",
      });
    }

    const now = new Date();

    ticket.status =
      "In Progress";

    ticket.technicianStartedAt =
      now;

    ticket.technicianExpectedResolutionAt =
      expectedResolutionDate;

    ticket.technicianExpectedResolutionSetAt =
      now;

    ticket.technicianExpectedResolutionSetBy =
      user._id;

    // Clear old ETA escalation flag
    ticket.etaEscalated = false;
    ticket.etaEscalatedAt = null;

    addTimelineEvent(
      ticket,
      user,
      "WORK_STARTED",
      `Technician ${user.name} started work. Expected resolution: ${expectedResolutionDate.toISOString()}`
    );

    addTimelineEvent(
      ticket,
      user,
      "TECHNICIAN_ETA_SET",
      `Technician set expected resolution time to ${expectedResolutionDate.toISOString()}`
    );

    await ticket.save();
    notifyTicketAction("started", ticket, user._id);

    emitTicketUpdate(
      req,
      "complaintUpdated",
      ticket
    );

    return res.json(presentTicket(req, ticket));

  } catch (err) {
    console.error(
      "START TICKET ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to start ticket",
    });
  }
};

// =======================================================
// SUBMIT TECHNICIAN RESOLUTION
// =======================================================

exports.updateComplaintStatus =
  async (req, res) => {
    try {
      const user =
        await getCurrentUser(req);

      if (
        !user ||
        !isTechnician(user)
      ) {
        return res.status(403).json({
          message:
            "Only technicians can update assigned tickets",
        });
      }

const {
  status,
  remark,
  solutionSummary,
  resolutionSummary,
} = req.body || {};

      const ticket =
        await Complaint.findOne({
          _id: req.params.id,

          assignedTechnician:
            user._id,

          isDeleted: {
            $ne: true,
          },
        });

      if (!ticket) {
        return res.status(404).json({
          message:
            "Assigned ticket not found",
        });
      }

      if (
        ![
          "In Progress",
          "Accepted",
          "Assigned",
          "Resolution Rejected",
        ].includes(
          ticket.status
        )
      ) {
        return res.status(400).json({
          message:
            "Ticket is not currently available for resolution submission",
        });
      }

      if (
        status !==
          "Resolution Submitted" &&
        status !== "Resolved"
      ) {
        return res.status(400).json({
          message:
            "Technician must submit a resolution",
        });
      }

      const finalSummary =
        resolutionSummary ||
        solutionSummary ||
        remark;

      if (
        !finalSummary?.trim()
      ) {
        return res.status(400).json({
          message:
            "Resolution summary is required",
        });
      }
// ================================================
// SAVE TECHNICIAN RESOLUTION EVIDENCE
// ================================================

if (
  Array.isArray(req.files) &&
  req.files.length > 0
) {
  const uploadedFiles =
    getUploadedAttachments(req.files);
  if (uploadedFiles.length > repairPhotoSlots(ticket)) {
    return res.status(409).json({ message: "This ticket already has repair evidence. Submit with the existing evidence or remove extra selected photos." });
  }

  // Never report success if uploaded files
  // could not be converted into valid attachments.
  if (
    uploadedFiles.length !== req.files.length
  ) {
    return res.status(400).json({
      message:
        "Some evidence files could not be processed. Please try again.",
    });
  }

  if (
    !Array.isArray(ticket.resolutionAttachments)
  ) {
    ticket.resolutionAttachments = [];
  }

  ticket.resolutionAttachments.push(
    ...uploadedFiles
  );
}
      ticket.resolutionSummary =
        finalSummary.trim();

      ticket.technicianRemark =
        remark?.trim() || "";

ticket.resolutionSubmittedAt =
  new Date();

ticket.resolutionVerified =
  false;

ticket.resolutionVerifiedBy =
  null;

ticket.resolutionVerifiedAt =
  null;

ticket.resolutionVerificationRemark =
  "";

ticket.hodResolutionDecision =
  "Pending";

ticket.hodResolutionDecisionBy =
  null;

ticket.hodResolutionDecisionAt =
  null;

ticket.hodResolutionRemark =
  "";

ticket.resolutionRejected =
  false;

ticket.resolutionRejectionReason =
  "";

ticket.status =
  "Resolution Submitted";

      addTimelineEvent(
        ticket,
        user,
        "RESOLUTION_SUBMITTED",
        `Technician submitted resolution: ${finalSummary.trim()}`
      );
      addTimelineEvent(
  ticket,
  user,
  "HOD_RESOLUTION_REVIEW_REQUIRED",
  "Resolution submitted and forwarded to HOD for verification"
);

      await ticket.save();
      req.attachmentsSaved = true;
      notifyTicketAction("repairSubmitted", ticket, user._id);

      emitTicketUpdate(
        req,
        "resolutionSubmitted",
        ticket
      );

      return res.json(presentTicket(req, ticket));
    } catch (err) {
      console.error(
        "SUBMIT RESOLUTION ERROR:",
        err
      );

      if (err.name === "VersionError") {
        return res.status(409).json({ message: "This ticket changed while saving. Refresh it and try again." });
      }
      return res.status(500).json({
        message:
          "Unable to submit resolution",
      });
    }
  };

// =======================================================
// ADMIN VERIFY RESOLUTION
// =======================================================

// =======================================================
// HOD ACCEPT TECHNICIAN RESOLUTION
// =======================================================

exports.confirmComplaint = async (
  req,
  res
) => {
  try {
    const user =
      await getCurrentUser(req);

    if (
      !user ||
      user.role !== "HOD"
    ) {
      return res.status(403).json({
        message:
          "Only the HOD can verify technician resolution",
      });
    }

    const {
      remark,
      rating,
      ratingRemark,
    } = req.body;

    const ticket =
      await Complaint.findOne({
        _id: req.params.id,
        isDeleted: {
          $ne: true,
        },
      });

    if (!ticket) {
      return res.status(404).json({
        message: "Ticket not found",
      });
    }

    // HOD can only verify tickets from their department
    if (
      !ticket.department ||
      String(ticket.department).toLowerCase() !==
        String(user.department).toLowerCase()
    ) {
      return res.status(403).json({
        message:
          "You can only verify tickets from your department",
      });
    }

    if (
      ticket.status !==
      "Resolution Submitted"
    ) {
      return res.status(400).json({
        message:
          "Ticket does not have a submitted resolution awaiting HOD verification",
      });
    }

    // Technician must have submitted a resolution
    if (
      !ticket.resolutionSummary ||
      !ticket.resolutionSummary.trim()
    ) {
      return res.status(400).json({
        message:
          "Resolution summary is missing",
      });
    }

    const now = new Date();

    // Mark resolution as accepted by HOD
    ticket.resolutionVerified = true;

    ticket.resolutionVerifiedBy =
      user._id;

    ticket.resolutionVerifiedAt =
      now;

    ticket.resolutionVerificationRemark =
      remark?.trim() || "";

    ticket.hodResolutionDecision =
      "Accepted";

    ticket.hodResolutionDecisionBy =
      user._id;

    ticket.hodResolutionDecisionAt =
      now;

    ticket.hodResolutionRemark =
      remark?.trim() || "";

    ticket.resolutionRejected =
      false;

    ticket.resolutionRejectionReason =
      "";

    // ONLY HOD acceptance completes the ticket
    ticket.status =
      "Completed";

    ticket.completedAt =
      now;

    // Optional technician rating
    if (
      rating !== undefined &&
      rating !== null &&
      rating !== ""
    ) {
      const numericRating =
        Number(rating);

      if (
        !Number.isInteger(numericRating) ||
        numericRating < 1 ||
        numericRating > 5
      ) {
        return res.status(400).json({
          message:
            "Technician rating must be between 1 and 5",
        });
      }

      ticket.technicianRating = {
        score: numericRating,
        remark:
          ratingRemark?.trim() || "",
        ratedBy: user._id,
        ratedAt: now,
      };
    }

    addTimelineEvent(
      ticket,
      user,
      "HOD_RESOLUTION_ACCEPTED",
      `HOD ${user.name} accepted the technician resolution`
    );

    addTimelineEvent(
      ticket,
      user,
      "TICKET_COMPLETED",
      "Ticket marked as completed after HOD resolution approval"
    );

    await ticket.save();

    emitTicketUpdate(req, "resolutionVerified", ticket, null, "Resolution Submitted");
    notifyTicketAction("approved", ticket, user._id);

    return res.json(presentTicket(req, ticket));
  } catch (err) {
    console.error(
      "HOD VERIFY RESOLUTION ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to verify resolution",
    });
  }
};

// =======================================================
// ADMIN REJECT RESOLUTION
// =======================================================

// =======================================================
// HOD REJECT TECHNICIAN RESOLUTION
// =======================================================

exports.rejectComplaint = async (
  req,
  res
) => {
  try {
    const user =
      await getCurrentUser(req);

    if (
      !user ||
      user.role !== "HOD"
    ) {
      return res.status(403).json({
        message:
          "Only the HOD can reject a technician resolution",
      });
    }

    const {
      reason,
    } = req.body;

    if (
      !reason ||
      reason.trim().length < 5
    ) {
      return res.status(400).json({
        message:
          "A clear rejection reason is required",
      });
    }

    const ticket =
      await Complaint.findOne({
        _id: req.params.id,
        isDeleted: {
          $ne: true,
        },
      });

    if (!ticket) {
      return res.status(404).json({
        message: "Ticket not found",
      });
    }

    // HOD can only review tickets from their department
    if (
      !ticket.department ||
      String(ticket.department).toLowerCase() !==
        String(user.department).toLowerCase()
    ) {
      return res.status(403).json({
        message:
          "You can only review tickets from your department",
      });
    }

    if (
      ticket.status !==
      "Resolution Submitted"
    ) {
      return res.status(400).json({
        message:
          "No submitted resolution is awaiting HOD verification",
      });
    }

    const rejectionReason =
      reason.trim();

    const now = new Date();

    ticket.resolutionVerified =
      false;

    ticket.resolutionVerifiedBy =
      null;

    ticket.resolutionVerifiedAt =
      null;

    ticket.resolutionVerificationRemark =
      "";

    ticket.hodResolutionDecision =
      "Rejected";

    ticket.hodResolutionDecisionBy =
      user._id;

    ticket.hodResolutionDecisionAt =
      now;

    ticket.hodResolutionRemark =
      rejectionReason;

    ticket.resolutionRejected =
      true;

    ticket.resolutionRejectionReason =
      rejectionReason;

    // Send ticket back to technician
    ticket.status =
      "Resolution Rejected";

    /*
     * IMPORTANT:
     * Do NOT delete or reset the technician ETA.
     * The original ETA remains part of the audit history.
     */

    addTimelineEvent(
      ticket,
      user,
      "HOD_RESOLUTION_REJECTED",
      `HOD ${user.name} rejected the technician resolution: ${rejectionReason}`
    );

    await ticket.save();
    notifyTicketAction("rejected", ticket, user._id);

    emitTicketUpdate(
      req,
      "resolutionRejected",
      ticket
    );

    return res.json(presentTicket(req, ticket));
  } catch (err) {
    console.error(
      "HOD REJECT RESOLUTION ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to reject resolution",
    });
  }
};

// =======================================================
// CLOSE COMPLETED TICKET
// =======================================================

exports.forceClose =
  async (req, res) => {
    try {
      const user =
        await getCurrentUser(req);

      if (!user || !isAdmin(user)) {
        return res.status(403).json({
          message:
            "Only administration can close tickets",
        });
      }

      const ticket =
        await Complaint.findOne({
          _id: req.params.id,

          isDeleted: {
            $ne: true,
          },
        });

      if (!ticket) {
        return res.status(404).json({
          message:
            "Ticket not found",
        });
      }

      if (
        ticket.status !==
        "Completed"
      ) {
        return res.status(400).json({
          message:
            "Only completed tickets can be closed",
        });
      }

      ticket.status =
        "Closed";

      ticket.closedAt =
        new Date();

      addTimelineEvent(
        ticket,
        user,
        "TICKET_CLOSED",
        `Ticket closed by ${user.name}`
      );

      await ticket.save();
      notifyTicketAction("closed", ticket, user._id);

      emitTicketUpdate(
        req,
        "complaintUpdated",
        ticket
      );

      return res.json(presentTicket(req, ticket));
    } catch (err) {
      console.error(
        "CLOSE TICKET ERROR:",
        err
      );

      return res.status(500).json({
        message:
          "Unable to close ticket",
      });
    }
  };

// =======================================================
// REOPEN TICKET
// =======================================================

exports.reopenComplaint =
  async (req, res) => {
    try {
      const user =
        await getCurrentUser(req);

      if (!user || !isAdmin(user)) {
        return res.status(403).json({
          message:
            "Only administration can reopen tickets",
        });
      }

      const {
        reason,
      } = req.body;

      if (
        !reason ||
        reason.trim().length < 5
      ) {
        return res.status(400).json({
          message:
            "Reopening reason is required",
        });
      }

      const ticket =
        await Complaint.findOne({
          _id: req.params.id,

          isDeleted: {
            $ne: true,
          },
        });

      if (!ticket) {
        return res.status(404).json({
          message:
            "Ticket not found",
        });
      }

      if (
        ![
          "Completed",
          "Closed",
          "Resolution Rejected",
        ].includes(
          ticket.status
        )
      ) {
        return res.status(400).json({
          message:
            "This ticket cannot be reopened from its current state",
        });
      }
      // Save the original status before reopening the ticket.


const reopenTime = new Date();

ticket.status =
  "Assigned";

ticket.reopenedAt =
  reopenTime;

// Restart the assignment-delay timer.
ticket.assignedAt =
  reopenTime;

ticket.assignmentEscalated =
  false;

ticket.assignmentEscalatedAt =
  null;

// Clear the previous ETA escalation.
ticket.etaEscalated =
  false;

ticket.etaEscalatedAt =
  null;

// Require the technician to start work again
// and provide a fresh resolution ETA.
ticket.technicianExpectedResolutionAt = null;
ticket.technicianExpectedResolutionSetAt = null;
ticket.technicianExpectedResolutionSetBy = null;
ticket.technicianStartedAt = null;

// Reset ETA escalation for the reopened work.
ticket.etaEscalated = false;
ticket.etaEscalatedAt = null;

      ticket.resolutionVerified =
        false;

      ticket.resolutionRejected =
        false;

      ticket.resolutionRejectionReason =
        "";

      addTimelineEvent(
        ticket,
        user,
        "TICKET_REOPENED",
        `Ticket reopened: ${reason.trim()}`
      );

      await ticket.save();
      notifyTicketAction("reopened", ticket, user._id);

      emitTicketUpdate(
        req,
        "ticketReopened",
        ticket
      );

      return res.json(presentTicket(req, ticket));
    } catch (err) {
      console.error(
        "REOPEN TICKET ERROR:",
        err
      );

      return res.status(500).json({
        message:
          "Unable to reopen ticket",
      });
    }
  };

// =======================================================
// ARCHIVE TICKET
// =======================================================

exports.deleteComplaint =
  async (req, res) => {
    try {
      const user =
        await getCurrentUser(req);

      if (!user || !isAdmin(user)) {
        return res.status(403).json({
          message:
            "Only administration can archive tickets",
        });
      }

      const ticket =
        await Complaint.findOne({
          _id: req.params.id,

          isDeleted: {
            $ne: true,
          },
        });

      if (!ticket) {
        return res.status(404).json({
          message:
            "Ticket not found",
        });
      }

      ticket.isDeleted = true;

      addTimelineEvent(
        ticket,
        user,
        "TICKET_ARCHIVED",
        `Ticket archived by ${user.name}`
      );

      await ticket.save();
      emitTicketUpdate(req, "complaintUpdated", ticket);

      return res.json({
        success: true,
        message:
          "Ticket archived successfully",
      });
    } catch (err) {
      console.error(
        "ARCHIVE TICKET ERROR:",
        err
      );

      return res.status(500).json({
        message:
          "Unable to archive ticket",
      });
    }
  };

// =======================================================
// UPLOAD RESOLUTION EVIDENCE
// =======================================================

exports.uploadRepairImage =
  async (req, res) => {
    try {
      const user =
        await getCurrentUser(req);

      if (
        !user ||
        !isTechnician(user)
      ) {
        return res.status(403).json({
          message:
            "Only technicians can upload resolution evidence",
        });
      }

      const ticket =
        await Complaint.findOne({
          _id: req.params.id,

          assignedTechnician:
            user._id,

          isDeleted: {
            $ne: true,
          },
        });

      if (!ticket) {
        return res.status(404).json({
          message:
            "Assigned ticket not found",
        });
      }

      if (!resolutionUploadStatuses.includes(ticket.status)) {
        return res.status(409).json({ message: "Evidence can only be added while the job is open for repair." });
      }

      if (
        !Array.isArray(req.files) ||
        req.files.length === 0
      ) {
        return res.status(400).json({
          message:
            "No files uploaded",
        });
      }

      const uploadedFiles =
        getUploadedAttachments(
          req.files
        );
      if (uploadedFiles.length > repairPhotoSlots(ticket)) {
        return res.status(409).json({ message: "This ticket already has the maximum number of repair photos." });
      }

      ticket.resolutionAttachments.push(
        ...uploadedFiles
      );

      addTimelineEvent(
        ticket,
        user,
        "RESOLUTION_ATTACHMENT_UPLOADED",
        `${uploadedFiles.length} resolution evidence file(s) uploaded`
      );

      await ticket.save();
      req.attachmentsSaved = true;

      emitTicketUpdate(
        req,
        "complaintUpdated",
        ticket
      );

      return res.json(presentTicket(req, ticket));
    } catch (err) {
      console.error(
        "UPLOAD RESOLUTION EVIDENCE ERROR:",
        err
      );

      if (err.name === "VersionError") {
        return res.status(409).json({ message: "This ticket changed while saving. Refresh it and try again." });
      }
      return res.status(500).json({
        message:
          "Unable to upload resolution evidence",
      });
    }
  };

// =======================================================
// SIMILAR / PREVIOUS TICKETS
// =======================================================

exports.getSimilarComplaints = (_req, res) => res.json([]);

exports.getTicketStats =
  async (req, res) => {
    try {
      const user =
        await getCurrentUser(req);

      if (!user) {
        return res.status(401).json({
          message:
            "Authenticated user not found",
        });
      }

      const filter = {
        isDeleted: {
          $ne: true,
        },
      };

      if (isHOD(user)) {
        filter.createdBy =
          user._id;

        filter.department =
          user.department;
      } else if (!isAdmin(user)) {
        return res.status(403).json({
          message:
            "Unauthorized",
        });
      }

      const [
        total,
        adminReview,
        returnedToHod,
        readyForAssignment,
        assigned,
        accepted,
        inProgress,
        resolutionSubmitted,
        resolutionRejected,
        completed,
        closed,
        critical,
        high,
        medium,
        low,
        overdue,
      ] =
        await Promise.all([
          Complaint.countDocuments(
            filter
          ),

          Complaint.countDocuments({
            ...filter,
            status:
              "Admin Review",
          }),

          Complaint.countDocuments({
            ...filter,
            status:
              "Returned to HOD",
          }),

          Complaint.countDocuments({
            ...filter,
            status:
              "Ready for Assignment",
          }),

          Complaint.countDocuments({
            ...filter,
            status:
              "Assigned",
          }),

          Complaint.countDocuments({
            ...filter,
            status:
              "Accepted",
          }),

          Complaint.countDocuments({
            ...filter,
            status:
              "In Progress",
          }),

          Complaint.countDocuments({
            ...filter,
            status:
              "Resolution Submitted",
          }),

          Complaint.countDocuments({
            ...filter,
            status:
              "Resolution Rejected",
          }),

          Complaint.countDocuments({
            ...filter,
            status:
              "Completed",
          }),

          Complaint.countDocuments({
            ...filter,
            status:
              "Closed",
          }),

          Complaint.countDocuments({ ...filter, priority: "Critical" }),
          Complaint.countDocuments({ ...filter, priority: "High" }),
          Complaint.countDocuments({ ...filter, priority: "Medium" }),
          Complaint.countDocuments({ ...filter, priority: "Low" }),
          Complaint.countDocuments({
            ...filter,

            slaDueAt: {
              $lt: new Date(),
            },

            status: {
              $nin: [
                "Completed",
                "Closed",
                "Cancelled",
              ],
            },
          }),
        ]);

      return res.json({
        total,
        adminReview,
        returnedToHod,
        readyForAssignment,
        assigned,
        accepted,
        inProgress,
        resolutionSubmitted,
        resolutionRejected,
        completed,
        closed,
        critical,
        high,
        medium,
        low,
        overdue,
      });
    } catch (err) {
      console.error(
        "TICKET STATS ERROR:",
        err
      );

      return res.status(500).json({
        message:
          "Unable to fetch ticket statistics",
      });
    }
  };

// =======================================================
// LEGACY V1 ENDPOINTS
// =======================================================
// These remain only so accidental V1 frontend calls
// receive a clear response instead of crashing.
// =======================================================

const v1Disabled = (
  message
) => async (req, res) => {
  return res.status(410).json({
    message,
  });
};

exports.hideCompletedComplaint =
  v1Disabled(
    "Student ticket hiding is not part of V2"
  );

exports.rateComplaint =
  v1Disabled(
    "Student ticket rating is not part of V2"
  );

exports.getRaggingComplaints =
  v1Disabled(
    "Ragging complaint workflow is not part of V2"
  );

exports.markRaggingReviewed =
  v1Disabled(
    "Ragging complaint workflow is not part of V2"
  );

exports.closeRaggingComplaint =
  v1Disabled(
    "Ragging complaint workflow is not part of V2"
  );

exports.markAsSpam =
  v1Disabled(
    "Student spam workflow is not part of V2"
  );

exports.getSpamComplaints =
  v1Disabled(
    "Student spam workflow is not part of V2"
  );

exports.unsuspendStudent =
  v1Disabled(
    "Student suspension workflow is not part of V2"
  );

exports.getSuspendedStudents =
  v1Disabled(
    "Student suspension workflow is not part of V2"
  );

exports.getSpamStats =
  v1Disabled(
    "Student spam workflow is not part of V2"
  );

exports.getMySuspensionStatus =
  v1Disabled(
    "Student suspension workflow is not part of V2"
  );

exports.submitAppeal =
  v1Disabled(
    "Student appeal workflow is not part of V2"
  );

exports.getAppeals =
  v1Disabled(
    "Student appeal workflow is not part of V2"
  );

exports.resolveAppeal =
  v1Disabled(
    "Student appeal workflow is not part of V2"
  );

exports.reportAsFake =
  v1Disabled(
    "Student fake-report workflow is not part of V2"
  );

exports.dismissFakeReport =
  v1Disabled(
    "Student fake-report workflow is not part of V2"
  );

// =======================================================
// COMPATIBILITY ALIASES
// =======================================================

exports.createTicket =
  exports.createComplaint;

exports.getAllTickets =
  exports.getAllComplaints;

exports.getTicketById =
  exports.getComplaintById;

exports.getMyTickets =
  exports.getMyComplaints;

exports.editTicket =
  exports.editComplaint;
// =======================================================
// HOD VERIFY & FORWARD TO ADMIN
// =======================================================

exports.hodVerifyComplaint = async (
  req,
  res
) => {
  try {
    const user =
      await getCurrentUser(req);

    if (!user || !isHOD(user)) {
      return res.status(403).json({
        message:
          "Only HOD users can verify tickets",
      });
    }

    const ticket =
      await Complaint.findOne({
        _id: req.params.id,
        isDeleted: {
          $ne: true,
        },
      });

    if (!ticket) {
      return res.status(404).json({
        message: "Ticket not found",
      });
    }

    // HOD can only verify tickets
    // belonging to their department.
    if (
      normalizeDepartment(
        ticket.department
      ) !==
      normalizeDepartment(
        user.department
      )
    ) {
      return res.status(403).json({
        message:
          "You can only verify tickets from your department",
      });
    }

    if (
      ticket.status !==
      "HOD Review"
    ) {
      return res.status(400).json({
        message:
          "Ticket is not awaiting HOD verification",
      });
    }

    const {
      remark,
    } = req.body;

    const now = new Date();

    ticket.hodVerified =
      true;

    ticket.hodVerifiedAt =
      now;

    ticket.hodRemark =
      remark?.trim() || "";

    ticket.returnedToHod =
      false;

    ticket.returnReason =
      "";

    ticket.returnedBy =
      null;

    ticket.returnedAt =
      null;

    ticket.status =
      "Admin Review";

    addTimelineEvent(
      ticket,
      user,
      "HOD_VERIFIED",
      `Ticket verified by HOD ${user.name}`
    );

    addTimelineEvent(
      ticket,
      user,
      "FORWARDED_TO_ADMIN",
      "HOD verified the ticket and forwarded it to administration for review"
    );

    await ticket.save();
    notifyTicketAction("forwarded", ticket, user._id);

    emitTicketUpdate(
      req,
      "ticketForwardedToAdmin",
      ticket
    );

    emitTicketUpdate(
      req,
      "complaintUpdated",
      ticket
    );

    return res.json({
      success: true,
      message:
        "Ticket verified and forwarded to administration",
      ticket: presentTicket(req, ticket),
    });
  } catch (err) {
    console.error(
      "HOD VERIFY TICKET ERROR:",
      err
    );

    return res.status(500).json({
      message:
        err.message ||
        "Unable to verify and forward ticket",
    });
  }
};
// =======================================================
// HOD REQUEST CORRECTION
// =======================================================

exports.hodRequestCorrection = async (
  req,
  res
) => {
  try {
    const user =
      await getCurrentUser(req);

    if (!user || !isHOD(user)) {
      return res.status(403).json({
        message:
          "Only HOD users can request corrections",
      });
    }

    const {
      reason,
    } = req.body;

    if (
      !reason ||
      reason.trim().length < 5
    ) {
      return res.status(400).json({
        message:
          "A clear correction reason is required",
      });
    }

    const ticket =
      await Complaint.findOne({
        _id: req.params.id,
        isDeleted: {
          $ne: true,
        },
      });

    if (!ticket) {
      return res.status(404).json({
        message:
          "Ticket not found",
      });
    }

    if (
      normalizeDepartment(
        ticket.department
      ) !==
      normalizeDepartment(
        user.department
      )
    ) {
      return res.status(403).json({
        message:
          "You can only review tickets from your department",
      });
    }

    if (
      ticket.status !==
      "HOD Review"
    ) {
      return res.status(400).json({
        message:
          "Ticket is not currently in HOD Review",
      });
    }

    ticket.hodVerified =
      false;

    ticket.hodVerifiedAt =
      null;

    ticket.hodRemark =
      reason.trim();

    addTimelineEvent(
      ticket,
      user,
      "HOD_CORRECTION_REQUIRED",
      `HOD requested correction: ${reason.trim()}`
    );

    await ticket.save();

    emitTicketUpdate(
      req,
      "hodCorrectionRequired",
      ticket
    );

    emitTicketUpdate(
      req,
      "complaintUpdated",
      ticket
    );

    return res.json({
      success: true,
      message:
        "Correction requested from HOD",
      ticket: presentTicket(req, ticket),
    });
  } catch (err) {
    console.error(
      "HOD CORRECTION ERROR:",
      err
    );

    return res.status(500).json({
      message:
        err.message ||
        "Unable to request correction",
    });
  }
};
exports.verifyTicket =
  exports.verifyComplaint;

exports.returnTicketToHOD =
  exports.returnComplaintToHOD;

exports.assignTechnician =
  exports.reassignTechnician;

exports.getTechnicianTickets =
  exports.getTechnicianComplaints;

exports.acceptTicket =
  exports.acceptComplaint;

exports.startTicket =
  exports.startComplaint;

exports.submitResolution =
  exports.updateComplaintStatus;

exports.verifyResolution =
  exports.confirmComplaint;

exports.rejectResolution =
  exports.rejectComplaint;

exports.closeTicket =
  exports.forceClose;

exports.reopenTicket =
  exports.reopenComplaint;

exports.archiveTicket =
  exports.deleteComplaint;

exports.uploadResolutionEvidence =
  exports.uploadRepairImage;

exports.getSimilarTickets =
  exports.getSimilarComplaints;

exports.getStats =
  exports.getTicketStats;
