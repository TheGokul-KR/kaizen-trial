import { useEffect, useMemo, useRef, useState } from "react";
import { showTicketFeedback } from "../components/ticketFeedback";
import BrandLoader from "../components/BrandLoader";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  saveTechnicianDraft,
  loadTechnicianDraft,
  deleteTechnicianDraft,
} from "../hodDraftStorage";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  History,
  Image as ImageIcon,
  MapPin,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Upload,
  Video,
  Wrench,
  Zap,
  X,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import api from "../services/api";
import { apiBaseUrl } from "../services/apiBase";
import { toast } from "react-toastify";
import { getSocket } from "../services/socket";

/* Presentation only: colours tuned for the light theme */
const STATUS_CFG = {
  Assigned: { color: "#b45309", bg: "#fef3c7", dot: "#f59e0b", label: "ASSIGNED" },
  Accepted: { color: "#0369a1", bg: "#e0f2fe", dot: "#0ea5e9", label: "ACCEPTED" },
  "In Progress": { color: "#c2410c", bg: "#ffedd5", dot: "#fb923c", label: "IN PROGRESS" },
  "Resolution Submitted": { color: "#6d28d9", bg: "#ede9fe", dot: "#8b5cf6", label: "AWAITING HOD" },
  "Resolution Rejected": { color: "#b91c1c", bg: "#fee2e2", dot: "#ef4444", label: "REWORK REQUIRED" },
  Completed: { color: "#15803d", bg: "#dcfce7", dot: "#22c55e", label: "COMPLETED" },
  Closed: { color: "#475569", bg: "#f1f5f9", dot: "#64748b", label: "CLOSED" },
  Cancelled: { color: "#4b5563", bg: "#f3f4f6", dot: "#6b7280", label: "CANCELLED" },
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};


const isPast = (value) => {
  if (!value) return false;

  const date = new Date(value);

  return !Number.isNaN(date.getTime()) && date.getTime() < Date.now();
};

const normalizeUrl = (attachment) => {
  if (!attachment) return "";
  const direct = typeof attachment === "string" ? attachment : (
    attachment.url || attachment.secure_url || attachment.secureUrl || attachment.path || attachment.location
  );
  if (typeof direct !== "string") return "";
  if (/^https?:\/\//i.test(direct)) return direct;

  const base = apiBaseUrl.replace(/\/api\/?$/, "");
  if (direct.startsWith("/api/complaints/evidence/")) return base + direct;
  const filename = direct.replace(/^\/+/, "").replace(/^uploads\//, "");
  return `${base}/uploads/${filename}`;
};

const isVideoAttachment = (attachment) => {
  const resourceType = String(
    attachment?.resourceType || attachment?.resource_type || ""
  ).toLowerCase();

  const mime = String(
    attachment?.mimeType || attachment?.mimetype || attachment?.type || ""
  ).toLowerCase();

  return resourceType === "video" || mime.startsWith("video/");
};

const humanFileSize = (bytes) => {
  if (!bytes) return "";

  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const getLocationText = (ticket) => {
  const location = ticket?.location || {};

  const parts = [
    location.floor,
    location.area,
    location.roomName || location.roomNumber,
  ].filter(Boolean);

  if (parts.length) {
    return parts.join(" • ");
  }

  if (ticket?.roomNumber) {
    return `Room ${ticket.roomNumber}`;
  }

  return "Engineering Block";
};

const getRoomText = (ticket) => {
  const location = ticket?.location || {};

  return (
    location.roomName ||
    location.roomNumber ||
    location.className ||
    ticket?.classroom?.className ||
    "Not specified"
  );
};

const getEvidence = (ticket) => {
  if (Array.isArray(ticket?.resolutionAttachments)) {
    return ticket.resolutionAttachments;
  }

  if (Array.isArray(ticket?.repairImages)) {
    return ticket.repairImages;
  }

  return [];
};

const getOriginalAttachments = (ticket) => {
  if (Array.isArray(ticket?.attachments)) {
    return ticket.attachments;
  }

  if (Array.isArray(ticket?.images)) {
    return ticket.images;
  }

  return [];
};

/* ── animation presets (presentation only) ── */
const EASE = [0.16, 1, 0.3, 1];
const rise = (delay = 0) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, ease: EASE, delay },
});

const CARD =
  "rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-[0_18px_40px_-30px_rgba(14,70,80,0.55)]";

/* =========================================================
   WRENCH TRACK  (presentation only)
========================================================= */

const STEPS = ["Assigned", "Working", "Submit", "Verified"];

const stepIndex = (status) => {
  switch (status) {
    case "Assigned":
      return 0;

    case "Accepted":
    case "In Progress":
    case "Resolution Rejected":
      return 1;

    case "Resolution Submitted":
      return 2;

    case "Completed":
    case "Closed":
      return 3;

    default:
      return -1;
  }
};

/* Rendered on the dark hero, so colours are light-on-dark */
function JobTrack({ status }) {
  const idx = stepIndex(status);
  if (idx < 0) return null;

  const rejected = status === "Resolution Rejected";
  const last = STEPS.length - 1;
  const done = idx === last;
  const accent = rejected ? "#fb7185" : done ? "#4ade80" : "#5eead4";
  const pct = (idx / last) * 100;

  return (
    <div className="mt-6" role="img" aria-label={`Progress: ${STEPS[idx]}`}>
      <div className="relative mx-4 h-9">
        <div className="absolute left-0 right-0 top-[16px] h-1 rounded-full bg-white/20" />
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1, ease: EASE, delay: 0.2 }}
          className="absolute left-0 top-[16px] h-1 rounded-full"
          style={{ background: accent, boxShadow: `0 0 14px ${accent}` }}
        />

        {STEPS.map((step, i) => {
          const reached = i <= idx;
          const current = i === idx;

          return (
            <span
              key={step}
              className="absolute top-0 flex h-9 w-9 -translate-x-1/2 items-center justify-center"
              style={{ left: `${(i / last) * 100}%` }}
            >
              {current && (
                <span
                  className="tk-pulse absolute inset-0 rounded-full"
                  style={{ background: accent, opacity: 0.35 }}
                />
              )}
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.15 + i * 0.12, type: "spring", stiffness: 320, damping: 18 }}
                className="relative flex items-center justify-center rounded-full border-2"
                style={{
                  width: current ? 30 : 20,
                  height: current ? 30 : 20,
                  borderColor: reached ? accent : "rgba(255,255,255,0.35)",
                  background: current ? "#fff" : reached ? accent : "#0a4a55",
                  color: current ? "#0a4a55" : "#06303a",
                }}
              >
                {current ? (
                  <Wrench size={14} className="tk-wob" />
                ) : reached ? (
                  <Check size={11} strokeWidth={3} />
                ) : null}
              </motion.span>
            </span>
          );
        })}
      </div>

      <div className="relative mx-4 mt-1 h-4">
        {STEPS.map((step, i) => (
          <span
            key={step}
            className="absolute whitespace-nowrap text-[10.5px]"
            style={{
              color: i === idx ? accent : "rgba(255,255,255,0.6)",
              fontWeight: i === idx ? 800 : 600,
              ...(i === 0
                ? { left: -8 }
                : i === last
                ? { right: -8 }
                : { left: `${(i / last) * 100}%`, transform: "translateX(-50%)" }),
            }}
          >
            {step}
          </span>
        ))}
      </div>
    </div>
  );
}

/* Presentation only: preview of a selected local file, with cleanup */
function FilePreview({ file }) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  if (!url) {
    return <div className="h-16 w-24 shrink-0 rounded-lg bg-slate-200" />;
  }

  return file.type.startsWith("video/") ? (
    <video
      src={url}
      controls
      playsInline
      preload="metadata"
      className="h-16 w-24 shrink-0 rounded-lg bg-black object-contain"
    />
  ) : (
    <img
      src={url}
      alt={`Preview ${file.name}`}
      className="h-16 w-24 shrink-0 rounded-lg object-cover"
    />
  );
}

function TechnicianComplaintView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [clockNow, setClockNow] = useState(Date.now());

  useEffect(() => {
    const timerId = setInterval(() => {
      setClockNow(Date.now());
    }, 1000);

    return () => clearInterval(timerId);
  }, []);

  const [actionLoading, setActionLoading] = useState(false);

  const [showEtaModal, setShowEtaModal] = useState(false);
  const [expectedResolutionAt, setExpectedResolutionAt] = useState("");

  const [solutionSummary, setSolutionSummary] = useState("");
  const [repairFiles, setRepairFiles] = useState([]);

  const [draftPrompt, setDraftPrompt] = useState(false);
  const [draftData, setDraftData] = useState(null);
  const [draftChecked, setDraftChecked] = useState(false);
  const [draftSaving, setDraftSaving] = useState(false);

  const technicianDraftId = useMemo(() => {
    const technicianId =
      sessionStorage.getItem("techMasterId") ||
      sessionStorage.getItem("userId") ||
      null;

    return technicianId ? "technician-resolution-" + technicianId + "-" + id : null;
  }, [id]);

  const [preview, setPreview] = useState(null);

  const [isAssignedToMe, setIsAssignedToMe] = useState(false);

  const [assignmentChecking, setAssignmentChecking] = useState(true);

  const fetchComplaint = async (showSpinner = false) => {
    if (showSpinner) {
      setRefreshing(true);
    }

    try {
      const response = await api.get(`/complaints/${id}`);

      const ticket = response.data || null;

      setComplaint(ticket);

      if (ticket?.resolutionSummary) {
        setSolutionSummary(ticket.resolutionSummary);
      }
    } catch (error) {
      console.error("TECHNICIAN TICKET FETCH ERROR:", error);

      try {
        const response = await api.get("/complaints/technician");

        const list = Array.isArray(response.data) ? response.data : [];

        const ticket = list.find((item) => String(item._id) === String(id));

        setComplaint(ticket || null);

        if (ticket?.resolutionSummary) {
          setSolutionSummary(ticket.resolutionSummary);
        }
      } catch (fallbackError) {
        console.error("TECHNICIAN TICKET FALLBACK ERROR:", fallbackError);

        setComplaint(null);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const verifyAssignment = async () => {
    setAssignmentChecking(true);

    try {
      const response = await api.get("/complaints/technician");

      const list = Array.isArray(response.data) ? response.data : [];

      const mine = list.some((ticket) => String(ticket._id) === String(id));

      setIsAssignedToMe(mine);
    } catch (error) {
      console.error("ASSIGNMENT CHECK ERROR:", error);

      setIsAssignedToMe(false);
    } finally {
      setAssignmentChecking(false);
    }
  };

  useEffect(() => {
    fetchComplaint();
    verifyAssignment();
  }, [id]);

  const draftLoadedFor = useRef(null);

  useEffect(() => {
    if (
      !technicianDraftId ||
      loading ||
      assignmentChecking ||
      !complaint ||
      String(complaint._id) !== String(id) ||
      !isAssignedToMe ||
      !["In Progress", "Resolution Rejected"].includes(complaint.status) ||
      draftLoadedFor.current === technicianDraftId
    ) {
      return;
    }

    draftLoadedFor.current = technicianDraftId;
    let cancelled = false;

    const checkDraft = async () => {
      try {
        const saved = await loadTechnicianDraft(technicianDraftId);

        if (cancelled) return;

        if (saved && (saved.solutionSummary || saved.repairFiles?.length)) {
          setDraftData(saved);
          setDraftPrompt(true);
        }
      } catch (error) {
        console.warn("Unable to recover technician draft:", error);
      } finally {
        if (!cancelled) setDraftChecked(true);
      }
    };

    checkDraft();

    return () => {
      cancelled = true;
    };
  }, [
    id,
    technicianDraftId,
    loading,
    assignmentChecking,
    complaint,
    isAssignedToMe,
  ]);

  useEffect(() => {
    const socket = getSocket();

    if (!socket) {
      return undefined;
    }

    const handleUpdate = (data) => {
      if (String(data?._id || data?.id || "") === String(id)) {
        fetchComplaint();
        verifyAssignment();
      }
    };

    socket.on("complaintUpdated", handleUpdate);

    socket.on("resolutionSubmitted", handleUpdate);

    socket.on("resolutionVerified", handleUpdate);

    return () => {
      socket.off("complaintUpdated", handleUpdate);

      socket.off("resolutionSubmitted", handleUpdate);

      socket.off("resolutionVerified", handleUpdate);
    };
  }, [id]);

  const statusConfig = STATUS_CFG[complaint?.status] || {
    color: "#475569",
    bg: "#f1f5f9",
    dot: "#94a3b8",
    label: String(complaint?.status || "UNKNOWN").toUpperCase(),
  };

  const evidence = useMemo(() => getEvidence(complaint), [complaint]);

  const originalAttachments = useMemo(
    () => getOriginalAttachments(complaint),
    [complaint]
  );

  const canStart =
    isAssignedToMe &&
    ["Assigned", "Accepted"].includes(complaint?.status);

  const canUploadEvidence =
    isAssignedToMe &&
    ["Assigned", "Accepted", "In Progress", "Resolution Rejected"].includes(
      complaint?.status
    );
  const canSubmitResolution =
    isAssignedToMe &&
    ["In Progress", "Resolution Rejected"].includes(complaint?.status);

  // Automatically save technician resolution drafts
  useEffect(() => {
    if (
      !draftChecked ||
      draftPrompt ||
      !isAssignedToMe ||
      !canSubmitResolution ||
      actionLoading
    ) {
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setDraftSaving(true);

        await saveTechnicianDraft(technicianDraftId, {
          solutionSummary,
          repairFiles,
        });
      } catch (error) {
        console.warn("Unable to save technician draft:", error);
      } finally {
        setDraftSaving(false);
      }
    }, 700);

    return () => clearTimeout(timer);
  }, [
    draftChecked,
    draftPrompt,
    isAssignedToMe,
    canSubmitResolution,
    actionLoading,
    technicianDraftId,
    solutionSummary,
    repairFiles,
  ]);

  const resolutionWaitingForHod = complaint?.status === "Resolution Submitted";




  const eta = complaint?.technicianExpectedResolutionAt;

  const etaOverdue = complaint?.status === "In Progress" && isPast(eta);


  const etaMilliseconds = eta ? new Date(eta).getTime() : NaN;

  const etaIsValid = Number.isFinite(etaMilliseconds);

  const timerStopped = ["Completed", "Closed", "Cancelled"].includes(
    String(complaint?.status || "").trim()
  );

  const remainingSeconds = etaIsValid
    ? Math.floor((etaMilliseconds - clockNow) / 1000)
    : 0;

  const timerDisplay = (() => {
    if (timerStopped) return "TIMER STOPPED";
    if (!etaIsValid) return "ETA NOT SET";

    const totalSeconds = Math.abs(remainingSeconds);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const time = [
      String(hours).padStart(2, "0"),
      String(minutes).padStart(2, "0"),
      String(seconds).padStart(2, "0"),
    ].join(":");

    const duration = days > 0 ? `${days}d ${time}` : time;

    return remainingSeconds >= 0
      ? `TIME LEFT ${duration}`
      : `OVERDUE BY ${duration}`;
  })();

  const performAction = async (action) => {
    if (!complaint || !isAssignedToMe) {
      return;
    }

    setActionLoading(true);

    try {


      if (action === "start") {
        if (!expectedResolutionAt) {
          toast.error("Set an expected resolution time first.");

          return;
        }

        const etaDate = new Date(expectedResolutionAt);

        if (Number.isNaN(etaDate.getTime())) {
          toast.error("Please choose a valid date and time.");

          return;
        }

        if (etaDate.getTime() <= Date.now()) {
          toast.error("Expected resolution time must be in the future.");

          return;
        }

        await api.patch(`/complaints/${id}/start`, {
          expectedResolutionAt: etaDate.toISOString(),
        });

        showTicketFeedback("started");

        setShowEtaModal(false);
        setExpectedResolutionAt("");
      }
      if (action === "submit") {
        const summary = solutionSummary.trim();

        if (summary.length < 10) {
          toast.error(
            "Please provide a clear resolution summary of at least 10 characters."
          );

          return;
        }

        if (!canSubmitResolution) {
          toast.error(
            "Resolution can only be submitted while the ticket is in progress or requires rework."
          );

          return;
        }

        // Send the summary and selected evidence together.
        const formData = new FormData();

        formData.append("status", "Resolution Submitted");

        formData.append("solutionSummary", summary);

        formData.append("resolutionSummary", summary);

        formData.append("remark", summary);

        repairFiles.forEach((file) => {
          formData.append("repairImages", file);
        });

        const response = await api.patch(`/complaints/${id}/status`, formData);

        const savedTicket = response.data?.ticket || response.data;

        // Confirm the backend returned the saved attachments.
        const savedAttachments = savedTicket?.resolutionAttachments || [];

        if (repairFiles.length > 0 && savedAttachments.length === 0) {
          toast.error(
            "Resolution was submitted, but the evidence was not confirmed as saved. Please contact the administrator."
          );

          await fetchComplaint(true);
          return;
        }

        showTicketFeedback("submitted", repairFiles.length > 0 ? "The HOD received your resolution and evidence." : undefined);

        // Clear local draft after successful resolution submission.
        setRepairFiles([]);

        try {
          await deleteTechnicianDraft(technicianDraftId);
        } catch (error) {
          console.warn("Unable to clear submitted technician draft:", error);
        }
      }
      await fetchComplaint(true);
      await verifyAssignment();
    } catch (error) {
      console.error("TECHNICIAN ACTION ERROR:", error);

      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Unable to update ticket."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleRepairFiles = (event) => {
    const selected = Array.from(event.target.files || []);
    if (!selected.length) return;

    const allowedTypes = new Set([
      "image/jpeg", "image/png", "image/webp",
      "video/mp4", "video/quicktime", "video/webm",
    ]);
    const MAX_TOTAL_BYTES = 15 * 1024 * 1024;
    const nextFiles = [...repairFiles];

    for (const file of selected) {
      if (!allowedTypes.has(file.type)) {
        toast.error(`${file.name}: use JPG, PNG, WebP, MP4, MOV, or WebM.`);
        continue;
      }
      const duplicate = nextFiles.some((existing) =>
        existing.name === file.name && existing.size === file.size &&
        existing.lastModified === file.lastModified
      );
      if (duplicate) continue;

      const isVideo = file.type.startsWith("video/");
      const videoCount = nextFiles.filter((item) => item.type.startsWith("video/")).length;
      const imageCount = nextFiles.filter((item) => item.type.startsWith("image/")).length;
      if (isVideo && videoCount >= 1) {
        toast.error("You can select only 1 video.");
        continue;
      }
      if (!isVideo && imageCount >= 2) {
        toast.error("You can select only 2 photos.");
        continue;
      }
      const totalBytes = nextFiles.reduce((sum, item) => sum + item.size, 0) + file.size;
      if (totalBytes > MAX_TOTAL_BYTES) {
        toast.error("All selected evidence must fit within 15 MB combined.");
        continue;
      }
      nextFiles.push(file);
    }

    setRepairFiles(nextFiles);
    event.target.value = "";
  };


  const timelineEvents = useMemo(() => {
    if (!complaint) {
      return [];
    }

    if (Array.isArray(complaint.timeline) && complaint.timeline.length) {
      return [...complaint.timeline].sort(
        (a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0)
      );
    }

    return [];
  }, [complaint]);

  const rejectionReason =
    complaint?.resolutionRejectionReason ||
    complaint?.hodResolutionRemark ||
    "";

  const location = complaint?.location || {};

  const context = complaint?.reportSource
    ? `${complaint.reportSource}${
        complaint.reportSourceName ? ` • ${complaint.reportSourceName}` : ""
      }`
    : "HOD reported";

  /* ---------- presentation-only derived values ---------- */
  const timerIsClock = !timerStopped && etaIsValid;
  const timerLabel = timerStopped
    ? "Timer stopped"
    : !etaIsValid
    ? "ETA not set"
    : remainingSeconds >= 0
    ? "Time left"
    : "Overdue by";
  const timerDigits = timerDisplay.replace(/^(TIME LEFT|OVERDUE BY)\s*/, "");
  const timerTone = timerStopped
    ? "emerald"
    : remainingSeconds < 0
    ? "red"
    : "teal";

  const createdMs = complaint?.createdAt
    ? new Date(complaint.createdAt).getTime()
    : NaN;
  const ringProgress = timerStopped
    ? 1
    : etaIsValid && Number.isFinite(createdMs) && etaMilliseconds > createdMs
    ? Math.min(1, Math.max(0, (clockNow - createdMs) / (etaMilliseconds - createdMs)))
    : 0;
  const RING_R = 54;
  const RING_C = 2 * Math.PI * RING_R;
  const ringColor =
    timerTone === "emerald" ? "#10b981" : timerTone === "red" ? "#ef4444" : "#0e8f9a";

  const priorityStyle =
    complaint?.priority === "Critical"
      ? "bg-red-500/90 text-white"
      : complaint?.priority === "High"
      ? "bg-orange-400 text-white"
      : complaint?.priority === "Medium"
      ? "bg-amber-300 text-amber-950"
      : "bg-emerald-300 text-emerald-950";

  const summaryLength = solutionSummary.trim().length;
  const summaryReady = summaryLength >= 10;

  const shell =
    "relative min-h-[100dvh] overflow-x-hidden bg-[#eaf4f6] text-slate-900 antialiased";
  const fontStyle = { fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif" };

  if (loading) {
    return (
      <div className={`${shell} flex items-center justify-center`} style={fontStyle}>
        <div className="flex flex-col items-center gap-4">
          <div className="relative h-16 w-16">
            <motion.span
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
              className="absolute inset-0 rounded-full border-[3px] border-teal-100 border-t-teal-600"
            />
            <span className="absolute inset-0 flex items-center justify-center text-teal-600">
              <Wrench size={20} />
            </span>
          </div>
          <p className="text-[12px] font-bold text-slate-400">Loading work order…</p>
        </div>
      </div>
    );
  }

  if (!complaint) {
    return (
      <div className={`${shell} flex items-center justify-center p-6`} style={fontStyle}>
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-[430px] rounded-[28px] bg-white p-8 text-center shadow-xl ring-1 ring-slate-200"
        >
          <XCircle size={48} className="mx-auto mb-4 text-slate-300" />
          <h2 className="text-[19px] font-extrabold">Ticket not found</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-500">
            The ticket may have been removed or is no longer available.
          </p>
          <button
            type="button"
            onClick={() => navigate("/technician")}
            className="mt-5 w-full rounded-2xl bg-gradient-to-r from-[#1fbfc4] to-[#0e8f9a] py-3.5 text-[13px] font-bold text-white transition active:scale-[0.98]"
          >
            Back to dashboard
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <>
      <style>{`
        @keyframes tkWob { 0%,100%{transform:rotate(-16deg)} 50%{transform:rotate(16deg)} }
        @keyframes tkBlink { 0%,100%{opacity:1} 50%{opacity:.45} }
        @keyframes tkPulse { 0%{transform:scale(.8);opacity:.6} 100%{transform:scale(1.9);opacity:0} }
        @keyframes tkShine { 0%{transform:translateX(-120%)} 60%,100%{transform:translateX(220%)} }
        @keyframes tkFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-3px)} }
        .tk-wob { animation: tkWob 2.8s ease-in-out infinite; }
        .tk-blink { animation: tkBlink 1.2s ease-in-out infinite; }
        .tk-pulse { animation: tkPulse 2s ease-out infinite; }
        .tk-float { animation: tkFloat 3.2s ease-in-out infinite; }
        .tk-shine::after { content:''; position:absolute; inset:0; width:40%; background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent); animation: tkShine 3s ease-in-out infinite; }
        .tk-grid { background-image: linear-gradient(rgba(255,255,255,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.07) 1px, transparent 1px); background-size: 26px 26px; }
        @media (prefers-reduced-motion: reduce) { .tk-wob, .tk-blink, .tk-pulse, .tk-float, .tk-shine::after { animation: none; } }
      `}</style>

      <div className={shell} style={fontStyle}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[380px] bg-[radial-gradient(60%_80%_at_15%_0%,rgba(31,191,196,0.22),transparent),radial-gradient(50%_70%_at_95%_10%,rgba(14,143,154,0.14),transparent)]" />

        {/* ══ HEADER ══ */}
        <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
          <div className="mx-auto flex h-16 w-full max-w-[1080px] items-center justify-between gap-3 px-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => navigate("/technician")}
                aria-label="Back to dashboard"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:-translate-x-0.5 hover:border-teal-300 hover:text-teal-600 active:scale-95"
              >
                <ArrowLeft size={17} />
              </button>
              <div className="min-w-0 leading-tight">
                <p className="text-[10px] font-bold text-slate-400">Work order</p>
                <p className="truncate text-[15px] font-extrabold tracking-tight">
                  {complaint.ticketNumber ||
                    `TICKET #${String(complaint._id).slice(-6).toUpperCase()}`}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => fetchComplaint(true)}
                disabled={refreshing}
                title="Refresh ticket"
                aria-label="Refresh ticket"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:text-teal-600 active:scale-95 disabled:opacity-50"
              >
                <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
              </button>

              <AnimatePresence mode="wait">
                <motion.span
                  key={statusConfig.label}
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-extrabold tracking-wide"
                  style={{ background: statusConfig.bg, color: statusConfig.color }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: statusConfig.dot }}
                  />
                  {statusConfig.label}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main className="relative mx-auto w-full max-w-[1080px] space-y-4 px-3 pb-24 pt-4 sm:px-5 sm:pt-5">
          {/* ══ ALERTS ══ */}
          {!assignmentChecking && !isAssignedToMe && (
            <motion.div
              {...rise()}
              className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4"
            >
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-red-500" />
              <div>
                <p className="text-[12px] font-extrabold text-red-600">
                  Not currently assigned to you
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-slate-600">
                  This ticket is view-only. Administrative reassignment may have
                  changed the assigned technician.
                </p>
              </div>
            </motion.div>
          )}

          {complaint.status === "Resolution Rejected" && (
            <motion.div
              {...rise()}
              className="flex items-start gap-3 rounded-2xl border border-red-200 bg-gradient-to-r from-red-50 to-white p-4"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-500">
                <XCircle size={19} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-red-600">HOD rework request</p>
                <p className="mt-1 text-[13px] font-bold text-red-800">
                  The submitted resolution was not accepted by the HOD.
                </p>
                <p className="mt-1.5 text-[12px] leading-relaxed text-slate-600">
                  {rejectionReason ||
                    "Review the issue again, perform the required corrective work, and submit a new resolution."}
                </p>
              </div>
            </motion.div>
          )}

          {etaOverdue && (
            <motion.div
              {...rise()}
              className="tk-blink flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-3.5"
            >
              <Clock size={18} className="shrink-0 text-red-500" />
              <div>
                <p className="text-[11px] font-extrabold text-red-600">
                  Expected resolution time exceeded
                </p>
                <p className="mt-0.5 text-[11.5px] text-slate-600">
                  Expected by {formatDate(eta)}
                </p>
              </div>
            </motion.div>
          )}

          {/* ══ HERO: title + track ══ */}
          <motion.section
            {...rise(0.05)}
            className="relative overflow-hidden rounded-[30px] bg-gradient-to-br from-[#06303a] via-[#0a4a55] to-[#0b6f7c] p-5 text-white shadow-[0_28px_60px_-28px_rgba(6,48,58,0.9)] sm:p-7"
          >
            <div aria-hidden="true" className="tk-grid pointer-events-none absolute inset-0 opacity-60" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-16 h-56 w-56 rounded-full bg-teal-300/10 blur-2xl" />

            <div className="relative">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-extrabold ring-1 ring-white/20 backdrop-blur">
                  {String(complaint.category || "GENERAL").toUpperCase()}
                </span>
                {complaint.priority && (
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${priorityStyle}`}>
                    {complaint.priority.toUpperCase()}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-white/80">
                  <MapPin size={10} />
                  {getLocationText(complaint)}
                </span>
              </div>

              <p className="mt-4 text-[11px] font-bold text-teal-200">Maintenance request</p>
              <h1 className="mt-1 text-[26px] font-extrabold leading-[1.12] tracking-tight sm:text-[34px]">
                {complaint.title || "Maintenance Ticket"}
              </h1>

              <JobTrack status={complaint.status} />

              <div className="mt-6 rounded-2xl border border-white/15 bg-white/10 px-4 py-3.5 text-[13.5px] leading-relaxed text-white/95 backdrop-blur">
                {complaint.complaintText || "No complaint description provided."}
              </div>
            </div>
          </motion.section>

          {/* ══ TWO COLUMNS ══ */}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* ── RIGHT (first on phones): countdown + actions ── */}
            <div className="order-first space-y-4 lg:order-none lg:col-start-2 lg:row-start-1 lg:sticky lg:top-[88px] lg:self-start">
              {eta && (
                <motion.section
                  {...rise(0.1)}
                  className={`overflow-hidden rounded-[28px] border p-5 ${
                    timerTone === "emerald"
                      ? "border-emerald-200 bg-emerald-50"
                      : timerTone === "red"
                      ? "border-red-200 bg-red-50"
                      : "border-teal-200 bg-white"
                  }`}
                >
                  <p className="text-[11px] font-bold text-slate-500">Resolution countdown</p>

                  <div className="mt-3 flex items-center gap-4">
                    <div className="relative h-[112px] w-[112px] shrink-0">
                      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                        <circle cx="60" cy="60" r={RING_R} fill="none" stroke="rgba(100,116,139,0.18)" strokeWidth="9" />
                        <motion.circle
                          cx="60"
                          cy="60"
                          r={RING_R}
                          fill="none"
                          stroke={ringColor}
                          strokeWidth="9"
                          strokeLinecap="round"
                          strokeDasharray={RING_C}
                          initial={{ strokeDashoffset: RING_C }}
                          animate={{ strokeDashoffset: RING_C * (1 - ringProgress) }}
                          transition={{ duration: reduce ? 0 : 0.9, ease: EASE }}
                        />
                      </svg>
                      <span
                        className={`absolute inset-0 flex items-center justify-center ${
                          timerTone === "red" ? "tk-blink" : ""
                        }`}
                        style={{ color: ringColor }}
                      >
                        <Clock size={26} />
                      </span>
                    </div>

                    <div className="min-w-0">
                      <p className="text-[10.5px] font-bold text-slate-500">{timerLabel}</p>
                      {timerIsClock ? (
                        <p
                          className={`mt-0.5 text-[26px] font-extrabold leading-none tabular-nums tracking-tight ${
                            timerTone === "red" ? "text-red-600" : "text-teal-700"
                          }`}
                        >
                          {timerDigits}
                        </p>
                      ) : (
                        <p
                          className={`mt-0.5 text-[17px] font-extrabold tracking-tight ${
                            timerTone === "emerald" ? "text-emerald-600" : "text-slate-500"
                          }`}
                        >
                          {timerDisplay}
                        </p>
                      )}
                      <p className="mt-2 text-[11px] leading-snug text-slate-500">
                        Expected {formatDate(eta)}
                      </p>
                    </div>
                  </div>
                </motion.section>
              )}

              {/* technician action */}
              <motion.section {...rise(0.15)} className={CARD}>
                <SectionHead kicker="Technician action" title="Work progress" icon={<Wrench size={19} />} />

                {canStart && (
                  <ActionPanel
                    title="Ticket assigned to you"
                    description="Set an approximate resolution date and time before starting work. The administration and concerned HOD can monitor your ETA."
                    icon={<Clock size={19} />}
                    color="#0e8f9a"
                    action={
                      <button
                        type="button"
                        onClick={() => setShowEtaModal(true)}
                        disabled={actionLoading}
                        className="tk-shine relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#1fbfc4] to-[#0e8f9a] px-5 py-3.5 text-[13px] font-extrabold text-white shadow-lg shadow-teal-700/25 transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Play size={15} fill="currentColor" />
                        Start work
                      </button>
                    }
                  />
                )}

                {complaint.status === "In Progress" && isAssignedToMe && (
                  <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-4">
                    <div className="flex items-center gap-3">
                      <span className="tk-float flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-500">
                        <Zap size={17} />
                      </span>
                      <div>
                        <p className="text-[11px] font-extrabold text-orange-600">Work in progress</p>
                        <p className="mt-0.5 text-[12px] text-slate-600">
                          Complete the repair and submit resolution evidence.
                        </p>
                      </div>
                    </div>

                    {eta && (
                      <p
                        className={`mt-3 flex items-center gap-2 text-[11.5px] ${
                          etaOverdue ? "font-bold text-red-600" : "text-slate-500"
                        }`}
                      >
                        <CalendarClock size={14} />
                        Expected resolution: {formatDate(eta)}
                      </p>
                    )}
                  </div>
                )}

                {complaint.status === "Resolution Submitted" && (
                  <ActionPanel
                    title="Resolution sent to HOD"
                    description="Your resolution has been submitted. The ticket is now waiting for HOD confirmation. No further technician action is required unless the HOD requests rework."
                    icon={<ShieldCheck size={19} />}
                    color="#8b5cf6"
                  />
                )}

                {complaint.status === "Completed" && (
                  <ActionPanel
                    title="Resolution accepted"
                    description="The HOD has confirmed your resolution. This work order is completed."
                    icon={<CheckCircle2 size={19} />}
                    color="#22c55e"
                  />
                )}

                {complaint.status === "Closed" && (
                  <ActionPanel
                    title="Ticket closed"
                    description="This maintenance ticket has been formally closed by administration."
                    icon={<CheckCircle2 size={19} />}
                    color="#64748b"
                  />
                )}

                {complaint.status === "Cancelled" && (
                  <ActionPanel
                    title="Ticket cancelled"
                    description="This work order has been cancelled and no further technician action is required."
                    icon={<XCircle size={19} />}
                    color="#6b7280"
                  />
                )}

                {!isAssignedToMe &&
                  ["Assigned", "Accepted", "In Progress", "Resolution Rejected"].includes(
                    complaint.status
                  ) && (
                    <ActionPanel
                      title="Assignment changed"
                      description="This ticket is not currently assigned to your technician account. The available actions are therefore disabled."
                      icon={<AlertTriangle size={19} />}
                      color="#ef4444"
                    />
                  )}
              </motion.section>

              {resolutionWaitingForHod && (
                <motion.section
                  {...rise(0.2)}
                  className="rounded-[28px] border border-violet-200 bg-violet-50/60 p-5"
                >
                  <div className="flex items-start gap-3.5">
                    <span className="tk-float flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">
                      <Clock size={19} />
                    </span>
                    <div>
                      <p className="text-[10.5px] font-extrabold text-violet-600">
                        Awaiting HOD confirmation
                      </p>
                      <p className="mt-1 text-[18px] font-extrabold tracking-tight">
                        Resolution submitted
                      </p>
                      <p className="mt-2 text-[12.5px] leading-relaxed text-slate-600">
                        Your repair resolution has been submitted successfully. The HOD
                        will review the work and either confirm it or request rework.
                      </p>

                      {complaint.resolutionSubmittedAt && (
                        <p className="mt-2.5 text-[10.5px] font-semibold text-slate-400">
                          Submitted {formatDate(complaint.resolutionSubmittedAt)}
                        </p>
                      )}
                    </div>
                  </div>
                </motion.section>
              )}
            </div>

            {/* ── LEFT: details, evidence, submit, timeline ── */}
            <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
              {/* details */}
              <motion.section {...rise(0.1)} className={CARD}>
                <SectionHead kicker="Ticket" title="Details" icon={<FileText size={19} />} />

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <InfoBox icon={<MapPin size={15} />} label="Location" value={getLocationText(complaint)} />
                  <InfoBox icon={<FileText size={15} />} label="Room / area" value={getRoomText(complaint)} />
                  <InfoBox icon={<Wrench size={15} />} label="Issue type" value={complaint.issueType || "Not specified"} />
                  <InfoBox icon={<History size={15} />} label="Reported by" value={context} />
                </div>

                {location.locationRemarks && (
                  <div className="mt-2.5 rounded-xl border-l-4 border-teal-300 bg-teal-50/60 p-3 text-[12px] leading-relaxed text-slate-600">
                    <strong className="text-slate-500">Location note:</strong>{" "}
                    {location.locationRemarks}
                  </div>
                )}

                {originalAttachments.length > 0 && (
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <p className="mb-2.5 text-[10.5px] font-bold text-slate-400">
                      Original evidence
                    </p>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {originalAttachments.map((attachment, index) => {
                        const url = normalizeUrl(attachment);

                        if (!url) {
                          return null;
                        }

                        const video = isVideoAttachment(attachment);

                        return (
                          <motion.button
                            key={`${url}-${index}`}
                            type="button"
                            whileHover={{ y: -3 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() =>
                              setPreview({
                                url,
                                video,
                                name: attachment.originalName || `Evidence ${index + 1}`,
                              })
                            }
                            className="group relative aspect-[1.5] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm"
                          >
                            {video ? (
                              <video
                                src={url}
                                muted
                                preload="metadata"
                                className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                              />
                            ) : (
                              <img
                                src={url}
                                alt={attachment.originalName || "Ticket evidence"}
                                className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                              />
                            )}
                            <span className="absolute inset-0 flex items-center justify-center bg-gradient-to-t from-black/50 to-transparent opacity-80 transition group-hover:opacity-100">
                              {video ? (
                                <Video size={18} color="#fff" />
                              ) : (
                                <ImageIcon size={18} color="#fff" />
                              )}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </motion.section>

              {/* resolution evidence */}
              {(canUploadEvidence ||
                evidence.length > 0 ||
                complaint.status === "Resolution Submitted" ||
                complaint.status === "Completed") && (
                <motion.section {...rise(0.15)} className={CARD}>
                  <SectionHead
                    kicker="Resolution evidence"
                    title="Photos & videos"
                    sub="Upload proof of the completed repair."
                    icon={<Upload size={19} />}
                    tone="violet"
                  />

                  {canUploadEvidence && (
                    <>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="group flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-3 py-3.5 text-center text-[12px] font-bold text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-100 active:scale-[0.98]">
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            capture="environment"
                            onChange={handleRepairFiles}
                            className="hidden"
                          />
                          <ImageIcon size={17} /> Take photo
                        </label>
                        <label className="group flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-3 py-3.5 text-center text-[12px] font-bold text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-100 active:scale-[0.98]">
                          <input
                            type="file"
                            accept="video/mp4,video/quicktime,video/webm"
                            capture="environment"
                            onChange={handleRepairFiles}
                            className="hidden"
                          />
                          <Video size={17} /> Record video
                        </label>
                        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-white px-3 py-4 text-center text-[12px] font-bold text-slate-700 transition hover:border-violet-400 hover:bg-violet-50 active:scale-[0.99] sm:col-span-2">
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
                            multiple
                            onChange={handleRepairFiles}
                            className="hidden"
                          />
                          <Upload size={17} /> Attach photos / videos from files
                        </label>
                      </div>
                      <p className="mt-2 text-[10.5px] leading-relaxed text-slate-500">
                        Use Take photo or Record video for direct capture, or attach existing media from your device. Maximum 2 photos + 1 video · 15 MB combined. Direct capture availability depends on your device and browser.
                      </p>

                      <AnimatePresence initial={false}>
                        {repairFiles.length > 0 && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-3">
                              <p className="mb-2 text-[10.5px] font-bold text-slate-400">
                                Selected files · {repairFiles.length}
                              </p>

                              <div className="space-y-1.5">
                                <AnimatePresence initial={false}>
                                  {repairFiles.map((file, index) => (
                                    <motion.div
                                      key={`${file.name}-${file.lastModified}`}
                                      layout
                                      initial={{ opacity: 0, x: -14 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      exit={{ opacity: 0, x: 14 }}
                                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5"
                                    >
                                      <div className="flex min-w-0 items-center gap-2.5">
                                        <FilePreview file={file} />
                                        <div className="min-w-0">
                                          <p className="truncate text-[12px] font-semibold text-slate-700">{file.name}</p>
                                          <p className="mt-0.5 text-[10px] text-slate-400">{humanFileSize(file.size)}</p>
                                        </div>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          setRepairFiles((current) =>
                                            current.filter((_, i) => i !== index)
                                          )
                                        }
                                        aria-label="Remove file"
                                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 transition hover:border-red-200 hover:text-red-500"
                                      >
                                        <X size={13} />
                                      </button>
                                    </motion.div>
                                  ))}
                                </AnimatePresence>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </>
                  )}

                  {evidence.length > 0 && (
                    <div className="mt-5">
                      <p className="mb-2.5 text-[10.5px] font-bold text-slate-400">
                        Uploaded evidence · {evidence.length}
                      </p>

                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {evidence.map((attachment, index) => {
                          const url = normalizeUrl(attachment);

                          if (!url) {
                            return null;
                          }

                          const video = isVideoAttachment(attachment);

                          return (
                            <motion.button
                              key={`${url}-${index}`}
                              type="button"
                              whileHover={{ y: -3 }}
                              whileTap={{ scale: 0.97 }}
                              onClick={() =>
                                setPreview({
                                  url,
                                  video,
                                  name:
                                    attachment.originalName ||
                                    `Resolution evidence ${index + 1}`,
                                })
                              }
                              className="group relative aspect-[1.35] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm"
                            >
                              {video ? (
                                <video
                                  src={url}
                                  muted
                                  preload="metadata"
                                  className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                                />
                              ) : (
                                <img
                                  src={url}
                                  alt={attachment.originalName || "Resolution evidence"}
                                  className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                                />
                              )}
                              <span className="absolute bottom-1.5 left-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-black/55 backdrop-blur">
                                {video ? (
                                  <Video size={14} color="#fff" />
                                ) : (
                                  <ImageIcon size={14} color="#fff" />
                                )}
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </motion.section>
              )}

              {/* resolution submission */}
              {canSubmitResolution && (
                <motion.section {...rise(0.2)} className={CARD}>
                  <SectionHead
                    kicker="Resolution"
                    title="Submit work"
                    sub="Describe what was repaired, replaced, adjusted or completed."
                    icon={<Send size={19} />}
                    tone="emerald"
                  />

                  <textarea
                    value={solutionSummary}
                    onChange={(event) => setSolutionSummary(event.target.value)}
                    placeholder="Example: Replaced the damaged switch, checked the wiring, tested the circuit and confirmed normal operation."
                    rows={6}
                    maxLength={5000}
                    className="min-h-[150px] w-full resize-y rounded-2xl border border-slate-200 bg-slate-50 p-4 text-[13px] leading-relaxed text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
                  />

                  <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-slate-100">
                    <motion.div
                      animate={{ width: `${Math.min(summaryLength / 10, 1) * 100}%` }}
                      transition={{ duration: 0.3 }}
                      className={`h-full rounded-full ${summaryReady ? "bg-emerald-500" : "bg-amber-400"}`}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-3 text-[10.5px] text-slate-400">
                    <span className={summaryReady ? "font-semibold text-emerald-600" : ""}>
                      {summaryReady
                        ? "Ready to submit"
                        : "Write at least 10 characters to submit."}
                    </span>
                    <span className="tabular-nums">
                      {draftSaving ? "Saving draft…" : "Draft auto-saved"} ·{" "}
                      {solutionSummary.length}/5000
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => performAction("submit")}
                    disabled={actionLoading || solutionSummary.trim().length < 10}
                    className="tk-shine relative mt-4 flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 py-4 text-[13.5px] font-extrabold text-white shadow-lg shadow-emerald-600/25 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
                  >
                    {actionLoading ? (
                      <BrandLoader compact />
                    ) : (
                      <Send size={15} />
                    )}
                    {actionLoading ? "Submitting..." : "Submit resolution to HOD"}
                  </button>
                </motion.section>
              )}

              {/* timeline */}
              <motion.section {...rise(0.25)} className={CARD}>
                <SectionHead
                  kicker="Audit trail"
                  title="Ticket timeline"
                  icon={<History size={19} />}
                  tone="slate"
                />

                {timelineEvents.length === 0 ? (
                  <p className="py-5 text-center text-[12px] text-slate-400">
                    No timeline events available.
                  </p>
                ) : (
                  <div className="relative pl-8">
                    <div className="absolute bottom-1 left-[9px] top-1 w-[2px] rounded-full bg-gradient-to-b from-teal-400 via-teal-200 to-slate-100" />

                    {timelineEvents.map((event, index) => {
                      const isLast = index === timelineEvents.length - 1;

                      return (
                        <motion.div
                          key={`${event.createdAt}-${index}`}
                          initial={{ opacity: 0, x: -12 }}
                          whileInView={{ opacity: 1, x: 0 }}
                          viewport={{ once: true, margin: "-20px" }}
                          transition={{ duration: 0.4, delay: Math.min(index, 6) * 0.05 }}
                          className={`relative ${isLast ? "" : "pb-5"}`}
                        >
                          <span
                            className={`absolute -left-8 top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 bg-white ${
                              isLast
                                ? "border-teal-500 ring-4 ring-teal-500/15"
                                : "border-teal-300"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isLast ? "tk-blink bg-teal-500" : "bg-teal-300"
                              }`}
                            />
                          </span>

                          <div
                            className={`flex items-start justify-between gap-3 rounded-2xl px-3 py-2.5 ${
                              isLast ? "bg-teal-50/70" : ""
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-[12.5px] font-bold text-slate-700">
                                {event.description || event.action || "Ticket updated"}
                              </p>
                              <p className="mt-1 text-[10.5px] text-slate-400">
                                {event.performedByName || "System"}
                                {event.performedByRole ? ` • ${event.performedByRole}` : ""}
                              </p>
                            </div>

                            <p className="shrink-0 text-right text-[10px] font-semibold text-slate-400">
                              {formatDate(event.createdAt)}
                            </p>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </motion.section>
            </div>
          </div>
        </main>

        {/* ══ DRAFT RECOVERY POPUP ══ */}
        <AnimatePresence>
          {draftPrompt && draftData && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[210] flex items-end justify-center bg-slate-900/55 p-4 backdrop-blur-sm sm:items-center"
            >
              <motion.div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="tk-draft-title"
                initial={{ opacity: 0, y: 40, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 40, scale: 0.97 }}
                transition={{ type: "spring", damping: 26, stiffness: 260 }}
                className="w-full max-w-[440px] overflow-hidden rounded-[28px] bg-white shadow-2xl"
              >
                <div className="relative bg-gradient-to-br from-amber-400 to-orange-500 px-6 py-5 text-white">
                  <span className="tk-float flex h-12 w-12 items-center justify-center rounded-2xl bg-white/25 ring-1 ring-white/40">
                    <FileText size={22} />
                  </span>
                  <h3 id="tk-draft-title" className="mt-3 text-[20px] font-extrabold tracking-tight">
                    Unfinished resolution found
                  </h3>
                </div>

                <div className="p-5">
                  <p className="text-[13px] leading-relaxed text-slate-600">
                    A saved resolution draft exists for this ticket. Would you like to continue?
                  </p>

                  <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteTechnicianDraft(technicianDraftId);
                        } catch (error) {
                          console.warn("Unable to delete technician draft:", error);
                        }

                        setSolutionSummary(complaint?.resolutionSummary || "");
                        setRepairFiles([]);
                        setDraftData(null);
                        setDraftPrompt(false);
                      }}
                      className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-[12.5px] font-bold text-slate-600 transition hover:bg-slate-50 active:scale-[0.98]"
                    >
                      Start fresh
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSolutionSummary(draftData.solutionSummary || "");
                        setRepairFiles(draftData.repairFiles || []);
                        setDraftPrompt(false);
                        setDraftData(null);
                      }}
                      className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-3 text-[12.5px] font-extrabold text-white shadow-md shadow-orange-500/25 transition active:scale-[0.98]"
                    >
                      Resume draft
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ══ ETA MODAL ══ */}
        <AnimatePresence>
          {showEtaModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (!actionLoading) {
                  setShowEtaModal(false);
                }
              }}
              className="fixed inset-0 z-[190] flex items-end justify-center bg-slate-900/55 p-4 backdrop-blur-sm sm:items-center"
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Set resolution ETA"
                initial={{ opacity: 0, y: 40, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 40, scale: 0.97 }}
                transition={{ type: "spring", damping: 26, stiffness: 260 }}
                onClick={(event) => event.stopPropagation()}
                className="w-full max-w-[520px] overflow-hidden rounded-[28px] bg-white shadow-2xl"
              >
                <div className="tk-grid relative bg-gradient-to-br from-[#1fbfc4] via-[#0e8f9a] to-[#0b6f7c] px-5 py-5 text-white">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="tk-float flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-white/35">
                        <CalendarClock size={22} />
                      </span>
                      <div>
                        <p className="text-[10.5px] font-bold text-white/80">Work start</p>
                        <h3 className="text-[20px] font-extrabold tracking-tight">
                          Set resolution ETA
                        </h3>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!actionLoading) {
                          setShowEtaModal(false);
                        }
                      }}
                      disabled={actionLoading}
                      aria-label="Close"
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white transition hover:bg-white/25 disabled:cursor-not-allowed"
                    >
                      <X size={17} />
                    </button>
                  </div>
                </div>

                <div className="p-5">
                  <p className="text-[13px] leading-relaxed text-slate-500">
                    Choose the approximate date and time by which you expect to
                    complete this job. This will be used for SLA/ETA monitoring.
                  </p>

                  <label className="mb-2 mt-4 block text-[11px] font-bold text-slate-500">
                    Expected resolution date & time
                  </label>

                  <input
                    type="datetime-local"
                    value={expectedResolutionAt}
                    min={new Date(Date.now() + 60 * 1000)
                      .toISOString()
                      .slice(0, 16)}
                    onChange={(event) =>
                      setExpectedResolutionAt(event.target.value)
                    }
                    disabled={actionLoading}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3.5 text-[14px] text-slate-800 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
                  />

                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-teal-50 p-3 text-[11.5px] leading-relaxed text-teal-700">
                    <Clock size={13} className="shrink-0" />
                    The selected time must be in the future.
                  </div>

                  <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (!actionLoading) {
                          setShowEtaModal(false);
                        }
                      }}
                      disabled={actionLoading}
                      className="rounded-xl border border-slate-200 px-5 py-3 text-[12.5px] font-bold text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      onClick={() => performAction("start")}
                      disabled={actionLoading || !expectedResolutionAt}
                      className="inline-flex min-w-[160px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1fbfc4] to-[#0e8f9a] px-5 py-3 text-[12.5px] font-extrabold text-white shadow-md shadow-teal-700/25 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
                    >
                      {actionLoading ? (
                        <>
                          <RefreshCw size={15} className="animate-spin" />
                          Starting...
                        </>
                      ) : (
                        <>
                          <Play size={15} fill="currentColor" />
                          Start work
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ══ PREVIEW ══ */}
        <AnimatePresence>
          {preview && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreview(null)}
              className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/85 p-5 backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Close preview"
                className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
              >
                <X size={18} />
              </button>

              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ type: "spring", damping: 26, stiffness: 260 }}
                onClick={(event) => event.stopPropagation()}
                className="flex max-h-[90vh] w-full max-w-[1000px] flex-col items-center gap-2.5"
              >
                {preview.video ? (
                  <video
                    src={preview.url}
                    controls
                    autoPlay
                    className="max-h-[82vh] max-w-full rounded-2xl bg-black shadow-2xl"
                  />
                ) : (
                  <img
                    src={preview.url}
                    alt={preview.name || "Preview"}
                    className="max-h-[82vh] max-w-full rounded-2xl bg-black object-contain shadow-2xl"
                  />
                )}

                {preview.name && (
                  <p className="text-center text-[11px] text-white/70">{preview.name}</p>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

function SectionHead({ kicker, title, sub, icon, tone = "teal" }) {
  const tones = {
    teal: "bg-teal-50 text-teal-600",
    violet: "bg-violet-50 text-violet-600",
    emerald: "bg-emerald-50 text-emerald-600",
    slate: "bg-slate-100 text-slate-500",
  };

  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <p className="text-[10.5px] font-bold text-slate-400">{kicker}</p>
        <h2 className="mt-0.5 text-[18px] font-extrabold tracking-tight">{title}</h2>
        {sub && <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">{sub}</p>}
      </div>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone] || tones.teal}`}>
        {icon}
      </span>
    </div>
  );
}

function InfoBox({ icon, label, value }) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-100 bg-slate-50 p-3.5 transition hover:-translate-y-0.5 hover:border-teal-200 hover:bg-teal-50/40">
      <div className="mb-1.5 flex items-center gap-2 text-teal-600">
        {icon}
        <span className="text-[10.5px] font-bold text-slate-400">{label}</span>
      </div>
      <p className="break-words text-[13px] font-medium leading-snug text-slate-700">{value || "—"}</p>
    </div>
  );
}

function ActionPanel({ title, description, icon, color, action = null }) {
  return (
    <div
      className="rounded-2xl p-4"
      style={{ background: `${color}12`, border: `1px solid ${color}33` }}
    >
      <div className="flex items-start gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ background: `${color}22`, color }}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] font-extrabold text-slate-800">{title}</p>
          <p className="mb-3.5 mt-1 text-[12.5px] leading-relaxed text-slate-500">
            {description}
          </p>
        </div>
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export default TechnicianComplaintView;
