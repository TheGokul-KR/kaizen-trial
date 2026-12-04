const { Input, BufferSource, MP4, QTFF, WEBM } = require("mediabunny");

const maxPhotoBytes = 1024 * 1024;
const maxVideoBytes = 3 * 1024 * 1024;
const maxVideoSeconds = 15;
const maxRepairPhotos = 2;
const photoTypes = {
  "image/jpeg": { names: /\.jpe?g$/i, matches: data => data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) },
  "image/png": { names: /\.png$/i, matches: data => data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  "image/webp": { names: /\.webp$/i, matches: data => data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP" },
};
const videoFormats = {
  "video/mp4": { names: /\.mp4$/i, formats: [MP4, QTFF] },
  "video/quicktime": { names: /\.mov$/i, formats: [QTFF, MP4] },
  "video/webm": { names: /\.webm$/i, formats: [WEBM] },
};
const invalidVideo = "This video couldn’t be read. Choose a playable MP4, MOV, or WebM clip.";

function repairPhotoSlots(ticket) {
  const legacy = ticket.repairImages ?? ticket.get?.("repairImages");
  const files = [...(ticket.resolutionAttachments || []), ...(Array.isArray(legacy) ? legacy : [])];
  const unique = new Map();
  for (const file of files) {
    if (!file) continue;
    const key = typeof file === "string" ? file : file.url || file.path || file.publicId || file._id;
    unique.set(key ? String(key) : Symbol(), file);
  }
  const currentBytes = [...unique.values()].reduce((sum, file) => sum + (Number(file.size) || 0), 0);
  return Math.max(0, Math.min(maxRepairPhotos - unique.size, Math.floor((maxRepairPhotos * maxPhotoBytes - currentBytes) / maxPhotoBytes)));
}

function resolutionPhotoSlots(ticket) {
  // Keep earlier proof intact and reserve one fresh photo even after repeated rework.
  return Math.max(1, repairPhotoSlots(ticket));
}

async function fileError(file, allowVideo) {
  const photo = photoTypes[file.mimetype];
  if (photo?.names?.test(file.originalname)) {
    if (file.size > maxPhotoBytes) return "Each photo must be 1 MB or smaller.";
    if (!photo.matches(file.buffer)) return "This file does not match its photo format. Choose a JPG, PNG, or WebP image.";
    return null;
  }
  if (!allowVideo) return "Repair evidence accepts JPG, PNG, or WebP photos.";
  const video = videoFormats[file.mimetype];
  if (!video?.names?.test(file.originalname)) return "Choose a JPG, PNG, WebP, MP4, MOV, or WebM file.";
  if (file.size > maxVideoBytes) return "The video must be 3 MB or smaller.";

  const input = new Input({ source: new BufferSource(file.buffer), formats: video.formats });
  try {
    if (!(await input.getPrimaryVideoTrack())) return invalidVideo;
    const duration = await input.computeDuration();
    if (!Number.isFinite(duration) || duration <= 0) return invalidVideo;
    return duration > maxVideoSeconds ? "The video must be 15 seconds or shorter." : null;
  } catch {
    return invalidVideo;
  } finally {
    input.dispose();
  }
}

module.exports = { fileError, maxPhotoBytes, maxVideoBytes, maxRepairPhotos, resolutionPhotoSlots };
