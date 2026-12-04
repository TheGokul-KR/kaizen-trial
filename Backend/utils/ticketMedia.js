const imagekitPackage = require("@imagekit/nodejs");
const jwt = require("jsonwebtoken");
const { useTrialMedia, storeTrialMedia, deleteTrialMedia, mediaPath } = require("./trialTicketMedia");
const { resolutionPhotoSlots } = require("./evidenceLimits");

const legacyName = /^[A-Za-z0-9_.-]+\.(?:png|jpe?g|webp|gif|avif|mp4|mov|webm|m4v|pdf)$/i;
const lifetime = 15 * 60;
let imagekit;

function cloud() {
  imagekit ||= new imagekitPackage.default({ privateKey: process.env.IMAGEKIT_PRIVATE_KEY, timeout: 30_000, maxRetries: 0 });
  return imagekit;
}

async function uploadPrivateAttachment(buffer, name, mimeType, folder) {
  if (useTrialMedia()) return storeTrialMedia(buffer, name, mimeType);
  return cloud().files.upload({
    file: await imagekitPackage.toFile(buffer, name, { type: mimeType }),
    fileName: name,
    folder,
    useUniqueFileName: true,
    isPrivateFile: true,
  });
}

function deleteAttachment(id) {
  if (id.startsWith("trial:")) return deleteTrialMedia(id.slice("trial:".length));
  return cloud().files.delete(id);
}

function attachmentUrl(req, raw) {
  if (typeof raw !== "string") return "";
  if (mediaPath.test(raw)) return raw;
  const local = raw.startsWith("/uploads/") && raw.slice("/uploads/".length);
  if (local && legacyName.test(local)) {
    const token = jwt.sign({ file: local }, process.env.JWT_SECRET, {
      audience: "kaizen-legacy-attachment", expiresIn: lifetime, algorithm: "HS256",
    });
    return req.protocol + "://" + req.get("host") + "/uploads/" + encodeURIComponent(local) + "?access=" + token;
  }

  try {
    const source = new URL(raw);
    const endpoint = new URL(process.env.IMAGEKIT_URL_ENDPOINT);
    const prefix = endpoint.pathname.replace(/\/$/, "") + "/";
    if (source.origin !== endpoint.origin || !source.pathname.startsWith(prefix)) return "";
    return cloud().helper.buildSrc({
      urlEndpoint: endpoint.href.replace(/\/$/, ""),
      src: source.pathname.slice(prefix.length),
      signed: true,
      expiresIn: lifetime,
    });
  } catch (error) {
    console.error("Ticket attachment link could not be created:", error.message);
    return "";
  }
}

function presentTicket(req, ticket) {
  const result = ticket.toObject ? ticket.toObject() : { ...ticket };
  delete result.submissionKey;
  if (req.user?.role === "Technician") {
    result.repairPhotoSlots = resolutionPhotoSlots(result);
    delete result.studentDetails;
    delete result.escalationEmailRecipients;
    delete result.technicianHistory;
    delete result.adminRemark;
  }
  for (const key of ["attachments", "images", "resolutionAttachments", "repairImages"]) {
    if (!Array.isArray(result[key])) continue;
    result[key] = result[key].map(file => {
      if (typeof file === "string") return attachmentUrl(req, file);
      return {
        _id: file._id, originalName: file.originalName, mimeType: file.mimeType,
        resourceType: file.resourceType, size: file.size, uploadedAt: file.uploadedAt,
        url: attachmentUrl(req, file.url || file.path || file.location || file.secure_url),
      };
    }).filter(file => typeof file === "string" ? file : file.url);
  }
  return result;
}

function serveLegacyAttachment(directory) {
  return (req, res) => {
    const filename = req.params.filename;
    if (!legacyName.test(filename) || typeof req.query.access !== "string") return res.sendStatus(404);
    try {
      const claims = jwt.verify(req.query.access, process.env.JWT_SECRET, {
        audience: "kaizen-legacy-attachment", algorithms: ["HS256"],
      });
      if (claims.file !== filename) return res.sendStatus(404);
    } catch {
      return res.sendStatus(404);
    }
    res.set({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
    return res.sendFile(filename, { root: directory, dotfiles: "deny" });
  };
}

module.exports = { deleteAttachment, presentTicket, serveLegacyAttachment, uploadPrivateAttachment };
