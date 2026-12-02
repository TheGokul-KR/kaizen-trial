export const MAX_PHOTO_BYTES = 1024 * 1024;
export const MAX_VIDEO_BYTES = 3 * 1024 * 1024;
const TARGET_PHOTO_BYTES = 500 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
const preparedPhotos = new WeakSet();
const checkedVideos = new WeakSet();

export async function prepareEvidencePhoto(file) {
  if (!PHOTO_TYPES.includes(file.type) || !file.size) {
    throw new Error(`${file.name}: choose a JPG, PNG, or WebP photo.`);
  }
  if (file.size <= TARGET_PHOTO_BYTES || preparedPhotos.has(file)) return file;

  const url = URL.createObjectURL(file);
  const image = new Image();
  let best = file.size <= MAX_PHOTO_BYTES ? file : null;
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: false });
    if (!context || !image.naturalWidth || !image.naturalHeight) throw new Error("Photo unavailable.");

    for (const [edge, quality] of [[1800, 0.86], [1600, 0.8], [1280, 0.74]]) {
      const scale = Math.min(1, edge / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const jpeg = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
      if (jpeg?.size && jpeg.size <= MAX_PHOTO_BYTES && (!best || jpeg.size < best.size)) {
        best = new File([jpeg], file.name.replace(/\.[^.]+$/, "") + ".jpg", {
          type: "image/jpeg", lastModified: file.lastModified,
        });
      }
      if (best?.size <= TARGET_PHOTO_BYTES) break;
    }
  } catch {
    if (!best) throw new Error(`${file.name}: couldn’t resize this photo. Choose a smaller one.`);
  } finally {
    URL.revokeObjectURL(url);
  }
  if (!best) throw new Error(`${file.name}: choose a photo that fits within 1 MB.`);
  preparedPhotos.add(best);
  return best;
}

export async function validateEvidenceVideo(file) {
  if (!VIDEO_TYPES.includes(file.type) || !file.size) throw new Error("Choose a playable MP4, MOV, or WebM video.");
  if (file.size > MAX_VIDEO_BYTES) throw new Error(`${file.name}: choose a video no larger than 3 MB.`);
  if (checkedVideos.has(file)) return file;

  const video = document.createElement("video");
  const url = URL.createObjectURL(file);
  try {
    const duration = await new Promise(resolve => {
      const done = value => {
        window.clearTimeout(timeout);
        resolve(value);
      };
      const timeout = window.setTimeout(() => done(null), 2000);
      video.preload = "metadata";
      video.onloadedmetadata = () => done(video.duration);
      video.onerror = () => done(null);
      video.src = url;
    });
    if (Number.isFinite(duration) && duration > 15) {
      throw new Error(`${file.name}: trim the video to 15 seconds or shorter.`);
    }
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
  checkedVideos.add(file);
  return file;
}
