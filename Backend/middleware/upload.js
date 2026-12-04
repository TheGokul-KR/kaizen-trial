const multer = require("multer");
const { deleteAttachment, uploadPrivateAttachment } = require("../utils/ticketMedia");
const { fileError, maxPhotoBytes, maxVideoBytes, maxRepairPhotos } = require("../utils/evidenceLimits");

const UPLOAD_RATE_LIMIT = 20;
const UPLOAD_RATE_WINDOW_MS = 30 * 60 * 1000;
const uploadAttempts = new Map();

function getRequesterKey(req) {
  const userId = req.user?.id || req.user?._id || req.user?.userId;
  if (userId) return "user:" + userId;
  return "ip:" + (req.ip || req.socket?.remoteAddress || "unknown");
}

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

const complaint = { field: "images", photos: 2, videos: 1 };
const repair = { field: "repairImages", photos: maxRepairPhotos, videos: 0 };

function uploadEvidence(policy, handler) {
  const parse = multer({
    storage: multer.memoryStorage(),
    limits: {
      files: policy.photos + policy.videos,
      fileSize: (policy.videos ? maxVideoBytes : maxPhotoBytes) + 1,
      fields: 40,
    },
  }).array(policy.field, policy.photos + policy.videos);

  return (req, res, next) => {
    if (!req.is("multipart/form-data")) return handler(req, res, next);

    const rateLimit = checkUploadRateLimit(req);
    if (!rateLimit.allowed) return res.status(429).json({ message: rateLimit.message });

    parse(req, res, error => {
      if (error) {
        const message = error.code === "LIMIT_FILE_SIZE"
          ? (policy.videos ? "The file is too large. Photos can be up to 1 MB and videos up to 3 MB." : "Each repair photo must be 1 MB or smaller.")
          : error.code === "LIMIT_FILE_COUNT"
            ? (policy.videos ? "Attach up to 2 photos and 1 video." : "Attach up to 2 repair photos.")
            : (error.message || "File upload failed.");
        return res.status(400).json({ message });
      }
      return saveEvidence(policy, handler, req, res, next).catch(next);
    });
  };
}

async function saveEvidence(policy, handler, req, res, next) {
  const files = req.files || [];
  if (files.length === 0) return handler(req, res, next);
  if (!policy.videos && files.length > req.repairPhotoSlots) {
    return res.status(409).json({ message: "Too many photos for this resolution. Remove extra photos and try again." });
  }

  const videoCount = files.filter(file => file.mimetype.startsWith("video/")).length;
  if (videoCount > policy.videos || files.length - videoCount > policy.photos) {
    return res.status(400).json({
      message: policy.videos ? "Attach up to 2 photos and 1 video." : "Attach up to 2 repair photos. Repair videos are not supported.",
    });
  }

  for (const file of files) {
    const message = file.size > 0 ? await fileError(file, policy.videos > 0) : "Uploaded file is empty.";
    if (message) return res.status(400).json({ message });
  }

  const uploaded = [];
  try {
    if (res.destroyed) return;
    const results = await Promise.allSettled(files.map(async ({ buffer, originalname, mimetype, size }) => {
      const folder = mimetype.startsWith("video/") ? "/iiet-complaints/videos" : "/iiet-complaints/images";
      const result = await uploadPrivateAttachment(buffer, originalname, mimetype, folder);
      if (result?.fileId) uploaded.push(result.fileId);
      if (!result?.url || !result?.fileId) throw new Error("Attachment storage returned incomplete information.");
      return { location: result.url, filename: result.fileId, originalname, mimetype, size };
    }));
    const failure = results.find(result => result.status === "rejected");
    if (failure) {
      const error = failure.reason;
      if (res.destroyed) return;
      if (error.code === "INVALID_MEDIA_SIGNATURE") return res.status(400).json({ message: error.message });
      if (error.code === "TRIAL_MEDIA_FULL") {
        const message = policy.videos
          ? "Trial attachment storage is full. Remove the attachments to save without files, or contact the trial administrator."
          : "Repair photo storage is full. Contact the administrator and try again.";
        return res.status(507).json({ message });
      }
      console.error("Ticket attachment storage failed:", error.name);
      const message = policy.videos
        ? "Could not save the attachments. Try again, or remove them to save without files."
        : "Could not save the repair photos. Try submitting the resolution again.";
      return res.status(503).json({ message });
    }
    if (res.destroyed) return;
    req.files = results.map(result => result.value);
    return await handler(req, res, next);
  } finally {
    if (!req.attachmentsSaved) {
      await Promise.all(uploaded.map(async id => {
        try {
          await deleteAttachment(id);
        } catch (error) {
          if (error.status !== 404) console.error("Unable to clean up attachment:", id, error.name);
        }
      }));
    }
  }
}

module.exports = {
  complaintEvidence: handler => uploadEvidence(complaint, handler),
  repairEvidence: handler => uploadEvidence(repair, handler),
};
