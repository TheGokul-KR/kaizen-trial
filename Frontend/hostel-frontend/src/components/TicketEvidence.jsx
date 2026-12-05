import { useEffect, useId, useRef, useState } from "react";
import { FileText, Play, X } from "lucide-react";
import api from "../services/api";
import { apiBaseUrl } from "../services/apiBase";

function getEvidenceFiles(files) {
  const seen = new Set();
  return files.flatMap((file, index) => {
    const source = typeof file === "string" ? file : file?.url;
    if (typeof source !== "string") return [];
    const url = /^https?:\/\//i.test(source) ? source
      : /^\/(?!\/)/.test(source) ? apiBaseUrl.replace(/\/api\/?$/, "") + source : "";
    const path = url.split(/[?#]/, 1)[0];
    if (!path || seen.has(path)) return [];
    seen.add(path);

    const mime = file?.mimeType || "";
    const type = mime.startsWith("video/") || file?.resourceType === "video" || /\.(mp4|mov|webm|m4v)$/i.test(path) ? "video"
      : mime.startsWith("image/") || file?.resourceType === "image" || /\.(jpe?g|png|webp|gif|avif)$/i.test(path) ? "image" : "file";
    return [{ url, path, type, name: file?.originalName || `Evidence ${index + 1}` }];
  });
}

const list = (value) => Array.isArray(value) ? value : [];

function evidenceGroups(ticket) {
  return {
    before: getEvidenceFiles([...list(ticket.attachments), ...list(ticket.images)]),
    after: getEvidenceFiles([...list(ticket.resolutionAttachments), ...list(ticket.repairImages)]),
  };
}

function EvidenceMedia({ file, freshUrl, thumbnail = false }) {
  const [media, setMedia] = useState({ url: file.url, attempt: 0, status: "ready" });
  const retrying = useRef(false);

  async function retry(automatic) {
    if (retrying.current) return;
    if (automatic && media.attempt > 0) {
      setMedia({ ...media, status: "failed" });
      return;
    }
    retrying.current = true;
    setMedia({ ...media, status: "loading" });
    try {
      const url = await freshUrl(file.path);
      const status = automatic && url === media.url ? "failed" : "ready";
      setMedia({ url, attempt: media.attempt + 1, status });
    } catch {
      setMedia({ ...media, status: "failed" });
    } finally {
      retrying.current = false;
    }
  }

  if (media.status !== "ready") {
    if (thumbnail) return <FileText className="mx-auto text-slate-500" aria-hidden="true" />;
    return (
      <div className="grid min-h-36 place-content-center justify-items-center gap-3 text-center text-sm" role="status">
        <p>{media.status === "loading" ? "Refreshing evidence…" : "This evidence couldn’t load."}</p>
        {media.status === "failed" && (
          <button type="button" onClick={() => void retry(false)} className="min-h-11 rounded-xl border px-4 font-semibold text-teal-800 hover:bg-teal-50">
            Retry preview
          </button>
        )}
      </div>
    );
  }

  const onError = () => void retry(true);
  return file.type === "video" ? (
    <video key={media.attempt} src={media.url} controls playsInline onError={onError} className="mx-auto max-h-[72dvh] w-full rounded-lg bg-black" />
  ) : (
    <img key={media.attempt} src={media.url} alt={thumbnail ? "" : file.name} loading={thumbnail ? "lazy" : undefined}
      decoding="async" onError={onError} className={thumbnail ? "h-full w-full object-cover" : "mx-auto max-h-[72dvh] object-contain"} />
  );
}

function EvidenceGroup({ title, description, empty, files, onPreview, freshUrl }) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
      <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      <p className="mt-1 text-xs text-slate-600">{description}</p>
      {files.length ? (
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {files.map((file) => file.type === "file" ? (
            <a key={file.url} href={file.url} target="_blank" rel="noreferrer"
              className="flex min-h-14 items-center gap-2 rounded-xl border bg-white p-2 text-xs font-semibold text-teal-800">
              <FileText size={16} className="shrink-0" aria-hidden="true" />
              <span className="break-all">{file.name}</span>
            </a>
          ) : (
            <button key={file.url} type="button" onClick={() => onPreview(file)}
              aria-label={`Preview ${title.toLowerCase()} evidence: ${file.name}`}
              className="relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
              {file.type === "image" ? (
                <EvidenceMedia file={file} freshUrl={freshUrl} thumbnail />
              ) : (
                <span className="flex h-full flex-col items-center justify-center gap-2 p-2 text-xs font-semibold text-slate-700">
                  <Play size={20} aria-hidden="true" />
                  Video
                </span>
              )}
            </button>
          ))}
        </div>
      ) : <p className="mt-3 text-xs text-slate-600">{empty}</p>}
    </div>
  );
}

export default function TicketEvidence({ ticket, className = "", refreshEndpoint }) {
  const heading = useId();
  const previewHeading = useId();
  const dialog = useRef(null);
  const request = useRef(null);
  const [preview, setPreview] = useState(null);
  const { before, after } = evidenceGroups(ticket);

  async function freshUrl(path) {
    if (!request.current) {
      const controller = new AbortController();
      const response = api.get(refreshEndpoint || `/complaints/${ticket._id}`, { signal: controller.signal })
        .then(({ data }) => evidenceGroups(data))
        .finally(() => { request.current = null; });
      request.current = { controller, response };
    }
    const evidence = await request.current.response;
    const match = [...evidence.before, ...evidence.after].find(file => file.path === path);
    if (!match) throw new Error("Evidence is no longer available.");
    return match.url;
  }

  useEffect(() => () => request.current?.controller.abort(), []);

  useEffect(() => {
    if (preview && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [preview]);

  const closePreview = () => {
    setPreview(null);
    dialog.current?.close();
  };

  return (
    <section className={className} aria-labelledby={heading}>
      <h2 id={heading} className="text-base font-bold text-slate-800">Before &amp; After Evidence</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <EvidenceGroup title="Before" description="Photos and videos submitted by the HOD with the complaint."
          empty="No complaint evidence uploaded." files={before} onPreview={setPreview} freshUrl={freshUrl} />
        <EvidenceGroup title="After" description="Repair evidence submitted by the technician."
          empty="No repair evidence submitted yet." files={after} onPreview={setPreview} freshUrl={freshUrl} />
      </div>
      <dialog ref={dialog} aria-labelledby={previewHeading}
        onCancel={(event) => { event.preventDefault(); closePreview(); }}
        className="m-auto w-[min(92vw,64rem)] max-w-none rounded-2xl bg-white p-3 text-slate-800 shadow-xl backdrop:bg-slate-950/80">
        {preview && (
          <>
            <div className="mb-2 flex items-center justify-between gap-3">
              <h3 id={previewHeading} className="min-w-0 break-words text-sm font-semibold">{preview.name}</h3>
              <button type="button" onClick={closePreview} aria-label="Close evidence preview"
                className="grid min-h-11 min-w-11 place-items-center rounded-xl hover:bg-slate-100">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <EvidenceMedia key={preview.url} file={preview} freshUrl={freshUrl} />
          </>
        )}
      </dialog>
    </section>
  );
}
