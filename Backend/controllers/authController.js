require("dotenv").config();

const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const bcrypt = require("bcryptjs");
const PushSubscription = require("../models/PushSubscription");
const { hash, revokeSession, sessionVersionFilter } = require("../utils/session");

const {
  sendEmail,
  sendOTPEmail,
} = require("../utils/mailer");
/* =========================================================
   HELPERS
   ========================================================= */

const activeAccount = { isActive: true, accountActivated: true, isDeleted: { $ne: true } };
const resetLifetime = 5 * 60 * 1000;
const maxAttempts = 5;

const normalizeIdentifier = (value) => typeof value === "string" ? value.trim() : "";
const accountSearch = (identifier) => ({
  $or: [{ email: identifier.toLowerCase() }, { techId: identifier.toUpperCase() }],
});
const randomToken = () => crypto.randomBytes(32).toString("hex");
const codeDigest = (challenge, code) => crypto.createHmac("sha256", process.env.JWT_SECRET)
  .update("password-reset:" + challenge + ":" + code).digest("hex");
const validPassword = (password) => typeof password === "string" &&
  password.length >= 6 && Buffer.byteLength(password, "utf8") <= 72;

const invalidCredentials = (res) => res.status(401).json({ message: "Invalid credentials" });
const resetRequestReceived = (res) => res.json({ message: "If the account exists, an OTP has been sent" });
const invalidCode = (res) => res.status(400).json({ message: "Invalid or expired OTP" });
const expiredReset = (res) => res.status(410).json({ message: "Reset expired. Request a new code." });

/*
 * Hash an activation token before storing it in MongoDB.
 * The raw token is only sent to the user through email.
 */
const hashActivationToken = (token) =>
  crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

const createToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign(
    {
      id: user._id.toString(),
      userId: user._id.toString(),
      role: user.role,
      adminLevel: user.adminLevel || null,
      department: user.department || null,
      techId: user.techId || null,
      version: user.sessionVersion || 0,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d",
      jwtid: crypto.randomUUID(),
    }
  );
};

const getUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  adminLevel: user.adminLevel || null,
  department: user.department || null,
  facultyId: user.facultyId || null,
  academicYear: user.academicYear || null,
  photo: user.photo || null,
  techId: user.techId || null,
  phone: user.phone || null,
  skills: user.skills || [],

  availabilityStatus:
    user.role === "Technician"
      ? user.availabilityStatus || "Available"
      : null,

  activeJobCount:
    user.role === "Technician"
      ? user.activeJobCount || 0
      : 0,

  isActive: user.isActive,
  isEmailVerified: user.isEmailVerified,
  accountActivated:
    user.accountActivated !== false,
});

/* =========================================================
   LOGIN
   ========================================================= */

exports.login = async (req, res) => {
  try {
    const identifier = normalizeIdentifier(req.body?.identifier);
    const password = req.body?.password;
    if (!identifier || identifier.length > 254 || typeof password !== "string" || !password || Buffer.byteLength(password) > 72) {
      return invalidCredentials(res);
    }

    const user = await User.findOne({ ...activeAccount, ...accountSearch(identifier) })
      .select("+password +sessionVersion");
    if (!user || !(await user.comparePassword(password))) return invalidCredentials(res);

    const result = await User.updateOne({ _id: user._id, ...activeAccount, ...sessionVersionFilter(user.sessionVersion) },
      { $set: { lastLogin: new Date() } });
    if (!result.matchedCount) return invalidCredentials(res);

    res.set("Cache-Control", "no-store");
    return res.json({ message: "Login successful", token: createToken(user), user: getUserResponse(user) });
  } catch (error) {
    console.error("Login failed:", error.message);
    return res.status(500).json({ message: "Login failed" });
  }
};

exports.logout = async (req, res) => {
  await revokeSession(req.session);
  const endpoint = req.body?.endpoint;
  if (typeof endpoint === "string") {
    await PushSubscription.deleteOne({ userId: req.user.id, endpoint, sessionKey: req.session.key });
  }
  return res.sendStatus(204);
};

/* =========================================================
   ACTIVATE HOD ACCOUNT
   ========================================================= */

exports.activateHODAccount = async (req, res) => {
  try {
    const {
      token,
      newPassword,
      confirmPassword,
    } = req.body;

    if (!token || !newPassword || !confirmPassword) {
      return res.status(400).json({
        message:
          "Activation token, new password and confirm password are required",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match",
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        message:
          "Password must contain at least 6 characters",
      });
    }

    const tokenHash =
      hashActivationToken(token);

    const hod = await User.findOne({
      role: "HOD",
      isDeleted: false,
      activationTokenHash: tokenHash,
      activationTokenExpiresAt: {
        $gt: new Date(),
      },
    }).select(
      "+password +activationTokenHash +activationTokenExpiresAt"
    );

    if (!hod) {
      return res.status(400).json({
        message:
          "Invalid or expired activation link",
      });
    }

    if (hod.accountActivated) {
      return res.status(400).json({
        message:
          "This HOD account has already been activated. Please use the normal login.",
      });
    }

    hod.password = newPassword;
    hod.accountActivated = true;
    hod.isEmailVerified = true;

    hod.activationTokenHash = null;
    hod.activationTokenExpiresAt = null;

    await hod.save();

    return res.status(200).json({
      message:
        "HOD account activated successfully. You can now log in.",
    });
  } catch (err) {
    console.error(
      "ACTIVATE HOD ACCOUNT ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to activate HOD account",
    });
  }
};

/* =========================================================
   VERIFY HOD ACTIVATION TOKEN
   ========================================================= */

exports.verifyHODActivationToken = async (
  req,
  res
) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({
        message: "Activation token is required",
      });
    }

    const tokenHash =
      hashActivationToken(token);

    const hod = await User.findOne({
      role: "HOD",
      isDeleted: false,
      activationTokenHash: tokenHash,
      activationTokenExpiresAt: {
        $gt: new Date(),
      },
    }).select(
      "name email department facultyId accountActivated"
    );

    if (!hod) {
      return res.status(400).json({
        message:
          "Invalid or expired activation link",
      });
    }

    if (hod.accountActivated) {
      return res.status(400).json({
        message:
          "This HOD account has already been activated",
      });
    }

    return res.status(200).json({
      valid: true,

      hod: {
        name: hod.name,
        email: hod.email,
        department: hod.department,
        facultyId: hod.facultyId || null,
      },
    });
  } catch (err) {
    console.error(
      "VERIFY HOD ACTIVATION ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to verify activation link",
    });
  }
};

/* =========================================================
   ACTIVATE TECHNICIAN ACCOUNT
   ========================================================= */

exports.activateTechnicianAccount = async (req, res) => {
  try {
    const {
      token,
      newPassword,
      confirmPassword,
    } = req.body;

    if (!token || !newPassword || !confirmPassword) {
      return res.status(400).json({
        message:
          "Activation token, new password and confirm password are required",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match",
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        message:
          "Password must contain at least 6 characters",
      });
    }

    const tokenHash =
      hashActivationToken(token);

    const technician = await User.findOne({
      role: "Technician",
      isDeleted: false,
      activationTokenHash: tokenHash,
      activationTokenExpiresAt: {
        $gt: new Date(),
      },
    }).select(
      "+password +activationTokenHash +activationTokenExpiresAt"
    );

    if (!technician) {
      return res.status(400).json({
        message:
          "Invalid or expired activation link",
      });
    }

    if (technician.accountActivated) {
      return res.status(400).json({
        message:
          "This technician account has already been activated. Please use the normal login.",
      });
    }

    technician.password = newPassword;
    technician.accountActivated = true;
    technician.isEmailVerified = true;
    technician.activationTokenHash = null;
    technician.activationTokenExpiresAt = null;

    await technician.save();

    return res.status(200).json({
      message:
        "Technician account activated successfully. You can now log in.",
    });
  } catch (err) {
    console.error(
      "ACTIVATE TECHNICIAN ACCOUNT ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to activate technician account",
    });
  }
};

/* =========================================================
   VERIFY TECHNICIAN ACTIVATION TOKEN
   ========================================================= */

exports.verifyTechnicianActivationToken = async (
  req,
  res
) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({
        message: "Activation token is required",
      });
    }

    const tokenHash =
      hashActivationToken(token);

    const technician = await User.findOne({
      role: "Technician",
      isDeleted: false,
      activationTokenHash: tokenHash,
      activationTokenExpiresAt: {
        $gt: new Date(),
      },
    }).select(
      "name email techId department phone accountActivated"
    );

    if (!technician) {
      return res.status(400).json({
        message:
          "Invalid or expired activation link",
      });
    }

    if (technician.accountActivated) {
      return res.status(400).json({
        message:
          "This technician account has already been activated",
      });
    }

    return res.status(200).json({
      valid: true,

      technician: {
        name: technician.name,
        email: technician.email,
        techId: technician.techId || null,
        department: technician.department || null,
        phone: technician.phone || null,
      },
    });
  } catch (err) {
    console.error(
      "VERIFY TECHNICIAN ACTIVATION ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to verify activation link",
    });
  }
};

/* =========================================================
   ACTIVATE MANAGEMENT ADMIN ACCOUNT
   ========================================================= */

exports.activateManagementAdminAccount = async (
  req,
  res
) => {
  try {
    const {
      token,
      newPassword,
      confirmPassword,
    } = req.body;

    if (!token || !newPassword || !confirmPassword) {
      return res.status(400).json({
        message:
          "Activation token, new password and confirm password are required",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match",
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        message:
          "Password must contain at least 6 characters",
      });
    }

    const tokenHash =
      hashActivationToken(token);

    const managementAdmin = await User.findOne({
      role: "ManagementAdmin",
      isDeleted: false,
      activationTokenHash: tokenHash,
      activationTokenExpiresAt: {
        $gt: new Date(),
      },
    }).select(
      "+password +activationTokenHash +activationTokenExpiresAt"
    );

    if (!managementAdmin) {
      return res.status(400).json({
        message:
          "Invalid or expired activation link",
      });
    }

    if (managementAdmin.accountActivated) {
      return res.status(400).json({
        message:
          "This Management Representative account has already been activated. Please use the normal login.",
      });
    }

    managementAdmin.password = newPassword;
    managementAdmin.accountActivated = true;
    managementAdmin.isEmailVerified = true;

    managementAdmin.activationTokenHash = null;
    managementAdmin.activationTokenExpiresAt = null;

    await managementAdmin.save();

    return res.status(200).json({
      message:
        "Management Representative account activated successfully. You can now log in.",
    });
  } catch (err) {
    console.error(
      "ACTIVATE MANAGEMENT ADMIN ACCOUNT ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to activate Management Representative account",
    });
  }
};

/* =========================================================
   VERIFY MANAGEMENT ADMIN ACTIVATION TOKEN
   ========================================================= */

exports.verifyManagementAdminActivationToken = async (
  req,
  res
) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({
        message: "Activation token is required",
      });
    }

    const tokenHash =
      hashActivationToken(token);

    const managementAdmin = await User.findOne({
      role: "ManagementAdmin",
      isDeleted: false,
      activationTokenHash: tokenHash,
      activationTokenExpiresAt: {
        $gt: new Date(),
      },
    }).select(
      "name email adminLevel accountActivated"
    );

    if (!managementAdmin) {
      return res.status(400).json({
        message:
          "Invalid or expired activation link",
      });
    }

    if (managementAdmin.accountActivated) {
      return res.status(400).json({
        message:
          "This Management Representative account has already been activated",
      });
    }

    return res.status(200).json({
      valid: true,

      managementAdmin: {
        name: managementAdmin.name,
        email: managementAdmin.email,
        adminLevel:
          managementAdmin.adminLevel || "Management",
      },
    });
  } catch (err) {
    console.error(
      "VERIFY MANAGEMENT ADMIN ACTIVATION ERROR:",
      err
    );

    return res.status(500).json({
      message:
        "Unable to verify activation link",
    });
  }
};
/* =========================================================
   ACTIVATE ADMIN ACCOUNT
   ========================================================= */

exports.activateAdminAccount = async (req, res) => {
  try {
    const {
      token,
      newPassword,
      confirmPassword,
    } = req.body;

    if (!token || !newPassword || !confirmPassword) {
      return res.status(400).json({
        message:
          "Activation token, new password and confirm password are required",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match",
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        message: "Password must contain at least 6 characters",
      });
    }

    const tokenHash = hashActivationToken(token);

    const admin = await User.findOne({
      role: "Admin",
      isDeleted: false,
      accountActivated: false,
      activationTokenHash: tokenHash,
      activationTokenExpiresAt: {
        $gt: new Date(),
      },
    }).select(
      "+password +activationTokenHash +activationTokenExpiresAt"
    );

    if (!admin) {
      return res.status(400).json({
        message: "Invalid or expired activation link",
      });
    }

    admin.password = newPassword;
    admin.accountActivated = true;
    admin.isEmailVerified = true;
    admin.activationTokenHash = null;
    admin.activationTokenExpiresAt = null;

    await admin.save();

    return res.status(200).json({
      message:
        "Administrator account activated successfully. You can now log in.",
    });
  } catch (err) {
    console.error("ACTIVATE ADMIN ACCOUNT ERROR:", err);

    return res.status(500).json({
      message: "Unable to activate administrator account",
    });
  }
};


/* =========================================================
   VERIFY ADMIN ACTIVATION TOKEN
   ========================================================= */

exports.verifyAdminActivationToken = async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({
        message: "Activation token is required",
      });
    }

    const tokenHash = hashActivationToken(token);

    const admin = await User.findOne({
      role: "Admin",
      isDeleted: false,
      accountActivated: false,
      activationTokenHash: tokenHash,
      activationTokenExpiresAt: {
        $gt: new Date(),
      },
    }).select("name email designation customDesignation");

    if (!admin) {
      return res.status(400).json({
        message: "Invalid or expired activation link",
      });
    }

    return res.status(200).json({
      valid: true,
      admin: {
        name: admin.name,
        email: admin.email,
        designation: admin.designation || null,
        customDesignation: admin.customDesignation || null,
      },
    });
  } catch (err) {
    console.error("VERIFY ADMIN ACTIVATION ERROR:", err);

    return res.status(500).json({
      message: "Unable to verify activation link",
    });
  }
};
exports.forgotPassword = async (req, res) => {
  const identifier = normalizeIdentifier(req.body?.identifier);
  if (!identifier || identifier.length > 254) return resetRequestReceived(res);

  const now = new Date();
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const challenge = randomToken();
  const user = await User.findOneAndUpdate({
    ...activeAccount,
    $and: [accountSearch(identifier), { $or: [
      { "passwordReset.requestedAt": { $exists: false } },
      { "passwordReset.requestedAt": { $lte: new Date(now.getTime() - 60_000) } },
    ] }],
    $or: [{ "passwordReset.tokenHash": { $exists: false } }, { "passwordReset.expiresAt": { $lte: now } }],
  }, { $set: { passwordReset: {
    challenge, codeHash: codeDigest(challenge, code), attempts: 0,
    requestedAt: now, expiresAt: new Date(now.getTime() + resetLifetime),
  } } }, { projection: { email: 1 } });

  if (user) {
    try {
      await sendOTPEmail(user.email, code);
    } catch (error) {
      await User.updateOne({ _id: user._id, "passwordReset.challenge": challenge }, { $unset: { passwordReset: 1 } });
      console.error("Password reset email could not be sent:", error.message);
    }
  }
  return resetRequestReceived(res);
};

exports.verifyForgotOTP = async (req, res) => {
  const identifier = normalizeIdentifier(req.body?.identifier);
  const otp = req.body?.otp;
  if (!identifier || identifier.length > 254 || typeof otp !== "string" || !/^\d{6}$/.test(otp)) return invalidCode(res);

  const user = await User.findOne({ ...activeAccount, ...accountSearch(identifier) })
    .select("+passwordReset").lean();
  const state = user?.passwordReset;
  if (!state?.codeHash) return invalidCode(res);

  const digest = codeDigest(state.challenge, otp);
  const filter = {
    _id: user._id, ...activeAccount, "passwordReset.challenge": state.challenge,
    "passwordReset.expiresAt": { $gt: new Date() },
    "passwordReset.attempts": { $lt: maxAttempts },
    "passwordReset.codeHash": state.codeHash,
  };
  if (!crypto.timingSafeEqual(Buffer.from(digest, "hex"), Buffer.from(state.codeHash, "hex"))) {
    await User.updateOne(filter, { $inc: { "passwordReset.attempts": 1 } });
    return invalidCode(res);
  }

  const resetToken = randomToken();
  const result = await User.updateOne(filter, {
    $unset: { "passwordReset.codeHash": 1 },
    $set: { "passwordReset.tokenHash": hash(resetToken) },
  });
  if (!result.modifiedCount) return invalidCode(res);

  res.set("Cache-Control", "no-store");
  return res.json({ message: "OTP verified", resetToken });
};

exports.resetPassword = async (req, res) => {
  const identifier = normalizeIdentifier(req.body?.identifier);
  const { resetToken, newPassword } = req.body || {};
  if (!identifier || identifier.length > 254 || typeof resetToken !== "string" || !/^[a-f0-9]{64}$/.test(resetToken)) {
    return expiredReset(res);
  }
  if (!validPassword(newPassword)) {
    return res.status(400).json({ message: "Use at least 6 characters and at most 72 bytes for the password." });
  }

  const filter = {
    ...activeAccount, ...accountSearch(identifier),
    "passwordReset.tokenHash": hash(resetToken),
    "passwordReset.expiresAt": { $gt: new Date() },
  };
  if (!(await User.exists(filter))) return expiredReset(res);

  const password = await bcrypt.hash(newPassword, 10);
  filter["passwordReset.expiresAt"].$gt = new Date();
  const result = await User.updateOne(filter, {
    $set: { password },
    $unset: { passwordReset: 1 },
    $inc: { sessionVersion: 1 },
  });
  if (!result.modifiedCount) return expiredReset(res);
  return res.json({ message: "Password reset successfully" });
};

exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};
  if (typeof currentPassword !== "string" || !validPassword(newPassword) || newPassword !== confirmPassword) {
    return res.status(400).json({ message: "Enter the current password and a matching new password of 6 characters to 72 bytes." });
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({ message: "Your new password must differ from your current password." });
  }

  const user = await User.findOne({ _id: req.user.id, ...activeAccount }).select("+password +sessionVersion");
  if (!user || !(await user.comparePassword(currentPassword))) {
    return res.status(400).json({ message: "Current password is incorrect." });
  }

  const result = await User.updateOne(
    { _id: user._id, ...activeAccount, ...sessionVersionFilter(user.sessionVersion) },
    { $set: { password: await bcrypt.hash(newPassword, 10) }, $unset: { passwordReset: 1 }, $inc: { sessionVersion: 1 } }
  );
  if (!result.modifiedCount) return res.status(409).json({ message: "The account changed. Please sign in again." });
  return res.json({ message: "Password changed. Please sign in again." });
};
