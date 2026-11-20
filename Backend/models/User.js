const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const passwordResetSchema = new mongoose.Schema({
  challenge: String,
  codeHash: String,
  tokenHash: String,
  requestedAt: Date,
  expiresAt: Date,
  attempts: Number,
}, { _id: false });

const userSchema = new mongoose.Schema(
  {
    /* =========================================================
       BASIC DETAILS
       ========================================================= */

    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    /*
     * HOD and Technician accounts created by Admin initially
     * do NOT have a password.
     *
     * ManagementAdmin and normal Admin accounts require
     * a password from the beginning.
     */
    password: {
      type: String,
      required: function () {
        return this.accountActivated === true;
      },
      select: false,
    },

    /* =========================================================
       MAIN SYSTEM ROLE
       ========================================================= */

    role: {
      type: String,
      enum: [
        "HOD",
        "Admin",
        "ManagementAdmin",
        "Technician",
      ],
      required: true,
      index: true,
    },

    /* =========================================================
       ADMIN DETAILS
       ========================================================= */

    /*
     * Used only by the normal operational Admin role.
     *
     * ManagementAdmin is intentionally kept as a separate
     * role and does not depend on adminLevel.
     */
    adminLevel: {
      type: String,
      enum: ["Staff", "Management", "AO", "Principal"],
      default: null,
      index: true,
    },

        /* =========================================================
       ADMINISTRATIVE DESIGNATION AND ACCESS CONTROL
       ========================================================= */

    // Official institutional designation.
    designation: {
      type: String,
      trim: true,
      default: null,
      maxlength: 100,
    },

    // Additional designation for Management Representatives.
    customDesignation: {
      type: String,
      trim: true,
      default: null,
      maxlength: 100,
    },

    // Name of the selected permission template.
permissionProfile: {
  type: String,
  enum: [
    "System Authority",
    "Oversight",
    "Full Access",
    "Custom Permissions",
  ],
  default: null,
},

    // Explicit permissions enforced by backend middleware.
    permissions: {
      type: [String],
      default: [],
    },

    // Identifies the trusted initial administrator.
    // Must only be assigned by the secure provisioning process.
    isInitialAdmin: {
      type: Boolean,
      default: false,
      immutable: true,
      select: false,
    },
    
    /* =========================================================
       HOD DETAILS
       ========================================================= */

    department: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
      index: true,
    },

    /*
     * Official faculty ID number.
     * Used mainly for HOD records.
     */
    facultyId: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },

    /*
     * Academic/joining year information entered by Admin.
     */
    academicYear: {
      type: String,
      trim: true,
      default: null,
    },

    /*
     * Faculty photograph.
     */
    photo: {
      url: {
        type: String,
        default: null,
      },

      publicId: {
        type: String,
        default: null,
      },

      originalName: {
        type: String,
        default: null,
      },
    },

    /* =========================================================
       TECHNICIAN DETAILS
       ========================================================= */

    techId: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },

    phone: {
      type: String,
      trim: true,
      default: null,
    },

    skills: {
      type: [String],
      default: [],
    },

    availabilityStatus: {
      type: String,
      enum: ["Available", "Busy", "Offline"],
      default: "Available",
      index: true,
    },

    activeJobCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    /* =========================================================
       ACCOUNT STATUS
       ========================================================= */

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    /*
     * TRUE:
     * Account is ready for normal login.
     *
     * FALSE:
     * HOD/Technician account has been created by Admin
     * but the user has not yet created their password.
     */
    accountActivated: {
      type: Boolean,
      default: true,
      index: true,
    },

    /*
     * One-time account activation token.
     */
    activationTokenHash: {
      type: String,
      select: false,
      default: null,
    },

    activationTokenExpiresAt: {
      type: Date,
      select: false,
      default: null,
    },

    /* =========================================================
       PASSWORD RESET OTP
       ========================================================= */

    otp: {
      type: String,
      select: false,
      default: null,
    },

    otpExpiresAt: {
      type: Date,
      select: false,
      default: null,
    },

    passwordReset: { type: passwordResetSchema, select: false },
    sessionVersion: { type: Number, default: 0, select: false },

    /* =========================================================
       ADMIN AUDIT
       ========================================================= */

    createdByAdmin: {
      type: Boolean,
      default: false,
    },

    lastLogin: {
      type: Date,
      default: null,
    },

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

/* =========================================================
   INDEXES
   ========================================================= */

// Email must be unique among active/non-deleted users.
userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: {
      isDeleted: false,
    },
  }
);

// Technician ID unique among active/non-deleted technicians.
userSchema.index(
  { techId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      role: "Technician",
      techId: { $type: "string" },
      isDeleted: false,
    },
  }
);

// Only one active HOD for each department.
userSchema.index(
  { role: 1, department: 1 },
  {
    unique: true,
    partialFilterExpression: {
      role: "HOD",
      department: { $type: "string" },
      isDeleted: false,
      isActive: true,
    },
  }
);

// Faculty ID should be unique among active HODs.
userSchema.index(
  { facultyId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      role: "HOD",
      facultyId: { $type: "string" },
      isDeleted: false,
    },
  }
);

/* =========================================================
   VALIDATION
   ========================================================= */

userSchema.pre("validate", function () {
  if (!this.email) {
    throw new Error("User must have email");
  }

  /* ---------------------------------------------------------
     HOD
     --------------------------------------------------------- */

  if (this.role === "HOD") {
    if (!this.department) {
      throw new Error("HOD must have a department");
    }

    /*
     * Only newly-created HOD accounts require facultyId.
     * This avoids breaking legacy HOD records when they are
     * deactivated/reactivated/edited.
     */
    if (this.isNew && !this.facultyId) {
      throw new Error("HOD must have facultyId");
    }
  }

  /* ---------------------------------------------------------
     ADMIN
     --------------------------------------------------------- */

  if (this.role === "Admin" && !this.adminLevel) {
    throw new Error("Admin must have an admin level");
  }

  /*
   * ManagementAdmin is intentionally a separate role.
   * It does NOT require adminLevel.
   */

  /* ---------------------------------------------------------
     TECHNICIAN
     --------------------------------------------------------- */

  if (this.role === "Technician" && !this.techId) {
    throw new Error("Technician must have techId");
  }

  /* ---------------------------------------------------------
     NON-ADMIN CLEANUP
     --------------------------------------------------------- */

  if (this.role !== "Admin") {
    this.adminLevel = null;
  }

  /* ---------------------------------------------------------
     NON-TECHNICIAN CLEANUP
     --------------------------------------------------------- */

  if (this.role !== "Technician") {
    this.availabilityStatus = "Offline";
    this.activeJobCount = 0;
    this.skills = [];
  }
});

/* =========================================================
   PASSWORD HASHING
   ========================================================= */

userSchema.pre("save", async function () {
  /*
   * HOD/Technician accounts created by Admin do not have
   * a password until activation.
   */
  if (!this.password) {
    return;
  }

  if (!this.isModified("password")) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 10);
});

/* =========================================================
   PASSWORD CHECK
   ========================================================= */

userSchema.methods.comparePassword = async function (plainPassword) {
  if (!this.password) {
    return false;
  }

  return bcrypt.compare(plainPassword, this.password);
};

/* =========================================================
   JSON CLEANUP
   ========================================================= */

userSchema.set("toJSON", {
  transform: function (doc, ret) {
    delete ret.password;
    delete ret.otp;
    delete ret.otpExpiresAt;
    delete ret.passwordReset;
    delete ret.sessionVersion;
    delete ret.activationTokenHash;
    delete ret.activationTokenExpiresAt;

    return ret;
  },
});

/* =========================================================
   EXPORT
   ========================================================= */

module.exports =
  mongoose.models.User ||
  mongoose.model("User", userSchema);
