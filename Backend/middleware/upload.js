const multer = require("multer");
const { deleteAttachment, uploadPrivateAttachment } = require("../utils/ticketMedia");

// =======================================================
// APPLICATION MEDIA LIMITS
// =======================================================
//
// These limits are intentionally stricter than the old
// 50 MB per-file / 10-file configuration.
//
// Reason:
// - Prevent accidental large uploads
// - Prevent users from spamming media
// - Protect ImageKit free-tier usage
// - Keep Render memory usage under control
// =======================================================

const MAX_FILES_PER_REQUEST = 5;

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_VIDEO_SIZE = 25 * 1024 * 1024; // 25 MB

const MAX_TOTAL_UPLOAD_SIZE = 30 * 1024 * 1024; // 30 MB

// Maximum upload requests allowed for one authenticated user
// within the rate-limit window.
const UPLOAD_RATE_LIMIT = 20;

const UPLOAD_RATE_WINDOW_MS = 30 * 60 * 1000; // 30 minutes

// =======================================================
// SIMPLE APPLICATION-LEVEL UPLOAD RATE LIMITER
// =======================================================
//
// This is intentionally lightweight for the current
// prototype/demo.
//
// The key is normally the authenticated user's ID.
// IP is used as a fallback.
//
// NOTE:
// This memory-based limiter resets if the backend restarts.
// For a future multi-instance production deployment,
// Redis/shared rate limiting would be more appropriate.
// =======================================================

const uploadAttempts = new Map();

const getRequesterKey = (req) => {
  const userId =
    req.user?.id ||
    req.user?._id ||
    req.user?.userId ||
    req.user?.user_id;

  if (userId) {
    return `user:${String(userId)}`;
  }

  const ip =
    req.ip ||
    req.headers["x-forwarded-for"] ||
    req.socket?.remoteAddress ||
    "unknown";

  return `ip:${String(ip).split(",")[0].trim()}`;
};

const checkUploadRateLimit = (req) => {
  const key = getRequesterKey(req);
  const now = Date.now();

  let record = uploadAttempts.get(key);

  if (!record || now - record.windowStart >= UPLOAD_RATE_WINDOW_MS) {
    record = {
      windowStart: now,
      count: 0,
    };

    uploadAttempts.set(key, record);
  }

  if (record.count >= UPLOAD_RATE_LIMIT) {
    const remainingMs =
      UPLOAD_RATE_WINDOW_MS - (now - record.windowStart);

    const remainingMinutes = Math.max(
      1,
      Math.ceil(remainingMs / 60000)
    );

    return {
      allowed: false,
      message:
        `Too many media upload attempts. ` +
        `Please try again in approximately ${remainingMinutes} minute(s).`,
    };
  }

  record.count += 1;

  return {
    allowed: true,
  };
};

// Periodically remove expired rate-limit entries so this
// Map does not grow indefinitely.
const cleanupUploadAttempts = () => {
  const now = Date.now();

  for (const [key, record] of uploadAttempts.entries()) {
    if (now - record.windowStart >= UPLOAD_RATE_WINDOW_MS) {
      uploadAttempts.delete(key);
    }
  }
};

const cleanupTimer = setInterval(
  cleanupUploadAttempts,
  UPLOAD_RATE_WINDOW_MS
);

// Do not keep the Node process alive only because of this
// cleanup timer.
if (typeof cleanupTimer.unref === "function") {
  cleanupTimer.unref();
}

// =======================================================
// ALLOWED FILE TYPES
// =======================================================

const allowedMimeTypes = [
  // Images
  "image/jpeg",
  "image/png",
  "image/webp",

  // Videos
  "video/mp4",
  "video/quicktime",
  "video/webm",
];

const allowedExtensions = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "mp4",
  "mov",
  "webm",
];

// =======================================================
// FILE FILTER
// =======================================================

const fileFilter = (req, file, cb) => {
  const mimeTypeAllowed = allowedMimeTypes.includes(file.mimetype);

  const extension = file.originalname
    .split(".")
    .pop()
    .toLowerCase();

  const extensionAllowed =
    allowedExtensions.includes(extension);

  if (!mimeTypeAllowed || !extensionAllowed) {
    return cb(
      new Error(
        "Unsupported file type. Only JPG, JPEG, PNG, WEBP, MP4, MOV and WEBM files are allowed."
      ),
      false
    );
  }

  cb(null, true);
};

// =======================================================
// CUSTOM IMAGEKIT STORAGE ENGINE
// =======================================================
//
// Flow:
//
// Browser
//   ↓
// Multer
//   ↓
// This storage engine
//   ↓
// ImageKit
//   ↓
// req.files
//   ↓
// Existing complaintController.js
//
// The returned file object deliberately preserves the
// fields expected by complaintController.js.
// =======================================================

const storage = {
  _handleFile(req, file, cb) {
    const chunks = [];
    let totalSize = 0;

    const isVideo = file.mimetype.startsWith("video/");

    const maxSizeForThisFile = isVideo
      ? MAX_VIDEO_SIZE
      : MAX_IMAGE_SIZE;

    file.stream.on("data", (chunk) => {
      totalSize += chunk.length;

      // ---------------------------------------------------
      // Per-file protection
      // ---------------------------------------------------

      if (totalSize > maxSizeForThisFile) {
        file.stream.destroy(
          new Error(
            isVideo
              ? "Video is too large. Maximum allowed video size is 25 MB."
              : "Image is too large. Maximum allowed image size is 5 MB."
          )
        );

        return;
      }

      // ---------------------------------------------------
      // Total-request protection
      // ---------------------------------------------------

      const currentRequestTotal =
        req.__iietUploadTotalBytes || 0;

      if (
        currentRequestTotal + totalSize >
        MAX_TOTAL_UPLOAD_SIZE
      ) {
        file.stream.destroy(
          new Error(
            "Total media size for this request cannot exceed 30 MB."
          )
        );

        return;
      }

      chunks.push(chunk);
    });

    file.stream.on("error", (error) => {
      cb(error);
    });

    file.stream.on("end", async () => {
      try {
        if (!chunks.length) {
          return cb(
            new Error("Uploaded file is empty.")
          );
        }

        // -------------------------------------------------
        // Recalculate from the received chunks.
        // -------------------------------------------------

        const buffer = Buffer.concat(chunks);

        const actualSize = buffer.length;

        if (actualSize === 0) {
          return cb(
            new Error("Uploaded file is empty.")
          );
        }

        if (actualSize > maxSizeForThisFile) {
          return cb(
            new Error(
              isVideo
                ? "Video is too large. Maximum allowed video size is 25 MB."
                : "Image is too large. Maximum allowed image size is 5 MB."
            )
          );
        }

        const previousRequestBytes =
          req.__iietUploadTotalBytes || 0;

        if (
          previousRequestBytes + actualSize >
          MAX_TOTAL_UPLOAD_SIZE
        ) {
          return cb(
            new Error(
              "Total media size for this request cannot exceed 30 MB."
            )
          );
        }

        // -------------------------------------------------
        // Record accepted bytes for this request.
        // -------------------------------------------------

        req.__iietUploadTotalBytes =
          previousRequestBytes + actualSize;

        // -------------------------------------------------
        // ImageKit folder
        // -------------------------------------------------

        const folder = isVideo
          ? "/iiet-complaints/videos"
          : "/iiet-complaints/images";

        // -------------------------------------------------
        // Upload to ImageKit
        // -------------------------------------------------

        const result = await uploadPrivateAttachment(buffer, file.originalname, file.mimetype, folder);
        if (result?.fileId && req.destroyed && !req.complete) {
          await removeCloudFile(result.fileId);
          return cb(new Error("Upload cancelled."));
        }
        if (result?.fileId) req.uploadedFiles.add(result.fileId);

        if (!result || !result.url) {
          return cb(
            new Error(
              "ImageKit upload failed: no file URL returned."
            )
          );
        }

        // -------------------------------------------------
        // Preserve the fields expected by the existing
        // complaintController.js
        // -------------------------------------------------

        cb(null, {
          path: result.url,
          location: result.url,
          url: result.url,

          filename: result.fileId,
          publicId: result.fileId,
          public_id: result.fileId,

          originalname: file.originalname,
          mimetype: file.mimetype,
          size: actualSize,

          resourceType: isVideo
            ? "video"
            : "image",

          imagekitFileId: result.fileId,
          imagekitFilePath: result.filePath || "",
          imagekitName:
            result.name || file.originalname,
        });
      } catch (error) {
        if (error.code === "INVALID_MEDIA_SIGNATURE") return cb(error);
        if (error.code === "TRIAL_MEDIA_FULL") {
          const full = new Error("Trial attachment storage is full. Remove the attachments to submit the ticket, or contact the trial administrator.");
          full.status = 507;
          return cb(full);
        }
        console.error("Ticket attachment storage failed:", error.name);
        const unavailable = new Error("Could not save the attachments. Try again, or remove them to submit without files.");
        unavailable.status = 503;
        return cb(unavailable);
      }
    });
  },

  // -------------------------------------------------------
  // Multer cleanup hook
  // -------------------------------------------------------

  _removeFile(req, file, cb) {
    req.uploadedFiles?.delete(file.imagekitFileId);
    removeCloudFile(file.imagekitFileId).then(() => cb(), cb);
  },
};

// =======================================================
// MULTER UPLOAD INSTANCE
// =======================================================

const upload = multer({
  storage,

  limits: {
    // Hard maximum number of files in one request.
    files: MAX_FILES_PER_REQUEST,

    // Hard maximum individual stream size.
    //
    // This is intentionally 25 MB because videos are
    // allowed up to 25 MB.
    fileSize: MAX_VIDEO_SIZE,
  },

  fileFilter,
});

// =======================================================
// RATE-LIMITED UPLOAD WRAPPER
// =======================================================
//
// Existing routes can continue using:
//
// upload.array("images", 10)
//
// without changing the route architecture.
//
// The wrapper checks the upload attempt before Multer
// starts receiving the actual files.
// =======================================================

async function removeCloudFile(id) {
  if (!id) return;
  try {
    await deleteAttachment(id);
  } catch (error) {
    if (error.status !== 404) console.error("Unable to clean up attachment:", id, error.message);
  }
}

const rateLimitedUpload = {
  array(fieldName, maxCount = MAX_FILES_PER_REQUEST) {
    const multerMiddleware = upload.array(
      fieldName,
      Math.min(maxCount, MAX_FILES_PER_REQUEST)
    );

    return (req, res, next) => {
      const rateLimit = checkUploadRateLimit(req);

      if (!rateLimit.allowed) {
        return res.status(429).json({
          message: rateLimit.message,
        });
      }

      // Reset request-specific upload counter.
      req.__iietUploadTotalBytes = 0;
      req.uploadedFiles = new Set();
      res.once("finish", () => {
        if (!req.attachmentsSaved) void Promise.all([...req.uploadedFiles].map(removeCloudFile));
      });

      multerMiddleware(req, res, (err) => {
        if (err) {
          console.error(
            "Media upload rejected:",
            err.message
          );

          return res.status(err.status || 400).json({
            message:
              err.message ||
              "File upload failed.",
          });
        }

        // -------------------------------------------------
        // Final total-size safety check
        // -------------------------------------------------

        if (
          (req.__iietUploadTotalBytes || 0) >
          MAX_TOTAL_UPLOAD_SIZE
        ) {
          return res.status(400).json({
            message:
              "Total media size for this request cannot exceed 30 MB.",
          });
        }

        next();
      });
    };
  },
};

// =======================================================
// EXPORT
// =======================================================
//
// Keep the existing API:
//
// upload.array("images", 10)
//
// and:
//
// upload.array("repairImages", 10)
//
// =======================================================

module.exports = rateLimitedUpload;
