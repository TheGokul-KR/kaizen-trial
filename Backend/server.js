const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const http = require("http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const { loadSession } = require("./utils/session");
const { serveLegacyAttachment } = require("./utils/ticketMedia");
const cookieParser = require("cookie-parser");
const pushRoutes = require("./routes/pushRoutes");
const {
  runEscalationCheck,
} = require("./services/escalationService");

require("dotenv").config();
const serveTrialWebsite = process.env.KAIZEN_TRIAL_WEB === "1";
if (serveTrialWebsite && process.env.RENDER_EXTERNAL_URL) {
  process.env.FRONTEND_URL ||= process.env.RENDER_EXTERNAL_URL;
}
require("./db");

const app = express();
const server = http.createServer(app);

// ============================================================
// CONFIGURATION
// ============================================================

app.set("trust proxy", 1);

const PORT = process.env.PORT || 3000;

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:4173",
  process.env.FRONTEND_URL,
].filter(Boolean);
// ============================================================
// CORS
// ============================================================

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests without an Origin header
      // such as Postman/server-side requests.
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new Error("Not allowed by CORS")
      );
    },
    credentials: true,
    exposedHeaders: ["X-Total-Count"],
  })
);

// ============================================================
// BODY PARSERS
// ============================================================

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

// ============================================================
// UPLOAD DIRECTORY
// ============================================================

const uploadDir = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

app.get("/uploads/:filename", serveLegacyAttachment(uploadDir));

// ============================================================
// HEALTH CHECK
// ============================================================

if (!serveTrialWebsite) {
  app.get("/", (_req, res) => {
    res.json({
      message: "IIET Engineering Block Complaint Management API",
      version: "2.0",
      status: "running",
    });
  });
}

app.get("/live", (_req, res) => res.json({ status: "ok" }));

app.get("/health", (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ status: "database unavailable" });
  }
  res.json({
    status: "ok",
    service: "iiet-engineering-block-backend",
  });
});

// ============================================================
// API ROUTES
// ============================================================

const authRoutes = require("./routes/auth");
const complaintRoutes = require("./routes/complaint");
const adminRoutes = require("./routes/adminRoutes");
const managementMessageRoutes = require("./routes/managementMessageRoutes");

app.use("/api/auth", authRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/management-messages", managementMessageRoutes);

// ============================================================
// SOCKET.IO
// ============================================================

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

// Make Socket.IO accessible to controllers if needed
app.set("io", io);

// =======================================================
// AUTOMATIC TICKET ESCALATION CHECK
// =======================================================

const ESCALATION_CHECK_INTERVAL = 5 * 60 * 1000;
const ESCALATION_INITIAL_DELAY = 10000;

let escalationCheckRunning = false;

const executeEscalationCheck = async () => {
  // Prevent overlapping checks.
  if (escalationCheckRunning) {
    console.log(
      "⏳ Previous escalation check is still running. Skipping this cycle."
    );
    return;
  }

  escalationCheckRunning = true;

  try {
    await runEscalationCheck(io);
  } catch (error) {
    console.error(
      "❌ Automatic escalation check failed:",
      error.message
    );
  } finally {
    escalationCheckRunning = false;
  }
};

setTimeout(() => {
  executeEscalationCheck();

  setInterval(() => {
    executeEscalationCheck();
  }, ESCALATION_CHECK_INTERVAL);
}, ESCALATION_INITIAL_DELAY);

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    const session = token && await loadSession(token);
    if (!session) return next(new Error("Authentication required"));
    socket.data.token = token;
    socket.data.userId = session.user.id;
    socket.data.expiresAt = session.expiresAt.getTime();
    next();
  } catch {
    next(new Error("Authentication failed"));
  }
});

io.on("connection", (socket) => {
  socket.join(["user:" + socket.data.userId, "ticket-updates"]);
  const expiry = setTimeout(() => socket.disconnect(true), Math.max(0, socket.data.expiresAt - Date.now()));
  socket.once("disconnect", () => clearTimeout(expiry));
});
app.use("/api/push", pushRoutes);

if (serveTrialWebsite) {
  const webDir = path.resolve(__dirname, "../Frontend/hostel-frontend/dist");
  const fingerprint = process.env.KAIZEN_ANDROID_FINGERPRINT?.trim() || "";
  if (/^(?:[0-9a-f]{64}|(?:[0-9a-f]{2}:){31}[0-9a-f]{2})$/i.test(fingerprint)) {
    const certificate = fingerprint.replace(/:/g, "").toUpperCase().match(/.{2}/g).join(":");
    app.get("/.well-known/assetlinks.json", (_req, res) => res.json([{
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: "com.kaizen.iiet.trial",
        sha256_cert_fingerprints: [certificate],
      },
    }]));
  }

  const staticWebsite = express.static(webDir);
  app.use((req, res, next) => {
    const reservedPath = /^\/(?:api|uploads|socket\.io|health|live|\.well-known)(?:\/|$)/i;
    if (reservedPath.test(req.path)) return next();
    res.set({
      "Content-Security-Policy": "script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    });
    return staticWebsite(req, res, (error) => {
      if (error) return next(error);
      if (req.method !== "GET" || path.extname(req.path) || !req.accepts("html")) return next();
      return res.sendFile("index.html", { root: webDir }, (sendError) => {
        if (sendError) next(sendError);
      });
    });
  });
}
// ============================================================
// 404 HANDLER
// ============================================================

app.use((req, res) => {
  res.status(404).json({
    message: "Route not found",
    path: req.originalUrl,
  });
});

// ============================================================
// GLOBAL ERROR HANDLER
// ============================================================

app.use((err, req, res, next) => {
  console.error("GLOBAL ERROR:", err);

  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({
      message: "CORS origin not allowed",
    });
  }

  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
  return res.status(status).json({ message: status === 500 ? "Internal server error" : "Invalid request" });
});

// ============================================================
// START SERVER
// ============================================================

server.listen(PORT, () => {
  console.log(
    `IIET Engineering Block backend running on port ${PORT}`
  );
});

module.exports = server;
