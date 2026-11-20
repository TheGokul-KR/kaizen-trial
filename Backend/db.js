
const mongoose = require("mongoose");
require("dotenv").config();

const uri = process.env.MONGO_URI;

if (!uri) {
  console.error("❌ MONGO_URI not found in .env");
  process.exit(1);
}

mongoose.set("strictQuery", false);

const RETRY_DELAY = 5000;

let retryTimer = null;
let isConnecting = false;

function scheduleReconnect() {
  if (retryTimer || mongoose.connection.readyState === 1) {
    return;
  }

  retryTimer = setTimeout(() => {
    retryTimer = null;
    void connectDB();
  }, RETRY_DELAY);

  retryTimer.unref?.();
}

async function connectDB() {
  if (isConnecting || mongoose.connection.readyState === 1) {
    return;
  }

  isConnecting = true;

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });

    console.log("✅ MongoDB connected successfully");
  } catch (err) {
    console.error("❌ MongoDB connection failed:", err.message);
    scheduleReconnect();
  } finally {
    isConnecting = false;
  }
}

mongoose.connection.on("connected", () => {
  console.log("✅ MongoDB connection established");
});
mongoose.connection.on("disconnected", () => {
  console.error("⚠️ MongoDB connection lost. Ready state:", mongoose.connection.readyState);
  scheduleReconnect();
});

mongoose.connection.on("error", (err) => {
  console.error("❌ MongoDB connection error:", err);
});

mongoose.connection.on("close", () => {
  console.error("🔌 MongoDB connection closed");
});

void connectDB();
