const pagination = require("../utils/pagination");
const crypto = require("crypto");
const User = require("../models/User");
const Complaint = require("../models/complaint");
const { sendEmail } = require("../utils/mailer");
const { presentTicket } = require("../utils/ticketMedia");
const { activeAssignments, withTechnicianWorkload } = require("../utils/technicianWorkload");

const {
  ALL_PERMISSIONS,
  PERMISSION_PROFILES,
  OPTIONAL_OVERSIGHT_PERMISSIONS,
} = require("../config/adminpermissions");

const {
  validatePermissionAssignment,
  getProfilePermissions,
} = require("../utils/adminAccess");

// ============================================================
// HELPERS
// ============================================================

const ALLOWED_DEPARTMENTS = ["cse", "ece", "eee", "civil"];

function normalizeSkills(skills) {
  if (Array.isArray(skills)) {
    return skills
      .map((skill) => String(skill).trim().toLowerCase())
      .filter(Boolean);
  }

  if (typeof skills === "string") {
    return skills
      .split(",")
      .map((skill) => skill.trim().toLowerCase())
      .filter(Boolean);
  }

  return [];
}

function normalizeDepartment(department) {
  return department
    ? String(department).trim().toLowerCase()
    : null;
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function normalizeFacultyId(facultyId) {
  return String(facultyId || "").trim().toUpperCase();
}

/*
 * Creates a secure random activation token.
 *
 * The raw token is sent only through email.
 * Only the SHA-256 hash is stored in MongoDB.
 */
function generateActivationToken() {
  const rawToken = crypto.randomBytes(32).toString("hex");

  const tokenHash = crypto
    .createHash("sha256")
    .update(rawToken)
    .digest("hex");

  return {
    rawToken,
    tokenHash,
  };
}

/*
 * Sends the HOD account activation email.
 */
async function sendHODActivationEmail({
  email,
  name,
  department,
  activationToken,
}) {
  const frontendBaseUrl =
    process.env.FRONTEND_URL ||
    process.env.CLIENT_URL ||
    "http://localhost:5173";

  const activationUrl =
    `${frontendBaseUrl}/hod/activate?token=${encodeURIComponent(
      activationToken
    )}`;

  await sendEmail({
    to: email,

    subject:
      "KAIZEN — HOD Account Activation",

    text: `
Dear ${name},

An HOD account has been created for you by the administration of IIET Complaint Management System.

Department: ${department.toUpperCase()}
Email: ${email}

Please use the following link to activate your account and create your own password:

${activationUrl}

This activation link will expire in 24 hours.

If you did not expect this email, please contact the system administrator.

KAIZEN | Small Fixes, Better Campus.
<br />
IIET Maintenance System
<br />
Indira Gandhi Institute of Engineering and Technology`,

    html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>IIET HOD Account Activation</title>
</head>

<body style="
  margin: 0;
  padding: 0;
  background: #f4f6f8;
  font-family: Arial, Helvetica, sans-serif;
">

  <div style="
    max-width: 620px;
    margin: 40px auto;
    background: #ffffff;
    border-radius: 14px;
    padding: 34px;
    box-shadow: 0 4px 18px rgba(0,0,0,0.08);
  ">

    <h2 style="
      margin-top: 0;
      color: #111827;
    ">
KAIZEN    </h2>

    <p style="
      color: #374151;
      font-size: 15px;
      line-height: 1.6;
    ">
      Dear <strong>${name}</strong>,
    </p>

    <p style="
      color: #4b5563;
      font-size: 15px;
      line-height: 1.6;
    ">
      An HOD account has been created for you by the administration.
      Please activate your account by creating your own password.
    </p>

    <div style="
      background: #f3f4f6;
      border-radius: 10px;
      padding: 18px;
      margin: 24px 0;
    ">

      <p style="
        margin: 5px 0;
        color: #374151;
      ">
        <strong>Department:</strong>
        ${department.toUpperCase()}
      </p>

      <p style="
        margin: 5px 0;
        color: #374151;
      ">
        <strong>Email:</strong>
        ${email}
      </p>

    </div>

    <div style="
      text-align: center;
      margin: 30px 0;
    ">

      <a
        href="${activationUrl}"
        style="
          display: inline-block;
          background: #111827;
          color: #ffffff;
          text-decoration: none;
          padding: 13px 24px;
          border-radius: 8px;
          font-weight: bold;
        "
      >
        Activate HOD Account
      </a>

    </div>

    <p style="
      color: #6b7280;
      font-size: 14px;
      line-height: 1.6;
    ">
      This activation link will expire in
      <strong>24 hours</strong>.
    </p>

    <p style="
      color: #6b7280;
      font-size: 14px;
      line-height: 1.6;
    ">
      If you did not expect this email, please contact the system
      administrator.
    </p>

    <hr style="
      border: none;
      border-top: 1px solid #e5e7eb;
      margin: 28px 0;
    " />

    <p style="
      color: #9ca3af;
      font-size: 12px;
      margin: 0;
    ">
KAIZEN | Small Fixes, Better Campus.
<br />
IIET Maintenance System
<br />
Indira Gandhi Institute of Engineering and Technology    </p>

  </div>

</body>
</html>
`,
  });
}

/*
 * Sends the Technician account activation email.
 */
async function sendTechnicianActivationEmail({
  email,
  name,
  techId,
  department,
  activationToken,
}) {
  const frontendBaseUrl =
    process.env.FRONTEND_URL ||
    process.env.CLIENT_URL ||
    "http://localhost:5173";

  const activationUrl =
    `${frontendBaseUrl}/technician/activate?token=${encodeURIComponent(
      activationToken
    )}`;

  await sendEmail({
    to: email,

subject: "KAIZEN — Technician Account Activation",

text: `
Dear ${name},

A Technician account has been created for you by the administration of IIET Complaint Management System.

Technician ID: ${techId}
Department: ${department ? department.toUpperCase() : "Not Assigned"}
Email: ${email}

Please use the following link to activate your account and create your own password:

${activationUrl}

This activation link will expire in 24 hours.

If you did not expect this email, please contact the system administrator.

KAIZEN | Small Fixes, Better Campus.
<br />
IIET Maintenance System
<br />
Indira Gandhi Institute of Engineering and Technology`,

    html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>IIET Technician Account Activation</title>
</head>

<body style="
  margin: 0;
  padding: 0;
  background: #f4f6f8;
  font-family: Arial, Helvetica, sans-serif;
">

  <div style="
    max-width: 620px;
    margin: 40px auto;
    background: #ffffff;
    border-radius: 14px;
    padding: 34px;
    box-shadow: 0 4px 18px rgba(0,0,0,0.08);
  ">

    <h2 style="
      margin-top: 0;
      color: #111827;
    ">
KAIZEN    </h2>

    <p style="
      color: #374151;
      font-size: 15px;
      line-height: 1.6;
    ">
      Dear <strong>${name}</strong>,
    </p>

    <p style="
      color: #4b5563;
      font-size: 15px;
      line-height: 1.6;
    ">
      A Technician account has been created for you by the
      administration. Please activate your account by creating
      your own password.
    </p>

    <div style="
      background: #f3f4f6;
      border-radius: 10px;
      padding: 18px;
      margin: 24px 0;
    ">

      <p style="
        margin: 5px 0;
        color: #374151;
      ">
        <strong>Technician ID:</strong>
        ${techId}
      </p>

      <p style="
        margin: 5px 0;
        color: #374151;
      ">
        <strong>Department:</strong>
        ${department ? department.toUpperCase() : "Not Assigned"}
      </p>

      <p style="
        margin: 5px 0;
        color: #374151;
      ">
        <strong>Email:</strong>
        ${email}
      </p>

    </div>

    <div style="
      text-align: center;
      margin: 30px 0;
    ">

      <a
        href="${activationUrl}"
        style="
          display: inline-block;
          background: #111827;
          color: #ffffff;
          text-decoration: none;
          padding: 13px 24px;
          border-radius: 8px;
          font-weight: bold;
        "
      >
        Activate Technician Account
      </a>

    </div>

    <p style="
      color: #6b7280;
      font-size: 14px;
      line-height: 1.6;
    ">
      This activation link will expire in
      <strong>24 hours</strong>.
    </p>

    <p style="
      color: #6b7280;
      font-size: 14px;
      line-height: 1.6;
    ">
      If you did not expect this email, please contact the system
      administrator.
    </p>

    <hr style="
      border: none;
      border-top: 1px solid #e5e7eb;
      margin: 28px 0;
    " />

    <p style="
      color: #9ca3af;
      font-size: 12px;
      margin: 0;
    ">
KAIZEN | Small Fixes, Better Campus.
<br />
IIET Maintenance System
<br />
Indira Gandhi Institute of Engineering and Technology    </p>

  </div>

</body>
</html>
`,
  });
}

/*
 * Sends the Management Representative account activation email.
 */
async function sendManagementAdminActivationEmail({
  email,
  name,
  activationToken,
}) {
  const frontendBaseUrl =
    process.env.FRONTEND_URL ||
    process.env.CLIENT_URL ||
    "http://localhost:5173";

  const activationUrl =
    `${frontendBaseUrl}/management-admin/activate?token=${encodeURIComponent(
      activationToken
    )}`;

  await sendEmail({
    to: email,

subject:
  "KAIZEN — Management Account Activation",

text: `
Dear ${name},

A Management Representative account has been created for you by the administration of IIET Complaint Management System.

Email: ${email}

Please use the following link to activate your account and create your own password:

${activationUrl}

This activation link will expire in 24 hours.

If you did not expect this email, please contact the system administrator.

KAIZEN | Small Fixes, Better Campus.
IIET Maintenance System
Indira Gandhi Institute of Engineering and Technology`,
    html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
<title>KAIZEN — Management Account Activation</title>
</head>

<body style="
  margin: 0;
  padding: 0;
  background: #f4f6f8;
  font-family: Arial, Helvetica, sans-serif;
">

  <div style="
    max-width: 620px;
    margin: 40px auto;
    background: #ffffff;
    border-radius: 14px;
    padding: 34px;
    box-shadow: 0 4px 18px rgba(0,0,0,0.08);
  ">

    <h2 style="
      margin-top: 0;
      color: #111827;
    ">
KAIZEN
    </h2>

    <p style="
      color: #374151;
      font-size: 15px;
      line-height: 1.6;
    ">
      Dear <strong>${name}</strong>,
    </p>

    <p style="
      color: #4b5563;
      font-size: 15px;
      line-height: 1.6;
    ">
      A Management Representative account has been created for you
      by the administration. Please activate your account by creating
      your own password.
    </p>

    <div style="
      background: #f3f4f6;
      border-radius: 10px;
      padding: 18px;
      margin: 24px 0;
    ">

      <p style="
        margin: 5px 0;
        color: #374151;
      ">
        <strong>Role:</strong>
        Management Representative
      </p>

      <p style="
        margin: 5px 0;
        color: #374151;
      ">
        <strong>Email:</strong>
        ${email}
      </p>

    </div>

    <div style="
      text-align: center;
      margin: 30px 0;
    ">

      <a
        href="${activationUrl}"
        style="
          display: inline-block;
          background: #111827;
          color: #ffffff;
          text-decoration: none;
          padding: 13px 24px;
          border-radius: 8px;
          font-weight: bold;
        "
      >
        Activate Management Account
      </a>

    </div>

    <p style="
      color: #6b7280;
      font-size: 14px;
      line-height: 1.6;
    ">
      This activation link will expire in
      <strong>24 hours</strong>.
    </p>

    <p style="
      color: #6b7280;
      font-size: 14px;
      line-height: 1.6;
    ">
      If you did not expect this email, please contact the system
      administrator.
    </p>

    <hr style="
      border: none;
      border-top: 1px solid #e5e7eb;
      margin: 28px 0;
    " />

    <p style="
      color: #9ca3af;
      font-size: 12px;
      margin: 0;
    ">
KAIZEN | Small Fixes, Better Campus.
<br />
IIET Maintenance System
<br />
Indira Gandhi Institute of Engineering and Technology  </p>

  </div>

</body>
</html>
`,
  });
}
/*
 * Sends an administrator account activation email.
 * The administrator creates their own password through the link.
 */
async function sendAdministratorActivationEmail({
  email,
  name,
  designation,
  customDesignation,
  activationToken,
}) {
  const frontendBaseUrl =
    process.env.FRONTEND_URL ||
    process.env.CLIENT_URL ||
    "http://localhost:5173";

  const activationUrl =
    `${frontendBaseUrl}/admin/activate?token=${encodeURIComponent(
      activationToken
    )}`;

  const displayDesignation =
    designation === "Management Representative"
      ? customDesignation
      : designation;

  await sendEmail({
    to: email,
    subject: "KAIZEN — Administrator Account Activation",
    text: `
Dear ${name},

An administrator account has been created for you for the IIET Maintenance System.

Designation: ${displayDesignation}
Email: ${email}

Use the following link to activate your account and create your password:

${activationUrl}

This activation link expires in 24 hours.

KAIZEN | Small Fixes, Better Campus.
Indira Gandhi Institute of Engineering and Technology
`,
    html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>KAIZEN — Administrator Account Activation</title>
</head>
<body style="font-family: Arial, Helvetica, sans-serif; background: #f4f6f8; padding: 24px;">
  <div style="max-width: 600px; margin: 20px auto; background: #ffffff; border-radius: 12px; padding: 30px;">
    <h2 style="color: #111827;">KAIZEN</h2>

    <p>Dear <strong>${name}</strong>,</p>

    <p>An administrator account has been created for you.</p>

    <p>
      <strong>Designation:</strong> ${displayDesignation}<br />
      <strong>Email:</strong> ${email}
    </p>

    <p>Use the button below to activate your account and create your password.</p>

    <p style="text-align: center; margin: 30px 0;">
      <a
        href="${activationUrl}"
        style="display: inline-block; background: #111827; color: #ffffff; text-decoration: none; padding: 13px 24px; border-radius: 8px; font-weight: bold;"
      >
        Activate Administrator Account
      </a>
    </p>

    <p style="color: #6b7280; font-size: 14px;">
      This activation link expires in 24 hours.
    </p>

    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 25px 0;" />

    <p style="color: #9ca3af; font-size: 12px;">
      KAIZEN | Small Fixes, Better Campus.<br />
      IIET Maintenance System<br />
      Indira Gandhi Institute of Engineering and Technology
    </p>
  </div>
</body>
</html>
`,
  });
}

// ============================================================
// TECHNICIAN MANAGEMENT
// ============================================================

exports.addTechnician = async (req, res) => {
  try {
    const {
      techId,
      name,
      email,
      phone,
      department,
      skills,
    } = req.body;

    if (!techId || !name || !email) {
      return res.status(400).json({
        message:
          "Tech ID, name and email are required",
      });
    }

    const normalizedTechId =
      String(techId).trim().toUpperCase();

    const normalizedEmail =
      normalizeEmail(email);

    const normalizedDepartment =
      normalizeDepartment(department);

    const existingTechId =
      await User.findOne({
        techId: normalizedTechId,
        role: "Technician",
        isDeleted: false,
      });

    if (existingTechId) {
      return res.status(400).json({
        message: "Technician ID already exists",
      });
    }

    const existingEmail =
      await User.findOne({
        email: normalizedEmail,
        isDeleted: false,
      });

    if (existingEmail) {
      return res.status(400).json({
        message: "Email already exists",
      });
    }

    const {
      rawToken,
      tokenHash,
    } = generateActivationToken();

    const activationExpiry =
      new Date(
        Date.now() + 24 * 60 * 60 * 1000
      );

    const technician =
      await User.create({
        name: String(name).trim(),

        email: normalizedEmail,

        role: "Technician",

        techId: normalizedTechId,

        phone: phone
          ? String(phone).trim()
          : "",

        department:
          normalizedDepartment,

        skills:
          normalizeSkills(skills),

        availabilityStatus:
          "Available",

        activeJobCount: 0,

        isActive: true,

        isEmailVerified: false,

        accountActivated: false,

        activationTokenHash:
          tokenHash,

        activationTokenExpiresAt:
          activationExpiry,

        createdByAdmin: true,

        isDeleted: false,
      });

    try {
      await sendTechnicianActivationEmail({
        email: normalizedEmail,
        name: String(name).trim(),
        techId: normalizedTechId,
        department:
          normalizedDepartment,
        activationToken: rawToken,
      });
    } catch (emailError) {
      await User.deleteOne({
        _id: technician._id,
      });

      console.error(
        "Technician activation email failed:",
        emailError
      );

      return res.status(500).json({
        message:
          "Technician account could not be created because the activation email could not be sent.",
      });
    }

    return res.status(201).json({
      message:
        "Technician account created successfully. Activation email sent.",
      technician,
    });
  } catch (err) {
    console.error(
      "addTechnician error:",
      err
    );

    if (err.code === 11000) {
      return res.status(400).json({
        message:
          "Technician ID or email already exists",
      });
    }

    return res.status(500).json({
      message:
        "Failed to create technician",
    });
  }
};


exports.getTechnicians = async (
  req,
  res
) => {
  try {
    const technicians =
      await User.find({
        role: "Technician",
        isDeleted: false,
      })
        .select(
          "-password -otp -otpExpiresAt -activationTokenHash -activationTokenExpiresAt"
        )
        .sort({
          createdAt: -1,
        })
        .lean();

    return res.json(
      await withTechnicianWorkload(technicians)
    );
  } catch (err) {
    console.error(
      "getTechnicians error:",
      err
    );

    return res.status(500).json({
      message:
        "Failed to fetch technicians",
    });
  }
};


exports.getTechnician = async (
  req,
  res
) => {
  try {
    const technician =
      await User.findOne({
        _id: req.params.id,
        role: "Technician",
        isDeleted: false,
      })
        .select(
          "-password -otp -otpExpiresAt -activationTokenHash -activationTokenExpiresAt"
        )
        .lean();

    if (!technician) {
      return res.status(404).json({
        message:
          "Technician not found",
      });
    }

    return res.json(
      (await withTechnicianWorkload([technician]))[0]
    );
  } catch (err) {
    console.error(
      "getTechnician error:",
      err
    );

    return res.status(500).json({
      message:
        "Failed to fetch technician",
    });
  }
};


exports.updateTechnician = async (
  req,
  res
) => {
  try {
    const {
      name,
      email,
      phone,
      department,
      skills,
      availabilityStatus,
    } = req.body;

    const technician =
      await User.findOne({
        _id: req.params.id,
        role: "Technician",
        isDeleted: false,
      });

    if (!technician) {
      return res.status(404).json({
        message:
          "Technician not found",
      });
    }

    if (email !== undefined) {
      const normalizedEmail =
        normalizeEmail(email);

      const existingEmail =
        await User.findOne({
          email: normalizedEmail,
          _id: {
            $ne: technician._id,
          },
          isDeleted: false,
        });

      if (existingEmail) {
        return res.status(400).json({
          message:
            "Email already exists",
        });
      }

      technician.email =
        normalizedEmail;
    }

    if (name !== undefined) {
      technician.name =
        String(name).trim();
    }

    if (phone !== undefined) {
      technician.phone =
        String(phone).trim();
    }

    if (department !== undefined) {
      technician.department =
        normalizeDepartment(
          department
        );
    }

    if (skills !== undefined) {
      technician.skills =
        normalizeSkills(skills);
    }

    if (
      availabilityStatus !==
      undefined
    ) {
      const allowedStatuses = [
        "Available",
        "Busy",
        "Offline",
      ];

      if (
        !allowedStatuses.includes(
          availabilityStatus
        )
      ) {
        return res.status(400).json({
          message:
            "Invalid availability status",
        });
      }

      technician.availabilityStatus =
        availabilityStatus;
    }

    await technician.save();

    return res.json({
      message:
        "Technician updated successfully",
      technician,
    });
  } catch (err) {
    console.error(
      "updateTechnician error:",
      err
    );

    if (err.code === 11000) {
      return res.status(400).json({
        message:
          "Email or technician ID already exists",
      });
    }

    return res.status(500).json({
      message:
        "Failed to update technician",
    });
  }
};


exports.resendTechnicianActivation =
  async (req, res) => {
    try {
      const technician =
        await User.findOne({
          _id: req.params.id,
          role: "Technician",
          isDeleted: false,
        }).select(
          "+activationTokenHash +activationTokenExpiresAt"
        );

      if (!technician) {
        return res.status(404).json({
          message:
            "Technician not found",
        });
      }

      if (technician.accountActivated) {
        return res.status(400).json({
          message:
            "This technician account has already been activated.",
        });
      }

      const {
        rawToken,
        tokenHash,
      } = generateActivationToken();

      technician.activationTokenHash =
        tokenHash;

      technician.activationTokenExpiresAt =
        new Date(
          Date.now() +
            24 * 60 * 60 * 1000
        );

      await technician.save();

      await sendTechnicianActivationEmail({
        email: technician.email,
        name: technician.name,
        techId: technician.techId,
        department:
          technician.department,
        activationToken: rawToken,
      });

      return res.json({
        message:
          "Technician activation email sent successfully",
      });
    } catch (err) {
      console.error(
        "resendTechnicianActivation error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to resend technician activation email",
      });
    }
  };


exports.deactivateTechnician =
  async (req, res) => {
    try {
      const technician =
        await User.findOne({
          _id: req.params.id,
          role: "Technician",
          isDeleted: false,
        });

      if (!technician) {
        return res.status(404).json({
          message:
            "Technician not found",
        });
      }

      if (await Complaint.exists(activeAssignments(technician._id))) {
        return res.status(400).json({
          message:
            "Technician has active assigned tickets. Reassign those tickets before deactivation.",
        });
      }

      technician.isActive =
        false;

      technician.availabilityStatus =
        "Offline";

      await technician.save();

      return res.json({
        message:
          "Technician deactivated successfully",
      });
    } catch (err) {
      console.error(
        "deactivateTechnician error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to deactivate technician",
      });
    }
  };


exports.reactivateTechnician =
  async (req, res) => {
    try {
      const technician =
        await User.findOne({
          _id: req.params.id,
          role: "Technician",
          isDeleted: false,
        });

      if (!technician) {
        return res.status(404).json({
          message:
            "Technician not found",
        });
      }

      technician.isActive = true;

      if (
        technician.availabilityStatus ===
        "Offline"
      ) {
        technician.availabilityStatus =
          "Available";
      }

      await technician.save();

      return res.json({
        message:
          "Technician reactivated successfully",
      });
    } catch (err) {
      console.error(
        "reactivateTechnician error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to reactivate technician",
      });
    }
  };


exports.deleteTechnician =
  async (req, res) => {
    try {
      const technician =
        await User.findOne({
          _id: req.params.id,
          role: "Technician",
          isDeleted: false,
        });

      if (!technician) {
        return res.status(404).json({
          message:
            "Technician not found",
        });
      }

      if (await Complaint.exists(activeAssignments(technician._id))) {
        return res.status(400).json({
          message:
            "Technician has active assigned tickets. Reassign those tickets before deleting.",
        });
      }

      technician.isDeleted =
        true;

      technician.isActive =
        false;

      technician.availabilityStatus =
        "Offline";

      await technician.save();

      return res.json({
        message:
          "Technician removed successfully",
      });
    } catch (err) {
      console.error(
        "deleteTechnician error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to remove technician",
      });
    }
  };


// ============================================================
// HOD MANAGEMENT
// ============================================================

exports.addHOD = async (
  req,
  res
) => {
  try {
    const {
      name,
      email,
      phone,
      department,
      facultyId,
      academicYear,
      photo,
    } = req.body;

    if (
      !name ||
      !email ||
      !department ||
      !facultyId
    ) {
      return res.status(400).json({
        message:
          "Name, email, faculty ID and department are required",
      });
    }

    const normalizedEmail =
      normalizeEmail(email);

    const normalizedDepartment =
      normalizeDepartment(
        department
      );

    const normalizedFacultyId =
      normalizeFacultyId(
        facultyId
      );

    if (
      !ALLOWED_DEPARTMENTS.includes(
        normalizedDepartment
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid department. Allowed departments: CSE, ECE, EEE, Civil",
      });
    }

    const existingEmail =
      await User.findOne({
        email: normalizedEmail,
        isDeleted: false,
      });

    if (existingEmail) {
      return res.status(400).json({
        message:
          "Email already exists",
      });
    }

    const existingFacultyId =
      await User.findOne({
        facultyId:
          normalizedFacultyId,
        role: "HOD",
        isDeleted: false,
      });

    if (existingFacultyId) {
      return res.status(400).json({
        message:
          "Faculty ID already exists",
      });
    }

    const existingHOD =
      await User.findOne({
        role: "HOD",
        department:
          normalizedDepartment,
        isDeleted: false,
        isActive: true,
      });

    if (existingHOD) {
      return res.status(400).json({
        message:
          `An active HOD already exists for ${normalizedDepartment.toUpperCase()}.`,
      });
    }

    const {
      rawToken,
      tokenHash,
    } = generateActivationToken();

    const activationExpiry =
      new Date(
        Date.now() +
          24 * 60 * 60 * 1000
      );

    const hod =
      await User.create({
        name: String(name).trim(),

        email: normalizedEmail,

        role: "HOD",

        department:
          normalizedDepartment,

        facultyId:
          normalizedFacultyId,

        academicYear:
          academicYear
            ? String(
                academicYear
              ).trim()
            : null,

        phone:
          phone
            ? String(phone).trim()
            : null,

        photo:
          photo || {
            url: null,
            publicId: null,
            originalName: null,
          },

        isActive: true,

        isEmailVerified: false,

        accountActivated: false,

        activationTokenHash:
          tokenHash,

        activationTokenExpiresAt:
          activationExpiry,

        createdByAdmin: true,

        isDeleted: false,
      });

    try {
      await sendHODActivationEmail({
        email: normalizedEmail,
        name: String(name).trim(),
        department:
          normalizedDepartment,
        activationToken:
          rawToken,
      });
    } catch (emailError) {
      await User.deleteOne({
        _id: hod._id,
      });

      console.error(
        "HOD activation email failed:",
        emailError
      );

      return res.status(500).json({
        message:
          "HOD account could not be created because the activation email could not be sent.",
      });
    }

    return res.status(201).json({
      message:
        "HOD account created successfully. Activation email sent.",
      hod,
    });
  } catch (err) {
    console.error(
      "addHOD error:",
      err
    );

    if (err.code === 11000) {
      return res.status(400).json({
        message:
          "Email, Faculty ID, or active HOD department already exists",
      });
    }

    return res.status(500).json({
      message:
        "Failed to create HOD",
    });
  }
};


exports.getHODs = async (
  req,
  res
) => {
  try {
    const hods =
      await User.find({
        role: "HOD",
        isDeleted: false,
      })
        .select(
          "-password -otp -otpExpiresAt -activationTokenHash -activationTokenExpiresAt"
        )
        .sort({
          department: 1,
          createdAt: -1,
        })
        .lean();

    return res.json(hods);
  } catch (err) {
    console.error(
      "getHODs error:",
      err
    );

    return res.status(500).json({
      message:
        "Failed to fetch HODs",
    });
  }
};


exports.getHOD = async (
  req,
  res
) => {
  try {
    const hod =
      await User.findOne({
        _id: req.params.id,
        role: "HOD",
        isDeleted: false,
      })
        .select(
          "-password -otp -otpExpiresAt -activationTokenHash -activationTokenExpiresAt"
        )
        .lean();

    if (!hod) {
      return res.status(404).json({
        message:
          "HOD not found",
      });
    }

    return res.json(hod);
  } catch (err) {
    console.error(
      "getHOD error:",
      err
    );

    return res.status(500).json({
      message:
        "Failed to fetch HOD",
    });
  }
};


exports.updateHOD = async (
  req,
  res
) => {
  try {
    const {
      name,
      email,
      phone,
      department,
      facultyId,
      academicYear,
      photo,
    } = req.body;

    const hod =
      await User.findOne({
        _id: req.params.id,
        role: "HOD",
        isDeleted: false,
      });

    if (!hod) {
      return res.status(404).json({
        message:
          "HOD not found",
      });
    }

    if (email !== undefined) {
      const normalizedEmail =
        normalizeEmail(email);

      const existingEmail =
        await User.findOne({
          email: normalizedEmail,
          _id: {
            $ne: hod._id,
          },
          isDeleted: false,
        });

      if (existingEmail) {
        return res.status(400).json({
          message:
            "Email already exists",
        });
      }

      hod.email =
        normalizedEmail;
    }

    if (name !== undefined) {
      hod.name =
        String(name).trim();
    }

    if (phone !== undefined) {
      hod.phone =
        String(phone).trim();
    }

    if (facultyId !== undefined) {
      const normalizedFacultyId =
        normalizeFacultyId(
          facultyId
        );

      const existingFacultyId =
        await User.findOne({
          facultyId:
            normalizedFacultyId,
          role: "HOD",
          _id: {
            $ne: hod._id,
          },
          isDeleted: false,
        });

      if (existingFacultyId) {
        return res.status(400).json({
          message:
            "Faculty ID already exists",
        });
      }

      hod.facultyId =
        normalizedFacultyId;
    }

    if (
      academicYear !==
      undefined
    ) {
      hod.academicYear =
        academicYear
          ? String(
              academicYear
            ).trim()
          : null;
    }

    if (
      department !==
      undefined
    ) {
      const normalizedDepartment =
        normalizeDepartment(
          department
        );

      if (
        !ALLOWED_DEPARTMENTS.includes(
          normalizedDepartment
        )
      ) {
        return res.status(400).json({
          message:
            "Invalid department. Allowed departments: CSE, ECE, EEE, Civil",
        });
      }

      if (
        normalizedDepartment !==
        hod.department
      ) {
        const existingHOD =
          await User.findOne({
            role: "HOD",
            department:
              normalizedDepartment,
            isDeleted: false,
            isActive: true,
            _id: {
              $ne: hod._id,
            },
          });

        if (existingHOD) {
          return res.status(400).json({
            message:
              `An active HOD already exists for ${normalizedDepartment.toUpperCase()}.`,
          });
        }
      }

      hod.department =
        normalizedDepartment;
    }

    if (photo !== undefined) {
      hod.photo = photo;
    }

    await hod.save();

    return res.json({
      message:
        "HOD updated successfully",
      hod,
    });
  } catch (err) {
    console.error(
      "updateHOD error:",
      err
    );

    if (err.code === 11000) {
      return res.status(400).json({
        message:
          "Email, Faculty ID, or active HOD department already exists",
      });
    }

    return res.status(500).json({
      message:
        "Failed to update HOD",
    });
  }
};


exports.resendHODActivation =
  async (req, res) => {
    try {
      const hod =
        await User.findOne({
          _id: req.params.id,
          role: "HOD",
          isDeleted: false,
        }).select(
          "+activationTokenHash +activationTokenExpiresAt"
        );

      if (!hod) {
        return res.status(404).json({
          message:
            "HOD not found",
        });
      }

      if (hod.accountActivated) {
        return res.status(400).json({
          message:
            "This HOD account has already been activated.",
        });
      }

      const {
        rawToken,
        tokenHash,
      } = generateActivationToken();

      hod.activationTokenHash =
        tokenHash;

      hod.activationTokenExpiresAt =
        new Date(
          Date.now() +
            24 * 60 * 60 * 1000
        );

      await hod.save();

      await sendHODActivationEmail({
        email: hod.email,
        name: hod.name,
        department:
          hod.department,
        activationToken:
          rawToken,
      });

      return res.json({
        message:
          "HOD activation email sent successfully",
      });
    } catch (err) {
      console.error(
        "resendHODActivation error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to resend HOD activation email",
      });
    }
  };


exports.deactivateHOD =
  async (req, res) => {
    try {
      const hod =
        await User.findOne({
          _id: req.params.id,
          role: "HOD",
          isDeleted: false,
        });

      if (!hod) {
        return res.status(404).json({
          message:
            "HOD not found",
        });
      }

      hod.isActive =
        false;

      await hod.save();

      return res.json({
        message:
          "HOD deactivated successfully",
      });
    } catch (err) {
      console.error(
        "deactivateHOD error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to deactivate HOD",
      });
    }
  };


exports.reactivateHOD =
  async (req, res) => {
    try {
      const hod =
        await User.findOne({
          _id: req.params.id,
          role: "HOD",
          isDeleted: false,
        });

      if (!hod) {
        return res.status(404).json({
          message:
            "HOD not found",
        });
      }

      const existingHOD =
        await User.findOne({
          role: "HOD",
          department:
            hod.department,
          isDeleted: false,
          isActive: true,
          _id: {
            $ne: hod._id,
          },
        });

      if (existingHOD) {
        return res.status(400).json({
          message:
            `Another active HOD already exists for ${hod.department.toUpperCase()}.`,
        });
      }

      hod.isActive =
        true;

      await hod.save();

      return res.json({
        message:
          "HOD reactivated successfully",
      });
    } catch (err) {
      console.error(
        "reactivateHOD error:",
        err
      );

      if (err.code === 11000) {
        return res.status(400).json({
          message:
            "An active HOD already exists for this department",
        });
      }

      return res.status(500).json({
        message:
          "Failed to reactivate HOD",
      });
    }
  };


exports.deleteHOD =
  async (req, res) => {
    try {
      const hod =
        await User.findOne({
          _id: req.params.id,
          role: "HOD",
          isDeleted: false,
        });

      if (!hod) {
        return res.status(404).json({
          message:
            "HOD not found",
        });
      }

      hod.isDeleted =
        true;

      hod.isActive =
        false;

      await hod.save();

      return res.json({
        message:
          "HOD removed successfully",
      });
    } catch (err) {
      console.error(
        "deleteHOD error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to remove HOD",
      });
    }
  };
  // ============================================================
// PERMANENT ACCOUNT DELETION — INITIAL ADMIN ONLY
// ============================================================

exports.deleteAdministrator = async (req, res) => {
  try {
    const actorId = String(req.user?.id || req.user?.userId || "");

    if (actorId === String(req.params.id)) {
      return res.status(403).json({
        message: "You cannot delete your own administrator account.",
      });
    }

    const administrator = await User.findOne({
      _id: req.params.id,
      role: "Admin",
      isDeleted: false,
    }).select("+isInitialAdmin");

    if (!administrator) {
      return res.status(404).json({
        message: "Administrator not found.",
      });
    }

    if (administrator.isInitialAdmin === true) {
      return res.status(403).json({
        message: "The initial administrator account is protected.",
      });
    }

    await User.deleteOne({
      _id: administrator._id,
      role: "Admin",
      isInitialAdmin: { $ne: true },
    });

    return res.json({
      message: "Administrator permanently deleted.",
    });
  } catch (error) {
    console.error("PERMANENT ADMIN DELETE ERROR:", error);

    return res.status(500).json({
      message: "Failed to permanently delete administrator.",
    });
  }
};

exports.permanentlyDeleteHOD = async (req, res) => {
  try {
    const hod = await User.findOne({
      _id: req.params.id,
      role: "HOD",
    });

    if (!hod) {
      return res.status(404).json({
        message: "HOD not found.",
      });
    }

    const result = await User.deleteOne({
      _id: hod._id,
      role: "HOD",
    });

    if (result.deletedCount !== 1) {
      return res.status(404).json({
        message: "HOD account was not deleted.",
      });
    }

    return res.json({
      message: "HOD account permanently deleted.",
    });
  } catch (error) {
    console.error("PERMANENT HOD DELETE ERROR:", error);

    return res.status(500).json({
      message: "Failed to permanently delete HOD.",
    });
  }
};

exports.permanentlyDeleteTechnician = async (req, res) => {
  try {
    const technician = await User.findOne({
      _id: req.params.id,
      role: "Technician",
    });

    if (!technician) {
      return res.status(404).json({
        message: "Technician not found.",
      });
    }

    if (await Complaint.exists(activeAssignments(technician._id))) {
      return res.status(400).json({
        message:
          "This technician has active assigned tickets. Reassign or complete them before permanently deleting the account.",
      });
    }

    const result = await User.deleteOne({
      _id: technician._id,
      role: "Technician",
    });

    if (result.deletedCount !== 1) {
      return res.status(404).json({
        message: "Technician account was not deleted.",
      });
    }

    return res.json({
      message: "Technician account permanently deleted.",
    });
  } catch (error) {
    console.error("PERMANENT TECHNICIAN DELETE ERROR:", error);

    return res.status(500).json({
      message: "Failed to permanently delete technician.",
    });
  }
};
/* =========================================================
   CURRENT ADMIN ACCESS INFORMATION
   ========================================================= */

exports.getMyAdminAccess = async (req, res) => {
  try {
    // Load the current administrator directly from MongoDB.
    const admin = await User.findOne({
      _id: req.user.id || req.user.userId,
      role: "Admin",
      isDeleted: { $ne: true },
      isActive: true,
      accountActivated: true,
    })
.select(
  "name email role adminLevel designation customDesignation permissionProfile permissions +isInitialAdmin"
)
      .lean();

    if (!admin) {
      return res.status(404).json({
        message: "Administrator account not found or inactive.",
      });
    }

    const isInitialAdmin = admin.isInitialAdmin === true;

    // The initial Admin has effective access to the complete catalogue.
    const effectivePermissions = isInitialAdmin
      ? [...ALL_PERMISSIONS]
      : Array.isArray(admin.permissions)
        ? admin.permissions.filter((permission) =>
            ALL_PERMISSIONS.includes(permission)
          )
        : [];

    return res.status(200).json({
      admin: {
        id: String(admin._id),
        name: admin.name,
        email: admin.email,
        role: admin.role,
        adminLevel: admin.adminLevel || null,
        designation: admin.designation || null,
        customDesignation: admin.customDesignation || null,
        permissionProfile: isInitialAdmin
          ? "System Authority"
          : admin.permissionProfile || null,
        isInitialAdmin,
        permissions: effectivePermissions,
      },
    });
  } catch (error) {
    console.error("GET MY ADMIN ACCESS ERROR:", error);

    return res.status(500).json({
      message: "Unable to retrieve administrator access information.",
    });
  }
};
// ============================================================
// ADMINISTRATOR ACCOUNT MANAGEMENT
// ============================================================

exports.addAdministrator = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      designation,
      customDesignation,
      permissionProfile,
      permissions,
    } = req.body;

    // 1. Validate required fields
    if (!name || !email || !designation || !permissionProfile) {
      return res.status(400).json({
        message:
          "Name, email, designation, and permission profile are required.",
      });
    }

    const cleanName = String(name).trim();
    const normalizedEmail = normalizeEmail(email);

    if (!cleanName || !normalizedEmail) {
      return res.status(400).json({
        message: "A valid name and email are required.",
      });
    }

    // 2. Validate designation
    const allowedDesignations = [
      "Principal",
      "AO",
      "Management Representative",
    ];

    if (!allowedDesignations.includes(designation)) {
      return res.status(400).json({
        message: "Invalid administrator designation.",
      });
    }

    const cleanCustomDesignation =
      designation === "Management Representative"
        ? String(customDesignation || "").trim()
        : null;

    if (
      designation === "Management Representative" &&
      !cleanCustomDesignation
    ) {
      return res.status(400).json({
        message:
          "A custom designation is required for Management Representatives.",
      });
    }

    if (
      cleanCustomDesignation &&
      cleanCustomDesignation.length > 100
    ) {
      return res.status(400).json({
        message:
          "Custom designation must not exceed 100 characters.",
      });
    }

    // 3. Only the two new profiles are supported
    const allowedProfiles = ["Oversight", "Full Access"];

    if (!allowedProfiles.includes(permissionProfile)) {
      return res.status(400).json({
        message:
          "Invalid permission profile. Select Oversight or Full Access.",
      });
    }

    // 4. Resolve permissions securely
    let requestedPermissions = [];

    if (permissionProfile === "Full Access") {
      // Only the permanent initial Admin may grant Full Access.
      if (req.user?.isInitialAdmin !== true) {
        return res.status(403).json({
          message:
            "Only the initial administrator can grant Full Access.",
        });
      }

      requestedPermissions = [...ALL_PERMISSIONS];
    } else {
      // Oversight starts with the predefined read-only permissions.
      const basePermissions = getProfilePermissions("Oversight");

      if (!Array.isArray(basePermissions)) {
        return res.status(500).json({
          message: "The Oversight permission profile is misconfigured.",
        });
      }

      // Optional permissions must be from the approved HOD-review list.
      if (
        permissions !== undefined &&
        !Array.isArray(permissions)
      ) {
        return res.status(400).json({
          message: "Permissions must be provided as an array.",
        });
      }

      const selectedOptionalPermissions = [
        ...new Set(permissions || []),
      ];

      const invalidOptionalPermissions =
        selectedOptionalPermissions.filter(
          (permission) =>
            !OPTIONAL_OVERSIGHT_PERMISSIONS.includes(permission)
        );

      if (invalidOptionalPermissions.length > 0) {
        return res.status(400).json({
          message:
            "Oversight administrators can only receive the approved optional HOD-review permissions.",
          invalidPermissions: invalidOptionalPermissions,
        });
      }

      requestedPermissions = [
        ...new Set([
          ...basePermissions,
          ...selectedOptionalPermissions,
        ]),
      ];
    }

    // Validate the final permission list.
    const permissionValidation = validatePermissionAssignment(
      req.user,
      requestedPermissions
    );

    if (!permissionValidation.valid) {
      return res.status(403).json({
        message: permissionValidation.message,
        invalidPermissions:
          permissionValidation.invalidPermissions || [],
        unauthorizedPermissions:
          permissionValidation.unauthorizedPermissions || [],
      });
    }

    // 5. Prevent duplicate email addresses
    const existingUser = await User.findOne({
      email: normalizedEmail,
      isDeleted: { $ne: true },
    });

    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    // 6. Generate the activation token
    const { rawToken, tokenHash } = generateActivationToken();

    const activationExpiry = new Date(
      Date.now() + 24 * 60 * 60 * 1000
    );

    // 7. Determine admin level
    const adminLevel =
      designation === "Principal"
        ? "Principal"
        : designation === "AO"
          ? "AO"
          : "Management";

    // 8. Create the administrator without a password
    const administrator = await User.create({
      name: cleanName,
      email: normalizedEmail,
      phone: phone ? String(phone).trim() : null,

      role: "Admin",
      adminLevel,

      designation,
      customDesignation: cleanCustomDesignation,

      permissionProfile,
      permissions: permissionValidation.permissions,

      isInitialAdmin: false,

      isActive: true,
      isEmailVerified: false,
      accountActivated: false,

      activationTokenHash: tokenHash,
      activationTokenExpiresAt: activationExpiry,

      createdByAdmin: true,
      isDeleted: false,
    });

    // 9. Send the existing activation email
    try {
      await sendAdministratorActivationEmail({
        email: normalizedEmail,
        name: cleanName,
        designation,
        customDesignation: cleanCustomDesignation,
        activationToken: rawToken,
      });
    } catch (emailError) {
      // Remove the newly created account if email delivery fails.
      await User.deleteOne({
        _id: administrator._id,
        accountActivated: false,
      });

      console.error(
        "Administrator activation email failed:",
        emailError
      );

      return res.status(500).json({
        message:
          "The administrator account could not be created because the activation email could not be sent.",
      });
    }

    // 10. Return safe account details
    return res.status(201).json({
      message:
        "Administrator account created successfully. Activation email sent.",

      administrator: {
        _id: administrator._id,
        name: administrator.name,
        email: administrator.email,
        role: administrator.role,
        adminLevel: administrator.adminLevel,
        designation: administrator.designation,
        customDesignation: administrator.customDesignation,
        permissionProfile: administrator.permissionProfile,
        permissions: administrator.permissions,
        isActive: administrator.isActive,
        accountActivated: administrator.accountActivated,
        createdAt: administrator.createdAt,
      },
    });
  } catch (err) {
    console.error("addAdministrator error:", err);

    if (err.code === 11000) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    return res.status(500).json({
      message: "Failed to create administrator account.",
    });
  }
};

exports.updateAdministrator = async (req, res) => {
  try {
if (
  String(req.user?.id || req.user?.userId) ===
  String(req.params.id)
) {
  return res.status(403).json({
    message: "You cannot edit your own administrator account here.",
  });
}

    const administrator = await User.findOne({
      _id: req.params.id,
      role: "Admin",
      isDeleted: { $ne: true },
    }).select("+isInitialAdmin");

    if (!administrator) {
      return res.status(404).json({
        message: "Administrator not found.",
      });
    }

    // The initial administrator is a protected system account.
    if (administrator.isInitialAdmin === true) {
      return res.status(403).json({
        message: "The initial administrator account cannot be edited.",
      });
    }

    const {
      name,
      email,
      phone,
      designation,
      customDesignation,
      permissionProfile,
      permissions,
    } = req.body;

    // Validate required editable fields.
    const cleanName =
      name === undefined ? administrator.name : String(name).trim();

    const normalizedEmail =
      email === undefined ? administrator.email : normalizeEmail(email);

    if (!cleanName || !normalizedEmail) {
      return res.status(400).json({
        message: "Name and email are required.",
      });
    }

    // Validate designation.
    const allowedDesignations = [
      "Principal",
      "AO",
      "Management Representative",
    ];

    const cleanDesignation =
      designation === undefined
        ? administrator.designation
        : designation;

    if (!allowedDesignations.includes(cleanDesignation)) {
      return res.status(400).json({
        message: "Invalid administrator designation.",
      });
    }

    const cleanCustomDesignation =
      cleanDesignation === "Management Representative"
        ? String(
            customDesignation === undefined
              ? administrator.customDesignation || ""
              : customDesignation
          ).trim()
        : null;

    if (
      cleanDesignation === "Management Representative" &&
      !cleanCustomDesignation
    ) {
      return res.status(400).json({
        message:
          "A custom designation is required for Management Representatives.",
      });
    }

    if (cleanCustomDesignation && cleanCustomDesignation.length > 100) {
      return res.status(400).json({
        message: "Custom designation must not exceed 100 characters.",
      });
    }

    // Validate the requested permission profile.
    const cleanProfile =
      permissionProfile === undefined
        ? administrator.permissionProfile
        : permissionProfile;

    if (!["Oversight", "Full Access"].includes(cleanProfile)) {
      return res.status(400).json({
        message: "Select Oversight or Full Access.",
      });
    }

    let requestedPermissions = [];

    if (cleanProfile === "Full Access") {
      requestedPermissions = [...ALL_PERMISSIONS];
    } else {
      const basePermissions = getProfilePermissions("Oversight");

      if (!Array.isArray(basePermissions)) {
        return res.status(500).json({
          message: "The Oversight permission profile is misconfigured.",
        });
      }

      // Preserve existing optional permissions when none were supplied.
      const optionalPermissions =
        permissions === undefined
          ? (administrator.permissions || []).filter((permission) =>
              OPTIONAL_OVERSIGHT_PERMISSIONS.includes(permission)
            )
          : permissions;

      if (!Array.isArray(optionalPermissions)) {
        return res.status(400).json({
          message: "Permissions must be provided as an array.",
        });
      }

      const invalidOptionalPermissions = optionalPermissions.filter(
        (permission) =>
          !OPTIONAL_OVERSIGHT_PERMISSIONS.includes(permission)
      );

      if (invalidOptionalPermissions.length > 0) {
        return res.status(400).json({
          message:
            "Oversight administrators can only receive approved optional HOD-review permissions.",
          invalidPermissions: invalidOptionalPermissions,
        });
      }

      requestedPermissions = [
        ...new Set([...basePermissions, ...optionalPermissions]),
      ];
    }

    const existing = new Set(administrator.permissions || []);
    const desired = new Set(requestedPermissions);
    const changed = [...existing].filter(permission => !desired.has(permission))
      .concat([...desired].filter(permission => !existing.has(permission)));
    if (changed.length) {
      const validation = validatePermissionAssignment(req.user, changed);
      if (!validation.valid) {
        return res.status(403).json({ message: validation.message });
      }
    }
    if (cleanProfile === "Full Access" && administrator.permissionProfile !== cleanProfile && !req.user.isInitialAdmin) {
      return res.status(403).json({ message: "Only the initial administrator can grant Full Access." });
    }

    if (!req.user.isInitialAdmin && normalizedEmail !== administrator.email && administrator.accountActivated) {
      return res.status(403).json({ message: "Only the initial administrator can change an activated administrator’s email." });
    }

    // Prevent duplicate email addresses.
    const existingUser = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: administrator._id },
      isDeleted: { $ne: true },
    });

    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    // Update editable fields only. Preserve password, activation and account status.
    administrator.name = cleanName;
    administrator.email = normalizedEmail;
    administrator.phone =
      phone === undefined
        ? administrator.phone
        : phone
          ? String(phone).trim()
          : null;

    administrator.designation = cleanDesignation;
    administrator.customDesignation = cleanCustomDesignation;

    administrator.adminLevel =
      cleanDesignation === "Principal"
        ? "Principal"
        : cleanDesignation === "AO"
          ? "AO"
          : "Management";

    administrator.permissionProfile = cleanProfile;
    administrator.permissions = requestedPermissions;

    await administrator.save();

    return res.status(200).json({
      message: "Administrator updated successfully.",
      administrator: {
        _id: administrator._id,
        name: administrator.name,
        email: administrator.email,
        phone: administrator.phone,
        role: administrator.role,
        adminLevel: administrator.adminLevel,
        designation: administrator.designation,
        customDesignation: administrator.customDesignation,
        permissionProfile: administrator.permissionProfile,
        permissions: administrator.permissions,
        isActive: administrator.isActive,
        accountActivated: administrator.accountActivated,
        createdAt: administrator.createdAt,
        updatedAt: administrator.updatedAt,
      },
    });
  } catch (err) {
    console.error("updateAdministrator error:", err);

    if (err.code === 11000) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    return res.status(500).json({
      message: "Failed to update administrator account.",
    });
  }
};
// ============================================================
// LIST ADMINISTRATOR ACCOUNTS
// ============================================================

exports.resendAdministratorActivation = async (req, res) => {
  const administrator = await User.findOne({
    _id: req.params.id, role: "Admin", isActive: true, accountActivated: false, isDeleted: { $ne: true },
  }).select("+activationTokenHash +activationTokenExpiresAt");
  if (!administrator) return res.status(409).json({ message: "Only active administrators awaiting activation can be invited again." });
  const { rawToken, tokenHash } = generateActivationToken();
  const filter = { _id: administrator._id, isActive: true, accountActivated: false, activationTokenHash: administrator.activationTokenHash };
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const update = await User.updateOne(filter, { $set: { activationTokenHash: tokenHash, activationTokenExpiresAt: expiresAt } });
  if (!update.modifiedCount) return res.status(409).json({ message: "The account changed. Please refresh and try again." });
  try {
    await sendAdministratorActivationEmail({
      name: administrator.name, email: administrator.email, designation: administrator.designation,
      customDesignation: administrator.customDesignation, activationToken: rawToken,
    });
  } catch (error) {
    await User.updateOne({ ...filter, activationTokenHash: tokenHash }, { $set: {
      activationTokenHash: administrator.activationTokenHash, activationTokenExpiresAt: administrator.activationTokenExpiresAt,
    } });
    throw error;
  }
  return res.json({ message: "Administrator activation email sent." });
};

exports.getAdministrators = async (req, res) => {
  try {


    const administrators = await User.find({
      role: "Admin",
      isDeleted: { $ne: true },
    })
      .select(
        "name email phone role adminLevel designation customDesignation permissionProfile permissions isActive accountActivated isInitialAdmin createdAt updatedAt"
      )
      .sort({ createdAt: -1 })
      .lean();

    const safeAdministrators = administrators.map((administrator) => {
      const isInitialAdmin = administrator.isInitialAdmin === true;

      return {
        _id: String(administrator._id),
        name: administrator.name,
        email: administrator.email,
        phone: administrator.phone || null,
        role: administrator.role,
        adminLevel: administrator.adminLevel || null,
        designation: administrator.designation || null,
        customDesignation: administrator.customDesignation || null,
        permissionProfile: isInitialAdmin
          ? "System Authority"
          : administrator.permissionProfile || null,
        permissions: isInitialAdmin
          ? [...ALL_PERMISSIONS]
          : Array.isArray(administrator.permissions)
            ? administrator.permissions.filter((permission) =>
                ALL_PERMISSIONS.includes(permission)
              )
            : [],
        isInitialAdmin,
        isActive: administrator.isActive,
        accountActivated: administrator.accountActivated,
        createdAt: administrator.createdAt,
        updatedAt: administrator.updatedAt,
      };
    });

    return res.status(200).json({
      administrators: safeAdministrators,
    });
  } catch (error) {
    console.error("GET ADMINISTRATORS ERROR:", error);

    return res.status(500).json({
      message: "Unable to retrieve administrator accounts.",
    });
  }
};


/* =========================================================
   ADMINISTRATOR DEACTIVATION / REACTIVATION
   ========================================================= */

exports.deactivateAdministrator = async (req, res) => {
  try {
if (
  String(req.user?.id || req.user?.userId) ===
  String(req.params.id)
) {
  return res.status(403).json({
    message: "You cannot deactivate your own administrator account.",
  });
}
    const administrator = await User.findOne({
      _id: req.params.id,
      role: "Admin",
      isDeleted: { $ne: true },
    }).select("+isInitialAdmin");

    if (!administrator) {
      return res.status(404).json({
        message: "Administrator not found.",
      });
    }

    if (administrator.isInitialAdmin === true) {
      return res.status(403).json({
        message: "The initial administrator account cannot be deactivated.",
      });
    }

    if (administrator.isActive !== true) {
      return res.status(400).json({
        message: "This administrator account is already inactive.",
      });
    }

await User.updateOne(
  {
    _id: administrator._id,
    role: "Admin",
    isDeleted: { $ne: true },
    isInitialAdmin: { $ne: true },
    isActive: true,
  },
  {
    $set: { isActive: false },
  }
);
    return res.status(200).json({
      message: "Administrator deactivated successfully.",
    });
  } catch (error) {
    console.error("DEACTIVATE ADMINISTRATOR ERROR:", error);

    return res.status(500).json({
      message: "Failed to deactivate administrator.",
    });
  }
};

exports.reactivateAdministrator = async (req, res) => {
  try {


    const administrator = await User.findOne({
      _id: req.params.id,
      role: "Admin",
      isDeleted: { $ne: true },
    }).select("+isInitialAdmin");

    if (!administrator) {
      return res.status(404).json({
        message: "Administrator not found.",
      });
    }

    if (administrator.isInitialAdmin === true) {
      return res.status(403).json({
        message: "The initial administrator account is protected.",
      });
    }

    if (administrator.isActive === true) {
      return res.status(400).json({
        message: "This administrator account is already active.",
      });
    }

await User.updateOne(
  {
    _id: administrator._id,
    role: "Admin",
    isDeleted: { $ne: true },
    isInitialAdmin: { $ne: true },
    isActive: false,
  },
  {
    $set: { isActive: true },
  }
);

    return res.status(200).json({
      message: "Administrator reactivated successfully.",
    });
  } catch (error) {
    console.error("REACTIVATE ADMINISTRATOR ERROR:", error);

    return res.status(500).json({
      message: "Failed to reactivate administrator.",
    });
  }
};



// ============================================================
// MANAGEMENT ADMIN MANAGEMENT
// ============================================================

exports.addManagementAdmin =
  async (req, res) => {
    try {
      const {
        name,
        email,
        phone,
      } = req.body;

      if (!name || !email) {
        return res.status(400).json({
          message:
            "Name and email are required",
        });
      }

      const normalizedEmail =
        normalizeEmail(email);

      const existingUser =
        await User.findOne({
          email: normalizedEmail,
          isDeleted: false,
        });

      if (existingUser) {
        return res.status(400).json({
          message:
            "Email already exists",
        });
      }

      const {
        rawToken,
        tokenHash,
      } = generateActivationToken();

      const activationExpiry =
        new Date(
          Date.now() +
            24 * 60 * 60 * 1000
        );

      const managementAdmin =
        await User.create({
          name: String(name).trim(),

          email: normalizedEmail,

          /*
           * IMPORTANT:
           * No password is supplied here.
           * Management Representative creates their own password
           * after opening the activation link.
           */

          role: "ManagementAdmin",

          adminLevel: "Management",

          phone: phone
            ? String(phone).trim()
            : "",

          isActive: true,

          isEmailVerified: false,

          accountActivated: false,

          activationTokenHash:
            tokenHash,

          activationTokenExpiresAt:
            activationExpiry,

          createdByAdmin: true,

          isDeleted: false,
        });

      try {
        await sendManagementAdminActivationEmail({
          email: normalizedEmail,
          name: String(name).trim(),
          activationToken:
            rawToken,
        });
      } catch (emailError) {
        await User.deleteOne({
          _id:
            managementAdmin._id,
        });

        console.error(
          "Management Representative activation email failed:",
          emailError
        );

        return res.status(500).json({
          message:
            "Management Representative account could not be created because the activation email could not be sent.",
        });
      }

      return res.status(201).json({
        message:
          "Management Representative account created successfully. Activation email sent.",

        managementAdmin: {
          _id:
            managementAdmin._id,
          name:
            managementAdmin.name,
          email:
            managementAdmin.email,
          role:
            managementAdmin.role,
          adminLevel:
            managementAdmin.adminLevel,
          phone:
            managementAdmin.phone,
          isActive:
            managementAdmin.isActive,
          accountActivated:
            managementAdmin.accountActivated,
          createdAt:
            managementAdmin.createdAt,
        },
      });
    } catch (err) {
      console.error(
        "addManagementAdmin error:",
        err
      );

      if (err.code === 11000) {
        return res.status(400).json({
          message:
            "Email already exists",
        });
      }

      return res.status(500).json({
        message:
          "Failed to create Management Representative",
      });
    }
  };


exports.resendManagementAdminActivation =
  async (req, res) => {
    try {
      const managementAdmin =
        await User.findOne({
          _id: req.params.id,
          role: "ManagementAdmin",
          isDeleted: false,
        }).select(
          "+activationTokenHash +activationTokenExpiresAt"
        );

      if (!managementAdmin) {
        return res.status(404).json({
          message:
            "Management Representative not found",
        });
      }

      if (
        managementAdmin.accountActivated
      ) {
        return res.status(400).json({
          message:
            "This Management Representative account has already been activated.",
        });
      }

      const {
        rawToken,
        tokenHash,
      } = generateActivationToken();

      managementAdmin.activationTokenHash =
        tokenHash;

      managementAdmin.activationTokenExpiresAt =
        new Date(
          Date.now() +
            24 * 60 * 60 * 1000
        );

      await managementAdmin.save();

      await sendManagementAdminActivationEmail({
        email:
          managementAdmin.email,
        name:
          managementAdmin.name,
        activationToken:
          rawToken,
      });

      return res.json({
        message:
          "Management Representative activation email sent successfully",
      });
    } catch (err) {
      console.error(
        "resendManagementAdminActivation error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to resend Management Representative activation email",
      });
    }
  };


exports.getManagementAdmins =
  async (req, res) => {
    try {
      const managementAdmins =
        await User.find({
          role: "ManagementAdmin",
          isDeleted: false,
        })
          .select(
            "-password -otp -otpExpiresAt -activationTokenHash -activationTokenExpiresAt"
          )
          .sort({
            createdAt: -1,
          })
          .lean();

      return res.json(
        managementAdmins
      );
    } catch (err) {
      console.error(
        "getManagementAdmins error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to fetch Management Admins",
      });
    }
  };


exports.getManagementAdmin =
  async (req, res) => {
    try {
      const managementAdmin =
        await User.findOne({
          _id: req.params.id,
          role: "ManagementAdmin",
          isDeleted: false,
        })
          .select(
            "-password -otp -otpExpiresAt -activationTokenHash -activationTokenExpiresAt"
          )
          .lean();

      if (!managementAdmin) {
        return res.status(404).json({
          message:
            "Management Admin not found",
        });
      }

      return res.json(
        managementAdmin
      );
    } catch (err) {
      console.error(
        "getManagementAdmin error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to fetch Management Admin",
      });
    }
  };


exports.updateManagementAdmin =
  async (req, res) => {
    try {
      const {
        name,
        email,
        phone,
        password,
      } = req.body;

      const managementAdmin =
        await User.findOne({
          _id: req.params.id,
          role: "ManagementAdmin",
          isDeleted: false,
        });

      if (!managementAdmin) {
        return res.status(404).json({
          message:
            "Management Admin not found",
        });
      }

      if (name !== undefined) {
        managementAdmin.name =
          String(name).trim();
      }

      if (email !== undefined) {
        const normalizedEmail =
          normalizeEmail(email);

        const existingEmail =
          await User.findOne({
            email: normalizedEmail,
            _id: {
              $ne:
                managementAdmin._id,
            },
            isDeleted: false,
          });

        if (existingEmail) {
          return res.status(400).json({
            message:
              "Email already exists",
          });
        }

        managementAdmin.email =
          normalizedEmail;
      }

      if (phone !== undefined) {
        managementAdmin.phone =
          String(phone).trim();
      }

      if (password !== undefined) {
        if (
          String(password).length <
          8
        ) {
          return res.status(400).json({
            message:
              "Password must contain at least 8 characters",
          });
        }

        managementAdmin.password =
          String(password);
      }

      await managementAdmin.save();

      return res.json({
        message:
          "Management Admin updated successfully",

        managementAdmin: {
          _id:
            managementAdmin._id,
          name:
            managementAdmin.name,
          email:
            managementAdmin.email,
          role:
            managementAdmin.role,
          phone:
            managementAdmin.phone,
          isActive:
            managementAdmin.isActive,
        },
      });
    } catch (err) {
      console.error(
        "updateManagementAdmin error:",
        err
      );

      if (err.code === 11000) {
        return res.status(400).json({
          message:
            "Email already exists",
        });
      }

      return res.status(500).json({
        message:
          "Failed to update Management Admin",
      });
    }
  };


exports.deactivateManagementAdmin =
  async (req, res) => {
    try {
      const managementAdmin =
        await User.findOne({
          _id: req.params.id,
          role: "ManagementAdmin",
          isDeleted: false,
        });

      if (!managementAdmin) {
        return res.status(404).json({
          message:
            "Management Admin not found",
        });
      }

      managementAdmin.isActive =
        false;

      await managementAdmin.save();

      return res.json({
        message:
          "Management Admin deactivated successfully",
      });
    } catch (err) {
      console.error(
        "deactivateManagementAdmin error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to deactivate Management Admin",
      });
    }
  };


exports.reactivateManagementAdmin =
  async (req, res) => {
    try {
      const managementAdmin =
        await User.findOne({
          _id: req.params.id,
          role: "ManagementAdmin",
          isDeleted: false,
        });

      if (!managementAdmin) {
        return res.status(404).json({
          message:
            "Management Admin not found",
        });
      }

      managementAdmin.isActive =
        true;

      await managementAdmin.save();

      return res.json({
        message:
          "Management Admin reactivated successfully",
      });
    } catch (err) {
      console.error(
        "reactivateManagementAdmin error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to reactivate Management Admin",
      });
    }
  };


exports.deleteManagementAdmin =
  async (req, res) => {
    try {
      const managementAdmin =
        await User.findOne({
          _id: req.params.id,
          role: "ManagementAdmin",
          isDeleted: false,
        });

      if (!managementAdmin) {
        return res.status(404).json({
          message:
            "Management Admin not found",
        });
      }

      managementAdmin.isDeleted =
        true;

      managementAdmin.isActive =
        false;

      await managementAdmin.save();

      return res.json({
        message:
          "Management Admin removed successfully",
      });
    } catch (err) {
      console.error(
        "deleteManagementAdmin error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to remove Management Admin",
      });
    }
  };


// ============================================================
// MANAGEMENT ADMIN MONITORING
// ============================================================

exports.getManagementAdminOverview =
  async (req, res) => {
    try {
      const Complaint =
        require("../models/complaint");

      const activeFilter = {
        isDeleted: {
          $ne: true,
        },
      };

      const [
        totalTickets,
        activeTickets,
        completedTickets,
        escalatedTickets,
        assignmentDelayTickets,
        etaExceededTickets,
        resolutionRejectedTickets,
        hodPendingTickets,
        resolutionSubmittedTickets,
        inProgressTickets,
      ] = await Promise.all([
        Complaint.countDocuments(
          activeFilter
        ),

        Complaint.countDocuments({
          ...activeFilter,
          status: {
            $nin: [
              "Completed",
              "Closed",
              "Cancelled",
            ],
          },
        }),

        Complaint.countDocuments({
          ...activeFilter,
          status: "Completed",
        }),

        Complaint.countDocuments({
          ...activeFilter,
          escalationLevel: {
            $gt: 0,
          },
        }),

        Complaint.countDocuments({
          ...activeFilter,
          assignmentEscalated: true,
        }),

        Complaint.countDocuments({
          ...activeFilter,
          etaEscalated: true,
        }),

        Complaint.countDocuments({
          ...activeFilter,
          status:
            "Resolution Rejected",
        }),

Complaint.countDocuments({
  ...activeFilter,
  status: "Resolution Submitted",
  hodResolutionDecision: "Pending",
}),

Complaint.countDocuments({
  ...activeFilter,
  status: "Resolution Submitted",
  hodResolutionDecision: "Pending",
}),

        Complaint.countDocuments({
          ...activeFilter,
          status: "In Progress",
        }),
      ]);

      return res.json({
        totalTickets,
        activeTickets,
        completedTickets,
        escalatedTickets,
        assignmentDelayTickets,
        etaExceededTickets,
        resolutionRejectedTickets,
        hodPendingTickets,
        resolutionSubmittedTickets,
        inProgressTickets,
        generatedAt:
          new Date(),
      });
    } catch (err) {
      console.error(
        "getManagementAdminOverview error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to load Management Admin overview",
      });
    }
  };


exports.getManagementAdminTickets =
  async (req, res) => {
    try {
      const Complaint =
        require("../models/complaint");

      const {
        status,
        priority,
        department,
        escalation,
        search,
      } = req.query;

      const filter = {
        isDeleted: {
          $ne: true,
        },
      };

      if (
        status &&
        status !== "All"
      ) {
        filter.status =
          status;
      }

      if (
        priority &&
        priority !== "All"
      ) {
        filter.priority =
          priority;
      }

      if (
        department &&
        department !== "All"
      ) {
        filter.department =
          department;
      }

if (escalation === "true") {
  filter.$and = [
    {
      $or: [
        { assignmentEscalated: true },
        { etaEscalated: true },
        { escalationLevel: { $gt: 0 } },
      ],
    },
  ];
}

      if (
        escalation ===
        "assignment"
      ) {
        filter.assignmentEscalated =
          true;
      }

      if (
        escalation === "eta"
      ) {
        filter.etaEscalated =
          true;
      }

      if (search?.trim()) {
        const searchRegex =
          new RegExp(
            search
              .trim()
              .replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
              ),
            "i"
          );

const searchConditions = [
  { ticketNumber: searchRegex },
  { title: searchRegex },
  { complaintText: searchRegex },
  { department: searchRegex },
  { issueType: searchRegex },
  { category: searchRegex },
  { subCategory: searchRegex },
  { technicianNameSnapshot: searchRegex },
  { createdByName: searchRegex },
];

if (filter.$and) {
  filter.$and.push({ $or: searchConditions });
} else {
  filter.$or = searchConditions;
}
      }

      const { limit, skip } = pagination(req.query);
      const tickets =
        await Complaint.find(
          filter
        )
          .populate(
            "assignedTechnician",
            "name email techId phone skills availabilityStatus"
          )
          .populate(
            "createdBy",
            "name email role department facultyId"
          )
          .populate(
            "resolutionVerifiedBy",
            "name email role"
          )
          .sort({
            createdAt: -1, _id: -1,
          })
          .skip(skip)
          .limit(limit + 1)
          .select("ticketNumber title status department category createdAt")
          .lean();

      return res.json({
        tickets: tickets.slice(0, limit),
        hasMore: tickets.length > limit,
        count: await Complaint.countDocuments(filter),
      });
    } catch (err) {
      console.error(
        "getManagementAdminTickets error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to load Management Admin tickets",
      });
    }
  };


exports.getManagementAdminTicket =
  async (req, res) => {
    try {
      const Complaint =
        require("../models/complaint");

      const ticket =
        await Complaint.findOne({
          _id: req.params.id,
          isDeleted: {
            $ne: true,
          },
        })
          .populate(
            "assignedTechnician",
            "name email techId phone skills availabilityStatus"
          )
          .populate(
            "createdBy",
            "name email role department facultyId"
          )
          .populate(
            "resolutionVerifiedBy",
            "name email role"
          )
          .lean();

      if (!ticket) {
        return res.status(404).json({
          message:
            "Ticket not found",
        });
      }

      return res.json(presentTicket(req, ticket));
    } catch (err) {
      console.error(
        "getManagementAdminTicket error:",
        err
      );

      return res.status(500).json({
        message:
          "Failed to load Management Admin ticket",
      });
    }
  };