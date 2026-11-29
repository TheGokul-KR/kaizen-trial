const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const mongoose = require("mongoose");
const Complaint = require("../models/complaint");
const { canReadTicket } = require("./ticketAccess");

const collectionName = "trialTicketMedia";
const maxStoredBytes = 120 * 1024 * 1024;
const mediaPath = /^\/api\/complaints\/evidence\/([a-f0-9]{24})$/;
const mimeTypes = new Set([
  "image/jpeg", "image/png", "image/webp",
  "video/mp4", "video/quicktime", "video/webm",
]);

let uploads = Promise.resolve();

function useTrialMedia() {
  return process.env.KAIZEN_TRIAL_WEB === "1" &&
    !process.env.IMAGEKIT_PRIVATE_KEY && !process.env.IMAGEKIT_URL_ENDPOINT;
}

function bucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: collectionName });
}

function matchesTrialMediaType(buffer, mime) {
  switch (mime) {
    case "image/jpeg": return buffer.subarray(0, 3).toString("hex") === "ffd8ff";
    case "image/png": return buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
    case "image/webp": return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
    case "video/webm": return buffer.subarray(0, 4).toString("hex") === "1a45dfa3";
    case "video/mp4":
    case "video/quicktime": return buffer.length >= 12 && buffer.toString("ascii", 4, 8) === "ftyp";
    default: return false;
  }
}

function storeTrialMedia(buffer, name, mimeType) {
  // Serialize quota checks and writes on the single trial web instance.
  const upload = uploads.then(async () => {
    if (!matchesTrialMediaType(buffer, mimeType)) {
      const error = new Error("This file does not match its photo or video format. Try exporting it again.");
      error.code = "INVALID_MEDIA_SIGNATURE";
      throw error;
    }
    const [usage] = await mongoose.connection.db.collection(collectionName + ".files")
      .aggregate([{ $group: { _id: null, bytes: { $sum: "$length" } } }]).toArray();
    if ((usage?.bytes || 0) + buffer.length > maxStoredBytes) {
      const error = new Error("Trial attachment storage is full.");
      error.code = "TRIAL_MEDIA_FULL";
      throw error;
    }

    const storage = bucket();
    const id = new mongoose.Types.ObjectId();
    const destination = storage.openUploadStreamWithId(id, name, { metadata: { mimeType } });
    try {
      await pipeline(Readable.from([buffer]), destination);
    } catch (error) {
      await storage.delete(id).catch(() => {});
      throw error;
    }
    return { fileId: "trial:" + id, url: "/api/complaints/evidence/" + id, name };
  });
  uploads = upload.catch(() => {});
  return upload;
}

async function deleteTrialMedia(id) {
  await bucket().delete(new mongoose.Types.ObjectId(id));
}

function requestedRange(value, size) {
  if (!value) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2])) return false;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) return false;
  return { start, end };
}

async function serveTrialMedia(req, res) {
  const url = "/api/complaints/evidence/" + req.params.fileId;
  const match = mediaPath.exec(url);
  if (!match) return res.sendStatus(404);

  const ticket = await Complaint.findOne({
    isDeleted: { $ne: true },
    $or: [{ "attachments.url": url }, { "resolutionAttachments.url": url }],
  }).select("department createdBy resolutionVerifiedBy assignedTechnician status").lean();
  if (!ticket || !canReadTicket(ticket, req.user)) return res.sendStatus(404);

  const id = new mongoose.Types.ObjectId(match[1]);
  const storage = bucket();
  const [file] = await storage.find({ _id: id }).limit(1).toArray();
  const mime = file?.metadata?.mimeType;
  if (!file?.length || !mimeTypes.has(mime)) return res.sendStatus(404);

  res.set({
    "Cache-Control": "private, no-store",
    "Content-Type": mime,
    "Content-Disposition": "inline",
    "Accept-Ranges": "bytes",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  const range = requestedRange(req.get("range"), file.length);
  if (range === false) {
    return res.set("Content-Range", "bytes */" + file.length).status(416).end();
  }
  const options = range ? { start: range.start, end: range.end + 1 } : undefined;
  if (range) {
    res.status(206).set({
      "Content-Range": `bytes ${range.start}-${range.end}/${file.length}`,
      "Content-Length": String(range.end - range.start + 1),
    });
  } else {
    res.set("Content-Length", String(file.length));
  }
  if (req.method === "HEAD") return res.end();

  await pipeline(storage.openDownloadStream(id, options), res).catch(error => {
    if (error.code !== "ERR_STREAM_PREMATURE_CLOSE") console.error("Trial evidence stream failed:", error.name);
  });
}

module.exports = { useTrialMedia, storeTrialMedia, deleteTrialMedia, serveTrialMedia, mediaPath };
