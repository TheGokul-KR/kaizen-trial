const mongoose = require("mongoose");

/*
|--------------------------------------------------------------------------
| TICKET EVENT
|--------------------------------------------------------------------------
| Permanent audit trail for every important action.
*/

const ticketEventSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    performedByName: {
      type: String,
      default: "",
    },

    performedByRole: {
      type: String,
      enum: [
        "HOD",
        "Admin",
        "ManagementAdmin",
        "Technician",
        "System",
      ],
      default: "System",
    },

    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

/*
|--------------------------------------------------------------------------
| TECHNICIAN ASSIGNMENT HISTORY
|--------------------------------------------------------------------------
*/

const technicianHistorySchema = new mongoose.Schema(
  {
    technicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    technicianName: {
      type: String,
      default: "",
    },

    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    assignedByName: {
      type: String,
      default: "",
    },

    assignmentMethod: {
      type: String,
      enum: ["Recommended", "Manual", "Reassigned"],
      default: "Manual",
    },

    assignedAt: {
      type: Date,
      default: Date.now,
    },

    unassignedAt: {
      type: Date,
      default: null,
    },

    reason: {
      type: String,
      default: "",
    },
  },
  { _id: true }
);

/*
|--------------------------------------------------------------------------
| ATTACHMENT
|--------------------------------------------------------------------------
*/

const attachmentSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
    },

    publicId: {
      type: String,
      default: "",
    },

    originalName: {
      type: String,
      default: "",
    },

    resourceType: {
      type: String,
      enum: ["image", "video", "document"],
      default: "image",
    },

    mimeType: {
      type: String,
      default: "",
    },

    size: {
      type: Number,
      default: 0,
    },

    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

/*
|--------------------------------------------------------------------------
| ESCALATION HISTORY
|--------------------------------------------------------------------------
*/

const escalationHistorySchema = new mongoose.Schema(
  {
    level: {
      type: Number,
      enum: [1, 2, 3],
      required: true,
    },

    type: {
      type: String,
      enum: [
        "Assignment Delay",
        "ETA Exceeded",
        "Resolution Rework Delay",
      ],
      required: true,
    },

    message: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000,
    },

    escalatedAt: {
      type: Date,
      default: Date.now,
    },

    notifiedAdmin: {
      type: Boolean,
      default: false,
    },

    notifiedManagementAdmin: {
      type: Boolean,
      default: false,
    },

    emailSent: {
      type: Boolean,
      default: false,
    },

        emailRecipients: {
      type: [
        {
          email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
          },
          sent: {
            type: Boolean,
            default: false,
          },
          attempts: {
            type: Number,
            default: 0,
          },
          lastAttemptAt: {
            type: Date,
            default: null,
          },
          lastError: {
            type: String,
            default: "",
          },
        },
      ],
      default: [],
    },


  },
  { _id: true }
);

/*
|--------------------------------------------------------------------------
| MAIN TICKET
|--------------------------------------------------------------------------
*/

const complaintSchema = new mongoose.Schema(
  {
    /*
    |--------------------------------------------------------------------------
    | TICKET ID
    |--------------------------------------------------------------------------
    */

    ticketNumber: {
      type: String,
      unique: true,
      index: true,
      trim: true,
    },

    submissionKey: { type: String, select: false },

    /*
    |--------------------------------------------------------------------------
    | BASIC INFORMATION
    |--------------------------------------------------------------------------
    */

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    complaintText: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },

    category: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },

    subCategory: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },

    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      default: "Medium",
      index: true,
    },

    /*
    |--------------------------------------------------------------------------
    | DEPARTMENT
    |--------------------------------------------------------------------------
    */

    department: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
      index: true,
    },

    /*
    |--------------------------------------------------------------------------
    | CREATED BY
    |--------------------------------------------------------------------------
    */

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    createdByName: {
      type: String,
      default: "",
    },

    createdByRole: {
      type: String,
      enum: ["HOD", "Admin"],
      default: "HOD",
    },

    /*
    |--------------------------------------------------------------------------
    | REPORT SOURCE
    |--------------------------------------------------------------------------
    */

    reportSource: {
      type: String,
      enum: [
        "Tutor",
        "Faculty",
        "Student",
        "Staff",
        "HOD",
        "Other",
      ],
      default: "Other",
    },

    reportSourceName: {
      type: String,
      default: "",
      trim: true,
    },

    reportSourceRemarks: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },

    /*
    |--------------------------------------------------------------------------
    | OPTIONAL STUDENT INFORMATION
    |--------------------------------------------------------------------------
    */

    studentDetails: {
      provided: {
        type: Boolean,
        default: false,
      },

      name: {
        type: String,
        default: "",
        trim: true,
      },

      registerNumber: {
        type: String,
        default: "",
        trim: true,
        uppercase: true,
      },

      className: {
        type: String,
        default: "",
        trim: true,
      },

      remarks: {
        type: String,
        default: "",
        trim: true,
      },
    },

    /*
    |--------------------------------------------------------------------------
    | ISSUE CONTEXT
    |--------------------------------------------------------------------------
    */

    issueType: {
      type: String,
      enum: [
        "Classroom",
        "Laboratory",
        "Department Facility",
        "Common Facility",
        "Office",
        "Toilet",
        "Workshop",
        "Equipment",
        "Other",
      ],
      required: true,
      index: true,
    },

    /*
    |--------------------------------------------------------------------------
    | LOCATION
    |--------------------------------------------------------------------------
    */

    location: {
      floor: {
        type: String,
        required: true,
        trim: true,
      },

      area: {
        type: String,
        required: true,
        trim: true,
      },

      roomName: {
        type: String,
        default: "",
        trim: true,
      },

      roomNumber: {
        type: String,
        default: "",
        trim: true,
      },

      locationRemarks: {
        type: String,
        default: "",
        trim: true,
        maxlength: 1000,
      },
    },

    /*
    |--------------------------------------------------------------------------
    | CLASSROOM
    |--------------------------------------------------------------------------
    */

    classroom: {
      className: {
        type: String,
        default: "",
        trim: true,
      },

      department: {
        type: String,
        default: "",
        trim: true,
        lowercase: true,
      },
    },

    /*
    |--------------------------------------------------------------------------
    | ATTACHMENTS
    |--------------------------------------------------------------------------
    */

    attachments: {
      type: [attachmentSchema],
      default: [],
    },

    /*
    |--------------------------------------------------------------------------
    | WORKFLOW STATUS
    |--------------------------------------------------------------------------
    */

    status: {
      type: String,
      enum: [
        "Submitted",
        "HOD Review",
        "Returned to HOD",
        "Admin Review",
        "Verified",
        "Ready for Assignment",
        "Assigned",
        "Accepted",
        "In Progress",
        "Resolution Submitted",
        "Resolution Rejected",
        "Completed",
        "Closed",
        "Cancelled",
      ],
      default: "Admin Review",
      index: true,
    },

    /*
    |--------------------------------------------------------------------------
    | HOD INFORMATION
    |--------------------------------------------------------------------------
    */

    hodVerified: {
      type: Boolean,
      default: true,
      index: true,
    },

    hodVerifiedAt: {
      type: Date,
      default: Date.now,
    },

    hodRemark: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000,
    },

    /*
    |--------------------------------------------------------------------------
    | ADMIN VERIFICATION
    |--------------------------------------------------------------------------
    */

    adminVerified: {
      type: Boolean,
      default: false,
      index: true,
    },

    adminVerifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    adminVerifiedByName: {
      type: String,
      default: "",
    },

    adminVerifiedAt: {
      type: Date,
      default: null,
    },

    adminRemark: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000,
    },

    /*
    |--------------------------------------------------------------------------
    | RETURN / CLARIFICATION
    |--------------------------------------------------------------------------
    */

    returnedToHod: {
      type: Boolean,
      default: false,
    },

    returnReason: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000,
    },

    returnedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    returnedAt: {
      type: Date,
      default: null,
    },

    /*
    |--------------------------------------------------------------------------
    | TECHNICIAN ASSIGNMENT
    |--------------------------------------------------------------------------
    */

    assignedTechnician: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    assignedAt: {
      type: Date,
      default: null,
      index: true,
    },
    technicianNameSnapshot: {
      type: String,
      default: "",
    },

    technicianHistory: {
      type: [technicianHistorySchema],
      default: [],
    },

    /*
    |--------------------------------------------------------------------------
    | TECHNICIAN WORK
    |--------------------------------------------------------------------------
    */

    technicianRemark: {
      type: String,
      default: "",
      trim: true,
      maxlength: 3000,
    },

    technicianStartedAt: {
      type: Date,
      default: null,
    },

    /*
    |--------------------------------------------------------------------------
    | TECHNICIAN ETA
    |--------------------------------------------------------------------------
    | Exact expected resolution timestamp entered by technician
    | when work begins.
    */

    technicianExpectedResolutionAt: {
      type: Date,
      default: null,
      index: true,
    },

    technicianExpectedResolutionSetAt: {
      type: Date,
      default: null,
    },

    technicianExpectedResolutionSetBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    /*
    |--------------------------------------------------------------------------
    | RESOLUTION
    |--------------------------------------------------------------------------
    */

    resolutionSummary: {
      type: String,
      default: "",
      trim: true,
      maxlength: 5000,
    },

    resolutionAttachments: {
      type: [attachmentSchema],
      default: [],
    },

    resolutionSubmittedAt: {
      type: Date,
      default: null,
    },

    /*
    |--------------------------------------------------------------------------
    | RESOLUTION VERIFICATION
    |--------------------------------------------------------------------------
    | These fields are retained for compatibility.
    | Final completion is now controlled by HOD approval.
    */

    resolutionVerified: {
      type: Boolean,
      default: false,
    },

    resolutionVerifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    resolutionVerifiedAt: {
      type: Date,
      default: null,
    },

    resolutionVerificationRemark: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000,
    },

    /*
    |--------------------------------------------------------------------------
    | HOD RESOLUTION REVIEW
    |--------------------------------------------------------------------------
    */

    hodResolutionDecision: {
      type: String,
      enum: ["Pending", "Accepted", "Rejected"],
      default: "Pending",
      index: true,
    },

    hodResolutionDecisionBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    hodResolutionDecisionAt: {
      type: Date,
      default: null,
    },

    hodResolutionRemark: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000,
    },

    /*
    |--------------------------------------------------------------------------
    | TECHNICIAN RATING
    |--------------------------------------------------------------------------
    */

    technicianRating: {
      score: {
        type: Number,
        min: 1,
        max: 5,
        default: null,
      },

      remark: {
        type: String,
        default: "",
        trim: true,
        maxlength: 1000,
      },

      ratedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },

      ratedAt: {
        type: Date,
        default: null,
      },
    },

    /*
    |--------------------------------------------------------------------------
    | REOPEN / REJECTION
    |--------------------------------------------------------------------------
    */

    resolutionRejected: {
      type: Boolean,
      default: false,
    },

    resolutionRejectionReason: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000,
    },

    reopenedAt: {
      type: Date,
      default: null,
    },

    /*
    |--------------------------------------------------------------------------
    | ESCALATION
    |--------------------------------------------------------------------------
    */

    assignmentEscalated: {
      type: Boolean,
      default: false,
      index: true,
    },

    assignmentEscalatedAt: {
      type: Date,
      default: null,
    },

    etaEscalated: {
      type: Boolean,
      default: false,
      index: true,
    },

    etaEscalatedAt: {
      type: Date,
      default: null,
    },

    escalationLevel: {
      type: Number,
      enum: [0, 1, 2, 3],
      default: 0,
      index: true,
    },

    escalationHistory: {
      type: [escalationHistorySchema],
      default: [],
    },
    /*
    |--------------------------------------------------------------------------
    | ESCALATION EMAIL RETRY TRACKING
    |--------------------------------------------------------------------------
    */

    escalationEmailRetries: {
      type: Number,
      default: 0,
      min: 0,
    },

    escalationEmailLastAttemptAt: {
      type: Date,
      default: null,
    },

    escalationEmailNextRetryAt: {
      type: Date,
      default: null,
    },

    escalationEmailPending: {
      type: Boolean,
      default: false,
      index: true,
    },
        escalationEmailRecipients: {
      type: [
        {
          email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
          },
          sent: {
            type: Boolean,
            default: false,
          },
          lastAttemptAt: {
            type: Date,
            default: null,
          },
          attempts: {
            type: Number,
            default: 0,
          },
          lastError: {
            type: String,
            default: "",
          },
        },
      ],
      default: [],
    },
    /*
    |--------------------------------------------------------------------------
    | AUDIT TIMELINE
    |--------------------------------------------------------------------------
    */

    timeline: {
      type: [ticketEventSchema],
      default: [],
    },

    /*
    |--------------------------------------------------------------------------
    | LEGACY SLA
    |--------------------------------------------------------------------------
    | Kept for backward compatibility with existing tickets/code.
    | New escalation logic will use technicianExpectedResolutionAt.
    */

    slaDueAt: {
      type: Date,
      default: null,
      index: true,
    },

    /*
    |--------------------------------------------------------------------------
    | COMPLETION
    |--------------------------------------------------------------------------
    */

    completedAt: {
      type: Date,
      default: null,
    },

    closedAt: {
      type: Date,
      default: null,
    },

    /*
    |--------------------------------------------------------------------------
    | SOFT DELETE
    |--------------------------------------------------------------------------
    */

    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

/*
|--------------------------------------------------------------------------
| INDEXES
|--------------------------------------------------------------------------
*/

complaintSchema.index({
  department: 1,
  status: 1,
});

complaintSchema.index({
  issueType: 1,
  status: 1,
});

complaintSchema.index({
  priority: 1,
  status: 1,
});

complaintSchema.index({
  assignedTechnician: 1,
  status: 1,
});

complaintSchema.index({ createdBy: 1, submissionKey: 1 }, {
  unique: true,
  partialFilterExpression: { submissionKey: { $type: "string" } },
});

complaintSchema.index({
  "location.floor": 1,
  "location.area": 1,
});

complaintSchema.index({
  createdAt: -1,
});

complaintSchema.index({
  technicianExpectedResolutionAt: 1,
  status: 1,
});

complaintSchema.index({
  assignmentEscalated: 1,
  etaEscalated: 1,
  status: 1,
});

complaintSchema.index({
  escalationLevel: 1,
  status: 1,
});

/*
|--------------------------------------------------------------------------
| VALIDATION
|--------------------------------------------------------------------------
*/

complaintSchema.pre("validate", function () {
  /*
   * Classroom complaints must identify the classroom.
   */

  if (
    this.issueType === "Classroom" &&
    !this.classroom?.className
  ) {
    throw new Error(
      "Classroom must be specified for classroom-related complaints"
    );
  }

  /*
   * Every ticket must identify where the issue occurred.
   */

  if (!this.location?.floor) {
    throw new Error("Floor is required");
  }

  if (!this.location?.area) {
    throw new Error("Location/area is required");
  }

  /*
   * Resolution summary is required once technician
   * submits the resolution.
   */

  if (
    [
      "Resolution Submitted",
      "Completed",
      "Closed",
    ].includes(this.status) &&
    !this.resolutionSummary
  ) {
    throw new Error(
      "Resolution summary is required before completing the ticket"
    );
  }

  /*
   * Completed/Closed tickets must have HOD-approved resolution.
   */

  if (
    ["Completed", "Closed"].includes(this.status) &&
    !this.resolutionVerified
  ) {
    throw new Error(
      "Resolution must be verified before completing the ticket"
    );
  }

  /*
   * A technician ETA is required once work is in progress.
   */

  if (
    this.status === "In Progress" &&
    !this.technicianExpectedResolutionAt
  ) {
    throw new Error(
      "Expected resolution date and time are required when starting work"
    );
  }
});

/*
|--------------------------------------------------------------------------
| VIRTUALS
|--------------------------------------------------------------------------
*/

/*
 * New overdue logic.
 *
 * A ticket is overdue when:
 * - technician has started the work,
 * - an ETA exists,
 * - ticket is not completed/closed/cancelled,
 * - current time has passed the ETA.
 */

complaintSchema.virtual("isOverdue").get(function () {
  if (!this.technicianExpectedResolutionAt) {
    return false;
  }

  if (
    [
      "Completed",
      "Closed",
      "Cancelled",
    ].includes(this.status)
  ) {
    return false;
  }

  return (
    Date.now() >
    this.technicianExpectedResolutionAt.getTime()
  );
});

/*
|--------------------------------------------------------------------------
| JSON
|--------------------------------------------------------------------------
*/

complaintSchema.set("toJSON", {
  virtuals: true,
});

complaintSchema.set("toObject", {
  virtuals: true,
});

/*
|--------------------------------------------------------------------------
| EXPORT
|--------------------------------------------------------------------------
*/

module.exports =
  mongoose.models.Complaint ||
  mongoose.model("Complaint", complaintSchema);
