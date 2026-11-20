const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema(
  {
    /*
     * Email or technician ID entered by the user.
     *
     * Examples:
     * user@example.com
     * TECH001
     */
    identifier: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    /*
     * Actual account email where the OTP is sent.
     */
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    /*
     * V2 system roles.
     */
    role: {
      type: String,
      enum: ["HOD", "Admin", "Technician"],
      required: true,
      index: true,
    },

    /*
     * Six-digit OTP.
     */
    otp: {
      type: String,
      required: true,
      index: true,
    },

    /*
     * V2 only uses OTP for password recovery.
     */
    purpose: {
      type: String,
      enum: ["forgot_password"],
      required: true,
      index: true,
    },

    /*
     * OTP automatically becomes invalid after this time.
     *
     * TTL index is defined below.
     */
    expiresAt: {
      type: Date,
      required: true,
    },

    /*
     * Becomes true after successful OTP verification.
     */
    verified: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

/*
 * Automatically remove expired OTP documents.
 *
 * This is the only index definition for expiresAt.
 */
otpSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

/*
 * Fast OTP lookup.
 */
otpSchema.index({
  identifier: 1,
  role: 1,
  purpose: 1,
  otp: 1,
  verified: 1,
});

/*
 * Allows active/unverified OTP lookup
 * per identity + role + purpose.
 *
 * The controller deletes the previous OTP
 * before creating a new one.
 */
otpSchema.index(
  {
    identifier: 1,
    role: 1,
    purpose: 1,
    verified: 1,
  },
  {
    unique: false,
    partialFilterExpression: {
      verified: false,
    },
  }
);

module.exports =
  mongoose.models.OTP ||
  mongoose.model("OTP", otpSchema);