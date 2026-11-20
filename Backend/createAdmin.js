require("dotenv").config();

const mongoose = require("mongoose");
const User = require("./models/User");

async function createAdmin() {
  try {
    // 1. Validate environment configuration
    const adminEmail = String(process.env.ADMIN_EMAIL || "")
      .trim()
      .toLowerCase();

    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing from .env");
    }

    if (!adminEmail || !adminPassword) {
      throw new Error(
        "ADMIN_EMAIL and ADMIN_PASSWORD must be configured in .env"
      );
    }

    if (adminPassword.length < 12) {
      throw new Error(
        "ADMIN_PASSWORD must contain at least 12 characters"
      );
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing from .env");
    }

    // 2. Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB.");

    // 3. Find any account using this email, including deleted records
    const existingUser = await User.findOne({
      email: adminEmail,
    }).select("+isInitialAdmin");

    if (existingUser) {
      if (
        existingUser.role === "Admin" &&
        existingUser.isInitialAdmin === true &&
        existingUser.isDeleted === false
      ) {
        console.log(
          "The initial Admin account already exists. No changes made."
        );
        return;
      }

      throw new Error(
        "An account with ADMIN_EMAIL already exists. No changes made. Inspect the account before proceeding."
      );
    }

    // 4. Create the initial Admin account
    const admin = await User.create({
      name: "System Administrator",
      email: adminEmail,
      password: adminPassword,

      role: "Admin",
      adminLevel: "Management",

      designation: "System Administrator",
      permissionProfile: "System Authority",
      permissions: [],

      isInitialAdmin: true,

      isActive: true,
      isEmailVerified: true,
      accountActivated: true,
      createdByAdmin: true,
      isDeleted: false,
    });

    console.log("======================================");
    console.log("Initial Admin created successfully.");
    console.log(`Email: ${admin.email}`);
    console.log(`Role: ${admin.role}`);
    console.log(`Initial Admin: ${admin.isInitialAdmin}`);
    console.log("======================================");
  } catch (error) {
    console.error("Initial Admin provisioning failed:");
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

createAdmin();