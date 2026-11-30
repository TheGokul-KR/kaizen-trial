const express = require("express");
const { createHash } = require("node:crypto");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const http = require("http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const { loadSession, readSessionCookie } = require("./utils/session");
const { serveLegacyAttachment } = require("./utils/ticketMedia");
const cookieParser = require("cookie-parser");
const pushRoutes = require("./routes/pushRoutes");
const {
  runEscalationCheck,
} = require("./services/escalationService");

require("dotenv").config();
const serveTrialWebsite = process.env.KAIZEN_TRIAL_WEB === "1";
const serveProductionWebsite = process.env.KAIZEN_PRODUCTION_WEB === "1";
const serveWebsite = serveTrialWebsite || serveProductionWebsite;
if (serveTrialWebsite && process.env.RENDER_EXTERNAL_URL) {
  process.env.FRONTEND_URL = process.env.RENDER_EXTERNAL_URL;
}
if (serveProductionWebsite) {
  if (serveTrialWebsite) throw new Error("Choose only one KAIZEN website deployment mode.");
  const required = [
    "MONGO_URI", "JWT_SECRET", "FRONTEND_URL",
    "IMAGEKIT_PRIVATE_KEY", "IMAGEKIT_URL_ENDPOINT",
    "BREVO_API_KEY", "BREVO_SENDER_EMAIL",
    "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT",
  ];
  const missing = required.filter((key) => !process.env[key]?.trim());
  if (missing.length) throw new Error("Missing production configuration: " + missing.join(", "));
  if (process.env.NODE_ENV !== "production") throw new Error("Production KAIZEN requires NODE_ENV=production.");
  const site = URL.parse(process.env.FRONTEND_URL);
  if (site?.protocol !== "https:" || site.origin !== process.env.FRONTEND_URL) {
    throw new Error("FRONTEND_URL must be the public HTTPS origin without a trailing slash.");
  }
}
require("./db");

const app = express();
const server = http.createServer(app);
const parseCookies = cookieParser();
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.set({
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  });
  if (process.env.NODE_ENV === "production") res.set("Strict-Transport-Security", "max-age=31536000");
  next();
});

// ============================================================
// CONFIGURATION
// ============================================================

app.set("trust proxy", 1);

const PORT = process.env.PORT || 3000;

const developmentOrigins = process.env.NODE_ENV === "production" ? [] : [
  "http://localhost:5173", "http://localhost:5174", "http://localhost:4173",
];
const allowedOrigins = [...developmentOrigins, process.env.FRONTEND_URL].filter(Boolean);
const isAllowedOrigin = (origin) => origin === undefined || allowedOrigins.includes(origin);
// ============================================================
// CORS
// ============================================================

app.use(
  cors({
    origin: function (origin, callback) {
      if (isAllowedOrigin(origin)) {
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
app.use(parseCookies);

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

if (!serveWebsite) {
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

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.get("X-Kaizen-Request") !== "1") {
    return res.status(403).json({ message: "Open KAIZEN to make this change." });
  }
  next();
});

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
  allowRequest: (req, callback) => callback(null, isAllowedOrigin(req.headers.origin)),
});
io.engine.use(parseCookies);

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
    const token = readSessionCookie(socket.request);
    const session = token && await loadSession(token);
    if (!session) return next(new Error("Authentication required"));
    socket.data.token = token;
    socket.data.sessionKey = session.key;
    socket.data.userId = session.user.id;
    socket.data.expiresAt = session.expiresAt.getTime();
    next();
  } catch {
    next(new Error("Authentication failed"));
  }
});

io.on("connection", (socket) => {
  socket.join(["user:" + socket.data.userId, "session:" + socket.data.sessionKey, "ticket-updates"]);
  const expiry = setTimeout(() => socket.disconnect(true), Math.max(0, socket.data.expiresAt - Date.now()));
  socket.once("disconnect", () => clearTimeout(expiry));
});
app.use("/api/push", pushRoutes);

if (serveWebsite) {
  const webDir = path.resolve(__dirname, "../Frontend/hostel-frontend/dist");
  const introFile = path.resolve(webDir, "../src/startup/intro.js");
  const introScript = fs.readFileSync(introFile, "utf8").replace(/\r\n/g, "\n").trim();
  const introHash = createHash("sha256").update(introScript).digest("base64");
  const fingerprints = [process.env.KAIZEN_ANDROID_FINGERPRINT, process.env.KAIZEN_PLAY_FINGERPRINT]
    .map(value => value?.trim())
    .filter(value => /^(?:[0-9a-f]{64}|(?:[0-9a-f]{2}:){31}[0-9a-f]{2})$/i.test(value || ""))
    .map(value => value.replace(/:/g, "").toUpperCase().match(/.{2}/g).join(":"));
  if (serveTrialWebsite && fingerprints.length) {
    app.get("/.well-known/assetlinks.json", (_req, res) => res.json([{
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: "com.kaizen.iiet.trial",
        sha256_cert_fingerprints: [...new Set(fingerprints)],
      },
    }]));
  }

  const staticWebsite = express.static(webDir, {
    setHeaders(res, file) {
      if (file.startsWith(webDir + path.sep + "assets" + path.sep) && /-[\w-]{8,}\.(?:js|css)$/.test(file)) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      }
    },
  });
  app.use((req, res, next) => {
    const reservedPath = /^\/(?:api|uploads|socket\.io|health|live|\.well-known)(?:\/|$)/i;
    if (reservedPath.test(req.path)) return next();
    res.set({
      "Content-Security-Policy": `script-src 'self' 'sha256-${introHash}'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; frame-src 'none'; form-action 'self'`,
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
  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({
      message: "CORS origin not allowed",
    });
  }

  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error("Unhandled request error:", err.name);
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
