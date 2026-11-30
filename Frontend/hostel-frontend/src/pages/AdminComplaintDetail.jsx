import { useEffect, useMemo, useState } from "react";
import { showTicketFeedback } from "../components/ticketFeedback";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  UserCog,
  MapPin,
  Building2,
  User,
  Clock,
  History,
  MessageSquare,
  ShieldCheck,
  XCircle,
  RefreshCw,
  Loader2,
  Image as ImageIcon,
  Video,
  FileText,
  Send,
  Sparkles,
  ExternalLink,
  Tag,
  Wrench,
  Layers,
} from "lucide-react";

import api from "../services/api";
import { getSocket } from "../services/socket";
import "./AdminComplaintDetail.css";

/* =========================================================
   CONSTANTS
========================================================= */


const STATUS_STYLE = {
  "HOD Review": { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200", dot: "bg-purple-500" },
  "Returned to HOD": { bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-200", dot: "bg-orange-500" },
  "Admin Review": { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", dot: "bg-amber-500" },
  Verified: { bg: "bg-sky-50", text: "text-sky-700", border: "border-sky-200", dot: "bg-sky-500" },
  "Ready for Assignment": { bg: "bg-indigo-50", text: "text-indigo-700", border: "border-indigo-200", dot: "bg-indigo-500" },
  Assigned: { bg: "bg-teal-50", text: "text-teal-700", border: "border-teal-200", dot: "bg-teal-500" },
  Accepted: { bg: "bg-cyan-50", text: "text-cyan-700", border: "border-cyan-200", dot: "bg-cyan-500" },
  "In Progress": { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", dot: "bg-blue-500" },
  "Resolution Submitted": { bg: "bg-violet-50", text: "text-violet-700", border: "border-violet-200", dot: "bg-violet-500" },
  "Resolution Rejected": { bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200", dot: "bg-rose-500" },
  Completed: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", dot: "bg-emerald-500" },
  Closed: { bg: "bg-slate-100", text: "text-slate-700", border: "border-slate-200", dot: "bg-slate-500" },
  Cancelled: { bg: "bg-slate-100", text: "text-slate-600", border: "border-slate-200", dot: "bg-slate-400" },
};

const PRIORITY_STYLE = {
  Low: "bg-slate-100 text-slate-700 border-slate-200",
  Medium: "bg-blue-50 text-blue-700 border-blue-200",
  High: "bg-orange-500 text-white border-orange-500",
  Critical: "bg-rose-600 text-white border-rose-600",
};

/* Shared Ocean Mint surfaces */
const CARD_SHADOW = "shadow-[0_10px_26px_-16px_rgba(13,148,136,0.45)]";

/* =========================================================
   HELPERS
========================================================= */

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatShortDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const titleCase = (value) => {
  if (!value) return "—";
  return String(value)
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getStatusStyle = (status) =>
  STATUS_STYLE[status] || {
    bg: "bg-slate-100",
    text: "text-slate-600",
    border: "border-slate-200",
    dot: "bg-slate-400",
  };

const getAttachmentUrl = (attachment) => {
  if (!attachment) return "";

  if (typeof attachment === "string") {
    return attachment.trim();
  }

  return (
    attachment.url ||
    attachment.secure_url ||
    attachment.secureUrl ||
    attachment.fileUrl ||
    attachment.location ||
    attachment.path ||
    attachment.src ||
    ""
  ).trim();
};

const getAttachmentType = (attachment) => {
  if (!attachment) return "file";

  if (typeof attachment === "string") {
    return /\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(attachment)
      ? "video"
      : /\.(jpe?g|png|webp|gif)(\?.*)?$/i.test(attachment)
      ? "image"
      : "file";
  }

  const resourceType = String(
    attachment.resourceType || ""
  ).toLowerCase();

  const mimeType = String(
    attachment.mimeType ||
    attachment.mimetype ||
    attachment.type ||
    ""
  ).toLowerCase();

  const url = getAttachmentUrl(attachment);

  if (
    resourceType === "video" ||
    mimeType.startsWith("video/") ||
    /\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(url)
  ) {
    return "video";
  }

  if (
    resourceType === "image" ||
    mimeType.startsWith("image/") ||
    /\.(jpe?g|png|webp|gif)(\?.*)?$/i.test(url)
  ) {
    return "image";
  }

  return "file";
};

/* =========================================================
   SMALL COMPONENTS (presentation only)
========================================================= */

const WORKFLOW_STEPS = [
  { key: "review", label: "Review", statuses: ["HOD Review", "Returned to HOD", "Admin Review"] },
  { key: "verified", label: "Verified", statuses: ["Verified", "Ready for Assignment"] },
  { key: "assigned", label: "Assigned", statuses: ["Assigned", "Accepted"] },
  { key: "work", label: "In Progress", statuses: ["In Progress", "Resolution Rejected"] },
  { key: "resolution", label: "Resolution", statuses: ["Resolution Submitted"] },
  { key: "done", label: "Completed", statuses: ["Completed", "Closed"] },
];

const getStepIndex = (status) =>
  WORKFLOW_STEPS.findIndex((step) => step.statuses.includes(status));

function StatusBadge({ status }) {
  const style = getStatusStyle(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-tight ${style.bg} ${style.text} ${style.border}`}
    >
      <span className="relative flex h-1.5 w-1.5">
        <span className={`acd-ping absolute inline-flex h-full w-full rounded-full opacity-60 ${style.dot}`} />
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${style.dot}`} />
      </span>
      {status || "Unknown"}
    </span>
  );
}

function FieldLabel({ children, className = "" }) {
  return (
    <p className={`text-[10.5px] font-bold uppercase tracking-[0.08em] text-teal-700/60 ${className}`}>
      {children}
    </p>
  );
}

function InfoItem({ label, value, icon: Icon }) {
  return (
    <div className="min-w-0">
      <FieldLabel className="mb-1">{label}</FieldLabel>
      <div className="flex min-w-0 items-center gap-2">
        {Icon && <Icon size={14} className="shrink-0 text-teal-500" />}
        <div className="min-w-0 break-words text-[13px] font-semibold text-[#0f2f3a]">
          {value || "—"}
        </div>
      </div>
    </div>
  );
}

function Section({ title, icon: Icon, children, action, tone = "default", delay = 0 }) {
  const toneRing =
    tone === "danger"
      ? "ring-1 ring-red-200"
      : tone === "success"
      ? "ring-1 ring-emerald-200"
      : "";
  const iconTone =
    tone === "danger"
      ? "bg-red-100 text-red-700"
      : tone === "success"
      ? "bg-emerald-100 text-emerald-700"
      : "bg-teal-100 text-teal-700";

  return (
    <section
      className={`acd-rise overflow-hidden rounded-[22px] bg-white ${CARD_SHADOW} ${toneRing}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-center justify-between gap-3 px-4 pb-1 pt-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          {Icon && (
            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconTone}`}>
              <Icon size={15} />
            </div>
          )}
          <h2 className="truncate text-[14px] font-extrabold tracking-tight text-[#0f2f3a]">
            {title}
          </h2>
        </div>
        {action}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

function Callout({ tone = "slate", label, children, footer }) {
  const tones = {
    slate: "bg-[#eef8f7] text-slate-700 [&_.lbl]:text-teal-700/60",
    emerald: "bg-emerald-50 text-emerald-950 [&_.lbl]:text-emerald-700",
    rose: "bg-rose-50 text-rose-950 [&_.lbl]:text-rose-700",
    indigo: "bg-sky-50 text-sky-950 [&_.lbl]:text-sky-700",
    orange: "bg-orange-50 text-orange-950 [&_.lbl]:text-orange-600",
  };
  return (
    <div className={`rounded-2xl p-3.5 ${tones[tone] || tones.slate}`}>
      {label && (
        <p className="lbl mb-1 text-[10.5px] font-bold uppercase tracking-[0.08em]">{label}</p>
      )}
      <div className="whitespace-pre-wrap text-[13px] leading-relaxed">{children}</div>
      {footer}
    </div>
  );
}

function AttachmentTile({ attachment, onPreview, accent = "teal", alt = "Evidence", compact = false }) {
  const type = getAttachmentType(attachment);
  const url = getAttachmentUrl(attachment);
  const hoverRing = accent === "emerald" ? "hover:ring-emerald-400" : "hover:ring-teal-400";

  return (
    <button
      type="button"
      onClick={() => type !== "file" && onPreview(attachment)}
      className={`group relative aspect-square cursor-pointer overflow-hidden rounded-2xl bg-[#eef8f7] text-left ring-2 ring-transparent transition duration-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-teal-500 ${hoverRing}`}
    >
      {type === "image" && url ? (
        <img
          loading="lazy"
          src={url}
          alt={attachment?.originalName || alt}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : type === "video" && url ? (
        <>
          <video preload="metadata" src={url} className="h-full w-full object-cover" />
          <span className="absolute inset-0 flex items-center justify-center bg-slate-950/30">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow">
              <Video size={16} />
            </span>
          </span>
        </>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-2 text-teal-400">
          <FileText size={compact ? 22 : 26} />
          {!compact && (
            <span className="line-clamp-2 break-all text-center text-[10px] font-medium text-slate-500">
              {attachment?.originalName || "Attachment"}
            </span>
          )}
        </div>
      )}
      <div className="absolute inset-0 flex items-center justify-center bg-slate-950/25 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
        <ExternalLink size={16} />
      </div>
    </button>
  );
}

function ConfirmModal({
  open,
  title,
  description,
  confirmText,
  cancelText = "Cancel",
  loading,
  onConfirm,
  onCancel,
  children,
  danger = false,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape" && !loading) onCancel?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      className="acd-fade fixed inset-0 z-[9999] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => !loading && onCancel?.()}
    >
      <div
        className="acd-pop w-full overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:max-w-md sm:rounded-[26px]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                danger ? "bg-red-100 text-red-700" : "bg-teal-100 text-teal-700"
              }`}
            >
              {danger ? <AlertTriangle size={18} /> : <ShieldCheck size={18} />}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-[#0f2f3a]">{title}</h3>
              {description && (
                <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{description}</p>
              )}
            </div>
          </div>
          {children}
        </div>
        <div className="flex flex-col-reverse gap-2 bg-[#eef8f7] p-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="h-11 cursor-pointer rounded-2xl bg-white px-5 text-[13px] font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 text-[13px] font-bold text-white transition active:scale-[0.98] disabled:opacity-50 ${
              danger ? "bg-red-700 hover:bg-red-800" : "bg-[#0f766e] hover:bg-[#115e59]"
            }`}
          >
            {loading && <Loader2 size={14} className="animate-spin" />}
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

function WorkflowStepper({ status }) {
  const active = getStepIndex(status);
  const cancelled = status === "Cancelled";

  return (
    <ol className="acd-noscroll flex w-full items-center gap-1.5 overflow-x-auto pb-1">
      {WORKFLOW_STEPS.map((step, index) => {
        const done = !cancelled && active > index;
        const current = !cancelled && active === index;
        return (
          <li key={step.key} className="flex min-w-[78px] flex-1 flex-col gap-1.5">
            <div
              className={`h-2 rounded-full transition-colors duration-500 ${
                done
                  ? "bg-gradient-to-r from-teal-500 to-blue-600"
                  : current
                  ? "acd-shimmer bg-teal-400"
                  : "bg-teal-100"
              }`}
            />
            <span
              className={`truncate text-[10.5px] font-bold ${
                current ? "text-teal-700" : done ? "text-slate-700" : "text-slate-400"
              }`}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const textareaClass =
  "w-full resize-y rounded-2xl bg-[#eaf7f6] p-3.5 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-teal-500/40";

export default function AdminComplaintDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [ticket, setTicket] = useState(null);
  const [adminAccess, setAdminAccess] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const [toast, setToast] = useState(null);

  const [remark, setRemark] = useState("");
  const [returnReason, setReturnReason] = useState("");
  const [reopenReason, setReopenReason] = useState("");

  const [technicians, setTechnicians] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [selectedTechnician, setSelectedTechnician] = useState("");

  const [modal, setModal] = useState(null);
  const [previewAttachment, setPreviewAttachment] = useState(null);

  useEffect(() => {
    const request = new AbortController();
    api.get("/admin/my-access", { signal: request.signal })
      .then(({ data }) => setAdminAccess(data.admin))
      .catch(() => {});
    return () => request.abort();
  }, []);

  const hasPermission = (permission) =>
    adminAccess?.isInitialAdmin === true || adminAccess?.permissions?.includes(permission) === true;
  const canAssignTechnicians = hasPermission("tickets.assign") && hasPermission("technicians.view");
  const canEditTicket = hasPermission("tickets.update");

  /* UI-ONLY: light color-scheme + page font. Restored on unmount. */
  useEffect(() => {
    const root = document.documentElement;
    const prevScheme = root.style.colorScheme;
    const prevBg = root.style.backgroundColor;
    root.style.colorScheme = "light";
    root.style.backgroundColor = "#e6f7f5";

    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href =
      "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(font);

    return () => {
      root.style.colorScheme = prevScheme;
      root.style.backgroundColor = prevBg;
      font.remove();
    };
  }, []);

  /* =======================================================
     TOAST
  ======================================================= */

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  /* =======================================================
     FETCH TICKET
  ======================================================= */

  const fetchTicket = async (silent = false) => {
    if (!silent) setLoading(true);

    try {
      const response = await api.get(`/complaints/${id}`);
      setTicket(response.data || null);
      setRemark(response.data?.adminRemark || "");
    } catch (error) {
      console.error("Failed to load ticket:", error);

      if (!silent) {
        setTicket(null);
        showToast(
          error.response?.data?.message || "Unable to load ticket",
          "error"
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchTicket();
  }, [id]);

  /* =======================================================
     SOCKET LIVE UPDATE
  ======================================================= */

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleUpdate = (updatedTicket) => {
      if (
        updatedTicket &&
        String(updatedTicket._id) === String(id)
      ) {
        void fetchTicket(true);
      }
    };

    socket.on("complaintUpdated", handleUpdate);
    socket.on("ticketReopened", handleUpdate);
    socket.on("ticketReturned", handleUpdate);
    socket.on("resolutionRejected", handleUpdate);
    socket.on("resolutionSubmitted", handleUpdate);
    socket.on("resolutionVerified", handleUpdate);
    socket.on("ticketClosed", handleUpdate);
    socket.on("ticketAssigned", handleUpdate);

    return () => {
      socket.off("complaintUpdated", handleUpdate);
      socket.off("ticketReopened", handleUpdate);
      socket.off("ticketReturned", handleUpdate);
      socket.off("resolutionRejected", handleUpdate);
      socket.off("resolutionSubmitted", handleUpdate);
      socket.off("resolutionVerified", handleUpdate);
      socket.off("ticketClosed", handleUpdate);
      socket.off("ticketAssigned", handleUpdate);
    };
  }, [id]);

  /* =======================================================
     ACTION WRAPPER
  ======================================================= */

  const runAction = async (request, successMessage, feedback) => {
    setActionLoading(true);

    try {
      const response = await request();

      if (response?.data) {
        setTicket(response.data);
        setRemark(response.data.adminRemark || "");
      } else {
        await fetchTicket(true);
      }

      if (feedback) {
        showTicketFeedback(feedback, successMessage);
      } else if (successMessage) {
        showToast(successMessage);
      }

      setModal(null);

      return response;
    } catch (error) {
      console.error("Ticket action failed:", error);

      showToast(
        error.response?.data?.message || "Action could not be completed",
        "error"
      );

      throw error;
    } finally {
      setActionLoading(false);
    }
  };

  /* =======================================================
     ACTIONS
  ======================================================= */

  const handleVerify = async () => {
    await runAction(
      () =>
        api.patch(`/complaints/${id}/verify`, {
          remark: remark.trim(),
        }),
      undefined,
      "verified"
    );
  };

  const handleReturnToHOD = async () => {
    if (returnReason.trim().length < 5) {
      showToast(
        "Please provide a clear reason for returning the ticket.",
        "error"
      );
      return;
    }

    await runAction(
      () =>
        api.patch(`/complaints/${id}/return-to-hod`, {
          reason: returnReason.trim(),
        }),
      "Sent back to the HOD for clarification.",
      "returned"
    );

    setReturnReason("");
  };

  const handleSaveRemark = async () => {
    if (!remark.trim()) {
      showToast("Please enter a remark.", "error");
      return;
    }

    await runAction(
      () =>
        api.patch(`/complaints/${id}/admin-remark`, {
          remark: remark.trim(),
        }),
      "Administrative remark saved."
    );
  };

  const loadTechnicianSuggestions = async () => {
    setSuggestionsLoading(true);

    try {
      const response = await api.get(
        `/complaints/${id}/technician-suggestions`
      );

      const data = Array.isArray(response.data) ? response.data : [];
      setTechnicians(data);

      if (data.length > 0) {
        const currentlyAssignedId =
          ticket?.assignedTechnician?._id ||
          ticket?.assignedTechnician ||
          "";

        const assignedStillAvailable = data.find(
          (item) =>
            String(item?.technician?._id) === String(currentlyAssignedId)
        );

        setSelectedTechnician(
          assignedStillAvailable?.technician?._id ||
            data[0]?.technician?._id ||
            ""
        );
      } else {
        setSelectedTechnician("");
      }
    } catch (error) {
      console.error("Unable to load technician suggestions:", error);
      showToast(
        error.response?.data?.message ||
          "Unable to load technician suggestions",
        "error"
      );
    } finally {
      setSuggestionsLoading(false);
    }
  };

  useEffect(() => {
    const assignmentStatuses = [
      "Ready for Assignment",
      "Assigned",
      "Accepted",
      "In Progress",
    ];

    if (canAssignTechnicians && assignmentStatuses.includes(ticket?.status)) {
      loadTechnicianSuggestions();
      return;
    }

    setTechnicians([]);
    setSelectedTechnician("");
  }, [canAssignTechnicians, ticket?._id, ticket?.status]);

  const handleAssignTechnician = async () => {
    if (!selectedTechnician) {
      showToast("Select a technician first.", "error");
      return;
    }

    const selected = technicians.find(
      (item) => String(item.technician?._id) === String(selectedTechnician)
    );

    const isRecommended =
      selected &&
      technicians[0] &&
      String(selected.technician?._id) ===
        String(technicians[0].technician?._id);

    await runAction(
      () =>
        api.patch(`/complaints/${id}/assign-technician`, {
          technicianId: selectedTechnician,
          assignmentMethod: isRecommended ? "Recommended" : "Manual",
          reason: isRecommended
            ? "Assigned using system recommendation"
            : "Manually selected by administration",
        }),
      undefined,
      "assigned"
    );

    await loadTechnicianSuggestions();
  };

  const handleClose = async () => {
    await runAction(
      () => api.patch(`/complaints/${id}/close`),
      undefined,
      "closed"
    );
  };

  const handleReopen = async () => {
    if (reopenReason.trim().length < 5) {
      showToast("Please provide a reason for reopening.", "error");
      return;
    }

    await runAction(
      () =>
        api.patch(`/complaints/${id}/reopen`, {
          reason: reopenReason.trim(),
        }),
      undefined,
      "reopened"
    );

    setReopenReason("");
  };

  /* =======================================================
     DERIVED DATA
  ======================================================= */

  const currentStatus = ticket?.status || "";
  const statusStyle = getStatusStyle(currentStatus);

  const isTerminalStatus = ["Completed", "Closed", "Cancelled"].includes(
    currentStatus
  );


const eta = ticket?.technicianExpectedResolutionAt;
const etaTime = eta ? new Date(eta).getTime() : NaN;

const isOverdue =
  !isTerminalStatus &&
  Number.isFinite(etaTime) &&
  etaTime < Date.now();


  const canVerify = hasPermission("approvals.approve") && currentStatus === "Admin Review";
  const canReturn = hasPermission("approvals.reject") &&
    (currentStatus === "Admin Review" || currentStatus === "Verified");
  const canAssign = canAssignTechnicians && [
    "Ready for Assignment",
    "Assigned",
    "Accepted",
    "In Progress",
  ].includes(currentStatus);
  const canClose = hasPermission("tickets.close") && currentStatus === "Completed";
  const canReopen = canEditTicket && [
    "Completed",
    "Closed",
    "Resolution Rejected",
  ].includes(currentStatus);

  const locationText = useMemo(() => {
    if (!ticket) return "—";
    const values = [
      ticket.location?.floor || ticket.floor,
      ticket.location?.area || ticket.area,
      ticket.location?.roomName || ticket.roomName,
      ticket.location?.roomNumber || ticket.roomNumber,
    ].filter(Boolean);
    return values.length ? values.join(" · ") : "—";
  }, [ticket]);

  const attachments = Array.isArray(ticket?.attachments)
    ? ticket.attachments
    : [];
  const resolutionAttachments = Array.isArray(ticket?.resolutionAttachments)
    ? ticket.resolutionAttachments
    : [];

  /* =======================================================
     UI-ONLY: close media preview with Escape key
  ======================================================= */

  useEffect(() => {
    if (!previewAttachment) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setPreviewAttachment(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewAttachment]);

  /* =======================================================
     LOADING & NOT FOUND STATES
  ======================================================= */

  if (loading) {
    return (
      <div
        className="acd-root min-h-dvh bg-[#e6f7f5]"
        style={{ fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif" }}
      >
        <div className="bg-gradient-to-br from-[#0ea5a4] via-[#0d9488] to-[#2563eb] pb-16 pt-[calc(1rem+env(safe-area-inset-top))]">
          <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <div className="h-10 w-10 animate-pulse rounded-full bg-white/25" />
            <div className="space-y-2">
              <div className="h-3 w-28 animate-pulse rounded bg-white/25" />
              <div className="h-6 w-56 animate-pulse rounded bg-white/25" />
            </div>
          </div>
        </div>
        <div className="mx-auto -mt-10 max-w-[1400px] space-y-4 px-4 pb-20 sm:px-6 lg:px-8">
          <div className="acd-skeleton h-24 rounded-[22px]" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <div className="acd-skeleton h-64 rounded-[22px]" />
              <div className="acd-skeleton h-40 rounded-[22px]" />
            </div>
            <div className="space-y-4">
              <div className="acd-skeleton h-32 rounded-[22px]" />
              <div className="acd-skeleton h-56 rounded-[22px]" />
            </div>
          </div>
          <p className="flex items-center justify-center gap-2 pt-2 text-xs font-semibold text-teal-700/70">
            <Loader2 size={14} className="animate-spin text-teal-600" />
            Loading ticket details...
          </p>
        </div>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center bg-[#e6f7f5] p-6"
        style={{ fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif" }}
      >
        <div className={`acd-rise w-full max-w-sm rounded-[26px] bg-white p-7 text-center ${CARD_SHADOW}`}>
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
            <XCircle size={26} />
          </div>
          <h2 className="text-lg font-extrabold text-[#0f2f3a]">Ticket not found</h2>
          <p className="mt-1.5 text-[13px] text-slate-500">
            The requested ticket may have been removed or archived.
          </p>
          <button
            type="button"
            onClick={() => navigate("/admin/complaints")}
            className="mt-5 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#0f766e] px-5 text-[13px] font-bold text-white transition hover:bg-[#115e59] active:scale-[0.98]"
          >
            <ArrowLeft size={15} />
            Back to Ticket Registry
          </button>
        </div>
      </div>
    );
  }

  /* =======================================================
     RENDER MAIN DETAIL
  ======================================================= */

  const ticketLabel =
    ticket.ticketNumber || `#${String(ticket._id).slice(-8).toUpperCase()}`;
  const hasTopActions = canVerify || canReturn || canClose || canReopen;
  const creatorName = ticket.createdByName || ticket.createdBy?.name;

  const btnBase =
    "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 text-[13px] font-bold transition duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:opacity-50";

  const renderActionButtons = (fullWidth = false) => (
    <>
      {canVerify && (
        <button
          type="button"
          onClick={() => setModal("verify")}
          className={`${btnBase} ${fullWidth ? "flex-1" : ""} bg-[#0f766e] text-white shadow-md shadow-teal-700/25 hover:bg-[#115e59]`}
        >
          <ShieldCheck size={15} />
          Verify Ticket
        </button>
      )}
      {canReturn && (
        <button
          type="button"
          onClick={() => setModal("return")}
          className={`${btnBase} ${fullWidth ? "flex-1" : ""} bg-orange-50 text-orange-700 ring-1 ring-orange-200 hover:bg-orange-100`}
        >
          <RotateCcw size={15} />
          Return to HOD
        </button>
      )}
      {canClose && (
        <button
          type="button"
          onClick={() => setModal("close")}
          className={`${btnBase} ${fullWidth ? "flex-1" : ""} bg-[#0f2f3a] text-white hover:bg-[#16414f]`}
        >
          <CheckCircle2 size={15} />
          Close Ticket
        </button>
      )}
      {canReopen && (
        <button
          type="button"
          onClick={() => setModal("reopen")}
          className={`${btnBase} ${fullWidth ? "flex-1" : ""} bg-amber-50 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100`}
        >
          <RotateCcw size={15} />
          Reopen
        </button>
      )}
    </>
  );

  return (
    <div
      className={`acd-root relative min-h-dvh overflow-x-hidden bg-[#e6f7f5] text-[#0f2f3a] antialiased selection:bg-teal-500 selection:text-white ${
        hasTopActions ? "pb-32 md:pb-16" : "pb-16"
      }`}
      style={{
        colorScheme: "light",
        fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
      }}
    >
      {/* TOAST NOTIFICATION */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`acd-toast fixed left-1/2 top-4 z-[10000] flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-start gap-2.5 rounded-2xl bg-white px-4 py-3 text-[13px] font-semibold shadow-xl ring-1 ${
            toast.type === "error"
              ? "text-red-800 ring-red-200"
              : "text-emerald-800 ring-emerald-200"
          }`}
        >
          <span
            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
              toast.type === "error" ? "bg-red-100 text-red-600" : "bg-emerald-100 text-emerald-600"
            }`}
          >
            {toast.type === "error" ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
          </span>
          <span className="min-w-0 flex-1">{toast.message}</span>
        </div>
      )}

      {/* CONFIRM MODALS */}
      <ConfirmModal
        open={modal === "verify"}
        title="Verify Ticket"
        description="Verify the ticket details and move it to the technician assignment queue."
        confirmText="Verify Ticket"
        loading={actionLoading}
        onConfirm={handleVerify}
        onCancel={() => setModal(null)}
      />

      <ConfirmModal
        open={modal === "return"}
        title="Return to HOD"
        description="The HOD will need to clarify or correct the ticket before administration can continue."
        confirmText="Return Ticket"
        loading={actionLoading}
        onConfirm={handleReturnToHOD}
        onCancel={() => setModal(null)}
        danger
      >
        <textarea
          value={returnReason}
          onChange={(event) => setReturnReason(event.target.value)}
          rows={4}
          placeholder="Explain what clarification or correction is required..."
          className={`mt-4 ${textareaClass}`}
        />
        <p className={`mt-1.5 text-[11px] font-medium ${returnReason.trim().length >= 5 ? "text-emerald-600" : "text-slate-400"}`}>
          Minimum 5 characters
        </p>
      </ConfirmModal>

      <ConfirmModal
        open={modal === "close"}
        title="Close Ticket"
        description="The HOD has confirmed the resolution. Administration can now formally close this completed ticket."
        confirmText="Close Ticket"
        loading={actionLoading}
        onConfirm={handleClose}
        onCancel={() => setModal(null)}
      />

      <ConfirmModal
        open={modal === "reopen"}
        title="Reopen Ticket"
        description="Reopening will return the ticket to active work."
        confirmText="Reopen Ticket"
        loading={actionLoading}
        onConfirm={handleReopen}
        onCancel={() => setModal(null)}
        danger
      >
        <textarea
          value={reopenReason}
          onChange={(event) => setReopenReason(event.target.value)}
          rows={4}
          placeholder="Why does this ticket need to be reopened?"
          className={`mt-4 ${textareaClass}`}
        />
        <p className={`mt-1.5 text-[11px] font-medium ${reopenReason.trim().length >= 5 ? "text-emerald-600" : "text-slate-400"}`}>
          Minimum 5 characters
        </p>
      </ConfirmModal>

      {/* MEDIA PREVIEW */}
      {previewAttachment && (
        <div
          className="acd-fade fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm sm:p-6"
          onClick={() => setPreviewAttachment(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Evidence preview"
        >
          <button
            type="button"
            onClick={() => setPreviewAttachment(null)}
            className="absolute right-3 top-3 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            aria-label="Close preview"
          >
            <XCircle size={20} />
          </button>
          <div
            className="acd-pop max-h-[90vh] max-w-5xl overflow-hidden rounded-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            {getAttachmentType(previewAttachment) === "video" ? (
              <video
                src={getAttachmentUrl(previewAttachment)}
                controls
                className="max-h-[85vh] max-w-full rounded-2xl shadow-2xl"
              />
            ) : (
              <img
                src={getAttachmentUrl(previewAttachment)}
                alt="Ticket evidence preview"
                className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl"
              />
            )}
          </div>
        </div>
      )}

      {/* HERO HEADER */}
      <header className="relative overflow-hidden bg-gradient-to-br from-[#0ea5a4] via-[#0d9488] to-[#2563eb] pb-16 pt-[calc(0.75rem+env(safe-area-inset-top))] text-white sm:pb-[4.5rem]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="acd-float absolute -right-10 top-2 h-44 w-44 rounded-full bg-teal-300/30" />
          <div className="absolute right-16 top-16 h-28 w-12 rotate-[20deg] rounded-full bg-sky-300/60" />
          <div className="acd-float absolute right-1/3 top-8 h-8 w-8 rounded-full bg-amber-200/90" />
          <div className="absolute -left-12 bottom-0 h-36 w-36 rounded-full bg-emerald-200/20" />
          <div className="absolute left-1/3 -top-10 h-28 w-28 rounded-full bg-cyan-200/20" />
        </div>

        <div className="relative mx-auto w-full max-w-[1400px] px-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate("/admin/complaints")}
              aria-label="Back to Ticket Registry"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/20 ring-1 ring-white/30 backdrop-blur transition hover:bg-white/30 active:scale-95"
            >
              <ArrowLeft size={18} />
            </button>

            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[11px] font-medium text-white/75">
                IIET Ticket · Created {formatDate(ticket.createdAt)}
              </p>
              <h1 className="mt-0.5 truncate text-lg font-extrabold tracking-tight sm:text-2xl">
                {ticketLabel}
              </h1>
            </div>

            <button
              type="button"
              onClick={() => fetchTicket()}
              disabled={loading}
              title="Refresh"
              aria-label="Refresh ticket"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/20 ring-1 ring-white/30 backdrop-blur transition hover:bg-white/30 active:scale-95 disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-white p-[2px] shadow-sm">
              <StatusBadge status={ticket.status} />
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide ${
                PRIORITY_STYLE[ticket.priority] || PRIORITY_STYLE.Medium
              }`}
            >
              {ticket.priority || "Medium"}
            </span>
            {isOverdue && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-700 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide text-white shadow-sm shadow-red-900/30">
                <AlertTriangle size={11} /> SLA overdue
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto -mt-9 max-w-[1400px] space-y-4 px-3 sm:-mt-10 sm:space-y-5 sm:px-6 lg:px-8">
        {/* OVERDUE ALERT */}
        {isOverdue && (
          <div className="acd-rise flex items-start gap-3 rounded-[22px] bg-red-700 px-4 py-3.5 text-white shadow-lg shadow-red-900/20">
            <span className="acd-ping-solid mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-red-700">
              <AlertTriangle size={16} />
            </span>
            <div className="min-w-0 text-[13px]">
              <p className="font-extrabold">SLA overdue</p>
              <p className="text-white/85">
                Deadline was {ticket.slaDueAt ? formatDate(ticket.slaDueAt) : "not configured"}. This ticket needs urgent attention.
              </p>
            </div>
          </div>
        )}

        {/* WORKFLOW STATE */}
        <div
          className={`acd-rise rounded-[22px] bg-white p-4 sm:p-5 ${CARD_SHADOW}`}
          style={{ animationDelay: "40ms" }}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${statusStyle.dot}`} />
              <div className="min-w-0">
                <FieldLabel>Current Workflow State</FieldLabel>
                <p className="mt-0.5 truncate text-sm font-extrabold text-[#0f2f3a]">
                  {currentStatus || "Unknown"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              {ticket.assignedTechnician || ticket.technicianNameSnapshot ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-teal-700">
                  <UserCog size={12} /> Technician assigned
                </span>
              ) : null}
              {ticket.adminVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                  <CheckCircle2 size={12} /> Admin verified
                </span>
              ) : null}
              {isOverdue ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-red-700">
                  <AlertTriangle size={12} /> SLA overdue
                </span>
              ) : null}
            </div>
          </div>

          <div className="mt-4 pt-1">
            <WorkflowStepper status={currentStatus} />
            {currentStatus === "Cancelled" && (
              <p className="mt-2 text-[11.5px] font-medium text-slate-500">This ticket has been cancelled.</p>
            )}
          </div>
        </div>

        {/* TOP ACTION BAR (tablet & desktop) */}
        {hasTopActions && (
          <div
            className={`acd-rise hidden rounded-[22px] bg-white p-3 md:block ${CARD_SHADOW}`}
            style={{ animationDelay: "80ms" }}
          >
            {currentStatus === "Resolution Submitted" && (
              <div className="mb-2.5 rounded-2xl bg-violet-50 px-3.5 py-2.5 text-[12.5px] font-semibold text-violet-800">
                Resolution submitted by technician — awaiting HOD confirmation.
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 flex items-center gap-1.5 text-[11.5px] font-bold text-teal-700/70">
                <Sparkles size={13} className="text-teal-500" /> Available actions
              </span>
              {renderActionButtons()}
            </div>
          </div>
        )}

        {/* TWO COLUMN GRID */}
        <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
          {/* LEFT / MAIN COLUMN */}
          <div className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-2">
            <Section title="Ticket Information" icon={FileText} delay={100}>
              <div className="space-y-5">
                <div>
                  <FieldLabel className="mb-1">Title</FieldLabel>
                  <h2 className="text-base font-extrabold leading-snug text-[#0f2f3a] sm:text-lg">
                    {ticket.title || "Untitled ticket"}
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
                  <InfoItem label="Category" value={titleCase(ticket.category)} icon={Tag} />
                  <InfoItem label="Sub Category" value={titleCase(ticket.subCategory)} />
                  <InfoItem label="Issue Type" value={ticket.issueType} icon={Wrench} />
                  <InfoItem
                    label="Department"
                    value={ticket.department?.toUpperCase()}
                    icon={Building2}
                  />
                  <InfoItem
                    label="Priority"
                    value={
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide ${
                          PRIORITY_STYLE[ticket.priority] || PRIORITY_STYLE.Medium
                        }`}
                      >
                        {ticket.priority || "Medium"}
                      </span>
                    }
                  />
                  <InfoItem label="Location" value={locationText} icon={MapPin} />
                </div>

                <div className="pt-1">
                  <FieldLabel className="mb-2">Complaint Description</FieldLabel>
                  <Callout>{ticket.complaintText || "No description provided."}</Callout>
                </div>

                {ticket.locationRemarks && (
                  <div>
                    <FieldLabel className="mb-1">Location Remarks</FieldLabel>
                    <p className="text-[13px] text-slate-600">{ticket.locationRemarks}</p>
                  </div>
                )}
              </div>
            </Section>

            {/* REPORT SOURCE */}
            <Section title="Report Source" icon={User} delay={140}>
              <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                <InfoItem label="Reported By" value={titleCase(ticket.reportSource)} />
                <InfoItem label="Source Name" value={ticket.reportSourceName} />
                <InfoItem label="Created By" value={ticket.createdByName || ticket.createdBy?.name} />
                <InfoItem label="Creator Role" value={ticket.createdByRole} />
              </div>

              {ticket.reportSourceRemarks && (
                <div className="mt-5 pt-1">
                  <FieldLabel className="mb-2">Source Remarks</FieldLabel>
                  <Callout>{ticket.reportSourceRemarks}</Callout>
                </div>
              )}

              {ticket.reportSource?.toLowerCase() !== "student" &&
                ticket.reportSourceRemarks === undefined &&
                ticket.reportSource?.length > 0 &&
                ticket.reportSource?.remarks && (
                  <p className="mt-3 text-[13px] text-slate-600">{ticket.reportSource.remarks}</p>
                )}
            </Section>

            {/* STUDENT DETAILS */}
            {ticket.studentDetails?.provided && (
              <Section title="Student Details" icon={User} delay={160}>
                <div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
                  <InfoItem label="Name" value={ticket.studentDetails.name} />
                  <InfoItem label="Register Number" value={ticket.studentDetails.registerNumber} />
                  <InfoItem label="Class" value={ticket.studentDetails.className} />
                </div>

                {ticket.studentDetails.remarks && (
                  <div className="mt-5 pt-1">
                    <FieldLabel className="mb-2">Remarks</FieldLabel>
                    <Callout>{ticket.studentDetails.remarks}</Callout>
                  </div>
                )}
              </Section>
            )}

            {/* EVIDENCE ATTACHMENTS */}
            {attachments.length > 0 && (
              <Section
                title={`Evidence Attachments (${attachments.length})`}
                icon={ImageIcon}
                delay={180}
              >
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {attachments.map((attachment, index) => (
                    <AttachmentTile
                      key={`${getAttachmentUrl(attachment)}-${index}`}
                      attachment={attachment}
                      onPreview={setPreviewAttachment}
                    />
                  ))}
                </div>
              </Section>
            )}

            {/* BEFORE / AFTER EVIDENCE */}
            {(attachments.length > 0 || resolutionAttachments.length > 0) && (
              <Section title="Before & After Evidence" icon={Layers} delay={200}>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-2xl bg-[#eef8f7] p-3.5">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-extrabold text-[#0f2f3a]">Before</p>
                        <p className="text-[11px] text-slate-500">Original complaint evidence</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold text-teal-700">
                        {attachments.length} file{attachments.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    {attachments.length ? (
                      <div className="grid grid-cols-3 gap-2 md:grid-cols-2">
                        {attachments.map((attachment, index) => (
                          <AttachmentTile
                            key={`before-${getAttachmentUrl(attachment)}-${index}`}
                            attachment={attachment}
                            onPreview={setPreviewAttachment}
                            alt="Original evidence"
                            compact
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="py-8 text-center text-[12px] text-slate-400">No original evidence.</p>
                    )}
                  </div>

                  <div className="rounded-2xl bg-emerald-50 p-3.5">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-extrabold text-[#0f2f3a]">After</p>
                        <p className="text-[11px] text-slate-500">Technician resolution evidence</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">
                        {resolutionAttachments.length} file{resolutionAttachments.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    {resolutionAttachments.length ? (
                      <div className="grid grid-cols-3 gap-2 md:grid-cols-2">
                        {resolutionAttachments.map((attachment, index) => (
                          <AttachmentTile
                            key={`after-${getAttachmentUrl(attachment)}-${index}`}
                            attachment={attachment}
                            onPreview={setPreviewAttachment}
                            accent="emerald"
                            alt="Resolution evidence"
                            compact
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="py-8 text-center text-[12px] text-slate-400">No resolution evidence yet.</p>
                    )}
                  </div>
                </div>
              </Section>
            )}

            {/* TECHNICIAN RESOLUTION */}
            {(ticket.resolutionSummary ||
              ticket.technicianRemark ||
              resolutionAttachments.length > 0) && (
              <Section title="Technician Resolution" icon={CheckCircle2} tone="success" delay={220}>
                <div className="space-y-4">
                  {ticket.resolutionSummary && (
                    <div>
                      <FieldLabel className="mb-2">Resolution Summary</FieldLabel>
                      <Callout tone="emerald">{ticket.resolutionSummary}</Callout>
                    </div>
                  )}

                  {ticket.technicianRemark && (
                    <div>
                      <FieldLabel className="mb-1.5">Technician Remark</FieldLabel>
                      <p className="whitespace-pre-wrap text-[13px] text-slate-600">
                        {ticket.technicianRemark}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <InfoItem label="Submitted At" value={formatDate(ticket.resolutionSubmittedAt)} icon={Clock} />
                    <InfoItem label="Verified At" value={formatDate(ticket.resolutionVerifiedAt)} icon={ShieldCheck} />
                  </div>

                  {ticket.resolutionVerificationRemark && (
                    <Callout tone="indigo" label="Verification Remark">
                      {ticket.resolutionVerificationRemark}
                    </Callout>
                  )}

                  {ticket.resolutionRejectionReason && (
                    <Callout tone="rose" label="Rejection Reason">
                      {ticket.resolutionRejectionReason}
                    </Callout>
                  )}

                  {resolutionAttachments.length > 0 && (
                    <div>
                      <FieldLabel className="mb-2">Resolution Evidence</FieldLabel>
                      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                        {resolutionAttachments.map((attachment, index) => (
                          <AttachmentTile
                            key={`${getAttachmentUrl(attachment)}-${index}`}
                            attachment={attachment}
                            onPreview={setPreviewAttachment}
                            accent="emerald"
                            alt="Resolution evidence"
                            compact
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </Section>
            )}

            {/* AUDIT TIMELINE */}
            <Section title="Complete Ticket Timeline" icon={History} delay={240}>
              {Array.isArray(ticket.timeline) && ticket.timeline.length > 0 ? (
                <ol className="relative space-y-3 pl-6 before:absolute before:bottom-2 before:left-[8px] before:top-2 before:w-0.5 before:rounded-full before:bg-teal-100">
                  {[...ticket.timeline]
                    .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
                    .map((event, index, list) => {
                      const latest = index === list.length - 1;
                      return (
                        <li
                          key={`${event.createdAt}-${index}`}
                          className="acd-rise relative"
                          style={{ animationDelay: `${Math.min(index * 35, 400)}ms` }}
                        >
                          <span
                            className={`absolute -left-6 top-4 h-4 w-4 rounded-full border-[3px] border-white ${
                              latest ? "bg-teal-600 ring-4 ring-teal-100" : "bg-teal-200 ring-2 ring-teal-50"
                            }`}
                          />
                          <div
                            className={`rounded-2xl p-3 transition-colors ${
                              latest ? "bg-teal-50 ring-1 ring-teal-200" : "bg-[#f4fbfa] hover:bg-[#eaf7f6]"
                            }`}
                          >
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                              <p className="text-[13px] font-extrabold text-[#0f2f3a]">
                                {titleCase(event.action)}
                              </p>
                              <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-slate-400">
                                {formatDate(event.createdAt)}
                              </span>
                            </div>
                            <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">
                              {event.description || "No description"}
                            </p>
                            <p className="mt-1.5 text-[11px] font-medium text-teal-700/60">
                              {event.performedByName || "System"} · {event.performedByRole || "System"}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                </ol>
              ) : (
                <div className="py-10 text-center">
                  <History size={24} className="mx-auto mb-2 text-teal-200" />
                  <p className="text-[12.5px] text-slate-400">No timeline events available.</p>
                </div>
              )}
            </Section>
          </div>

          {/* RIGHT SIDEBAR */}
          <aside className="min-w-0 space-y-4 sm:space-y-5 lg:sticky lg:top-4 lg:self-start">

{/* PRIORITY & SLA */}
<Section title="Priority & Deadline" icon={AlertTriangle} tone={isOverdue ? "danger" : "default"} delay={120}>
  <div className="space-y-3">
    <div className="flex items-center justify-between gap-3">
      <span
        className={`rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${
          PRIORITY_STYLE[ticket.priority] || "border-slate-200 bg-slate-50 text-slate-600"
        }`}
      >
        {ticket.priority || "Not set"}
      </span>

      <span
        className={`text-[11px] font-bold ${
          isTerminalStatus
            ? "text-slate-500"
            : isOverdue
              ? "text-red-700"
              : ticket.technicianExpectedResolutionAt
                ? "text-emerald-600"
                : "text-slate-500"
        }`}
      >
        {isTerminalStatus
          ? "Ticket finished"
          : isOverdue
            ? "ETA passed"
            : ticket.technicianExpectedResolutionAt
              ? "On track"
              : "ETA not set"}
      </span>
    </div>

    <div
      className={`rounded-2xl px-3.5 py-3 ${
        isOverdue
          ? "bg-red-50 ring-1 ring-red-200"
          : "bg-[#eef8f7]"
      }`}
    >
      <p
        className={`text-[10.5px] font-bold uppercase tracking-[0.08em] ${
          isOverdue ? "text-red-700" : "text-teal-700/70"
        }`}
      >
        Technician's Expected Completion
      </p>

      <p className={`mt-1 text-[13px] font-extrabold ${
        isOverdue ? "text-red-900" : "text-[#0f2f3a]"
      }`}>
        {ticket.technicianExpectedResolutionAt
          ? formatDate(ticket.technicianExpectedResolutionAt)
          : "Technician has not set an ETA yet"}
      </p>

      {isOverdue && (
        <p className="mt-2 text-xs font-semibold text-red-700">
          The expected completion time has passed.
        </p>
      )}
    </div>
  </div>
</Section>


            {/* TECHNICIAN ASSIGNMENT */}
            {canAssign && (
              <Section
                title="Technician Assignment"
                icon={UserCog}
                delay={140}
                action={
                  <button
                    type="button"
                    onClick={loadTechnicianSuggestions}
                    disabled={suggestionsLoading}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-400 transition hover:bg-teal-50 hover:text-teal-700"
                    title="Refresh recommendations"
                    aria-label="Refresh recommendations"
                  >
                    <RefreshCw size={14} className={suggestionsLoading ? "animate-spin" : ""} />
                  </button>
                }
              >
                {ticket.technicianNameSnapshot && (
                  <div className="mb-3 flex items-center gap-2.5 rounded-2xl bg-teal-50 p-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-blue-600 text-xs font-bold text-white">
                      {ticket.technicianNameSnapshot.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-teal-700/70">
                        Currently Assigned
                      </p>
                      <p className="truncate text-[13px] font-extrabold text-[#0f2f3a]">
                        {ticket.technicianNameSnapshot}
                      </p>
                    </div>
                  </div>
                )}

                {suggestionsLoading ? (
                  <div className="space-y-2">
                    {[0, 1, 2].map((key) => (
                      <div key={key} className="acd-skeleton h-16 rounded-2xl" />
                    ))}
                  </div>
                ) : technicians.length === 0 ? (
                  <div className="py-6 text-center">
                    <UserCog size={26} className="mx-auto mb-2 text-teal-200" />
                    <p className="text-[13px] font-extrabold text-slate-700">No active technicians found</p>
                    <p className="mt-1 text-[11.5px] text-slate-400">
                      Add or activate technicians in the workforce section.
                    </p>
                  </div>
                ) : (
                  <div>
                    <div className="acd-noscroll max-h-[300px] space-y-2 overflow-y-auto pr-0.5" role="radiogroup" aria-label="Technicians">
                      {technicians.map((item, techIndex) => {
                        const tech = item.technician;
                        if (!tech) return null;

                        const selected = String(selectedTechnician) === String(tech._id);

                        return (
                          <button
                            type="button"
                            key={tech._id}
                            role="radio"
                            aria-checked={selected}
                            onClick={() => setSelectedTechnician(tech._id)}
                            className={`w-full cursor-pointer rounded-2xl p-3 text-left transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                              selected
                                ? "bg-teal-50 ring-2 ring-teal-500"
                                : "bg-[#f4fbfa] ring-1 ring-teal-100 hover:bg-teal-50"
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white transition-colors ${
                                  selected ? "bg-gradient-to-br from-teal-500 to-blue-600" : "bg-[#0f2f3a]"
                                }`}
                              >
                                {tech.name?.charAt(0)?.toUpperCase() || "T"}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="flex min-w-0 items-center gap-1.5 truncate text-[13px] font-extrabold text-[#0f2f3a]">
                                    <span className="truncate">{tech.name}</span>
                                    {techIndex === 0 && (
                                      <span className="shrink-0 rounded-full bg-emerald-100 px-1.5 py-px text-[9.5px] font-bold uppercase tracking-wide text-emerald-700">
                                        Top
                                      </span>
                                    )}
                                  </p>
                                  <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-teal-700">
                                    {item.score}
                                  </span>
                                </div>
                                <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                  {tech.techId || "No ID"} · {titleCase(tech.department)}
                                </p>
                                {(item.reasons || []).length > 0 && (
                                  <div className="mt-2 flex flex-wrap gap-1">
                                    {(item.reasons || []).map((reason, reasonIndex) => (
                                      <span
                                        key={reasonIndex}
                                        className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500"
                                      >
                                        {reason}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={handleAssignTechnician}
                      disabled={!selectedTechnician || actionLoading}
                      className={`${btnBase} mt-3 w-full bg-[#0f766e] text-white shadow-md shadow-teal-700/25 hover:bg-[#115e59]`}
                    >
                      {actionLoading ? <Loader2 size={15} className="animate-spin" /> : <UserCog size={15} />}
                      {ticket.assignedTechnician ? "Reassign Technician" : "Assign Technician"}
                    </button>
                  </div>
                )}
              </Section>
            )}

            {/* ASSIGNED TECHNICIAN READONLY */}
            {!canAssign && ticket.technicianNameSnapshot && (
              <Section title="Assigned Technician" icon={UserCog} delay={140}>
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-blue-600 text-sm font-bold text-white">
                    {ticket.technicianNameSnapshot.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold text-[#0f2f3a]">
                      {ticket.technicianNameSnapshot}
                    </p>
                    <p className="text-[11px] text-slate-500">Technician</p>
                  </div>
                </div>
              </Section>
            )}

            {/* HOD / TICKET CREATOR */}
            <Section title="HOD / Ticket Creator" icon={User} delay={160}>
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0f2f3a] text-sm font-bold text-white">
                    {(creatorName || "H").charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold text-[#0f2f3a]">
                      {creatorName || "Unknown"}
                    </p>
                    <p className="text-[11px] text-slate-500">{ticket.createdByRole || "HOD"}</p>
                  </div>
                </div>

                <InfoItem
                  label="Department"
                  value={(ticket.department || ticket.createdBy?.department || "").toUpperCase()}
                  icon={Building2}
                />

                {ticket.hodVerifiedAt && (
                  <InfoItem label="HOD Verified" value={formatDate(ticket.hodVerifiedAt)} icon={ShieldCheck} />
                )}

                {ticket.hodRemark && (
                  <div className="pt-1">
                    <FieldLabel className="mb-1">HOD Remark</FieldLabel>
                    <Callout>{ticket.hodRemark}</Callout>
                  </div>
                )}
              </div>
            </Section>

            {/* ASSIGNMENT HISTORY */}
            {Array.isArray(ticket.technicianHistory) && ticket.technicianHistory.length > 0 && (
              <Section title="Assignment History" icon={History} delay={180}>
                <div className="space-y-2">
                  {ticket.technicianHistory.map((entry, index) => (
                    <div
                      key={`${entry.assignedAt}-${index}`}
                      className="rounded-2xl bg-[#f4fbfa] p-3 ring-1 ring-teal-100"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-extrabold text-[#0f2f3a]">
                            {entry.technicianName || "Technician"}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {entry.assignmentMethod || "Manual"}
                          </p>
                        </div>
                        <span className="shrink-0 text-[10.5px] font-medium text-slate-400">
                          {formatShortDate(entry.assignedAt)}
                        </span>
                      </div>
                      {entry.reason && (
                        <p className="mt-1.5 text-[12px] text-slate-600">{entry.reason}</p>
                      )}
                      {entry.unassignedAt && (
                        <p className="mt-1.5 text-[11px] font-semibold text-orange-600">
                          Unassigned {formatDate(entry.unassignedAt)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* HOD RESOLUTION CONFIRMATION */}
            {(ticket.resolutionSubmittedAt ||
              ticket.resolutionVerified ||
              ticket.hodResolutionDecision ||
              currentStatus === "Resolution Submitted") && (
              <Section title="HOD Resolution Confirmation" icon={ShieldCheck} delay={200}>
                <div className="space-y-4">
                  <div
                    className={`rounded-2xl p-3.5 ${
                      ticket.resolutionVerified
                        ? "bg-emerald-50"
                        : currentStatus === "Resolution Submitted"
                        ? "bg-violet-50"
                        : "bg-[#eef8f7]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          ticket.resolutionVerified
                            ? "bg-emerald-100 text-emerald-700"
                            : currentStatus === "Resolution Submitted"
                            ? "bg-violet-100 text-violet-700"
                            : "bg-white text-teal-600"
                        }`}
                      >
                        {ticket.resolutionVerified ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-extrabold text-[#0f2f3a]">
                          {ticket.resolutionVerified
                            ? "HOD confirmed the resolution"
                            : currentStatus === "Resolution Submitted"
                            ? "Awaiting HOD confirmation"
                            : ticket.hodResolutionDecision === "Rejected"
                            ? "HOD rejected the resolution"
                            : "HOD resolution status pending"}
                        </p>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
                          {ticket.resolutionVerified
                            ? "The technician's resolution has been accepted by the responsible HOD. Administration may now complete the final closure process."
                            : currentStatus === "Resolution Submitted"
                            ? "The technician has submitted the repair details and evidence. The HOD must review and confirm the resolution before the ticket can be completed."
                            : ticket.hodResolutionDecision === "Rejected"
                            ? "The HOD did not accept the submitted resolution. The technician must continue or resubmit the work."
                            : "No final HOD confirmation has been recorded yet."}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <InfoItem
                      label="HOD Decision"
                      value={ticket.hodResolutionDecision || (ticket.resolutionVerified ? "Accepted" : "Pending")}
                    />
                    <InfoItem
                      label="Confirmed At"
                      value={formatDate(ticket.resolutionVerifiedAt || ticket.hodResolutionDecidedAt)}
                      icon={Clock}
                    />
                  </div>

                  {ticket.resolutionVerificationRemark && (
                    <Callout tone="emerald" label="HOD Confirmation Remark">
                      {ticket.resolutionVerificationRemark}
                    </Callout>
                  )}

                  {ticket.resolutionRejectionReason && (
                    <Callout tone="rose" label="HOD Rejection Reason">
                      {ticket.resolutionRejectionReason}
                    </Callout>
                  )}
                </div>
              </Section>
            )}

            {/* ADMIN VERIFICATION */}
            <Section title="Administrative Verification" icon={ShieldCheck} delay={220}>
              <div className="space-y-4">
                <div>
                  <FieldLabel>Ticket Verification</FieldLabel>
                  <div className="mt-2">
                    {ticket.adminVerified ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[12px] font-bold text-emerald-700">
                        <CheckCircle2 size={14} />
                        Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-[12px] font-bold text-amber-700">
                        <Clock size={14} />
                        Awaiting Verification
                      </span>
                    )}
                  </div>
                </div>

                {ticket.adminVerifiedByName && (
                  <InfoItem label="Verified By" value={ticket.adminVerifiedByName} />
                )}

                {ticket.adminVerifiedAt && (
                  <InfoItem label="Verified At" value={formatDate(ticket.adminVerifiedAt)} />
                )}
              </div>
            </Section>

            {/* ADMIN REMARKS */}
            <Section title="Administrative Remark" icon={MessageSquare} delay={240}>
              {canEditTicket ? <div className="space-y-2.5">
                <textarea
                  value={remark}
                  onChange={(event) => setRemark(event.target.value)}
                  rows={4}
                  placeholder="Add an internal administrative remark..."
                  className={textareaClass}
                />
                <button
                  type="button"
                  onClick={handleSaveRemark}
                  disabled={actionLoading || !remark.trim()}
                  className={`${btnBase} w-full bg-[#0f2f3a] text-white hover:bg-[#16414f]`}
                >
                  {actionLoading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  Save Administrative Remark
                </button>
              </div> : (
                <p className="whitespace-pre-wrap break-words text-sm text-slate-700">
                  {ticket.adminRemark || "No administrative remark."}
                </p>
              )}
            </Section>

            {/* RETURNED TO HOD INFO */}
            {ticket.returnedToHod && (
              <Section title="Returned to HOD" icon={RotateCcw} delay={260}>
                <Callout
                  tone="orange"
                  label="Return Reason"
                  footer={
                    ticket.returnedAt && (
                      <p className="mt-2 text-[11px] font-semibold text-orange-600">
                        Returned {formatDate(ticket.returnedAt)}
                      </p>
                    )
                  }
                >
                  {ticket.returnReason || "No reason recorded."}
                </Callout>
              </Section>
            )}

            {/* SLA & TIMINGS */}
            <Section title="SLA & Timings" icon={Clock} delay={280}>
              <dl className="divide-y divide-teal-50">
                {[
                  ["Created", ticket.createdAt],
                  ["SLA Due", ticket.slaDueAt],
                  ["Resolution Submitted", ticket.resolutionSubmittedAt],
                  ["Completed", ticket.completedAt],
                  ["Closed", ticket.closedAt],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <dt className="text-[12px] font-medium text-slate-500">{label}</dt>
                    <dd className={`text-right text-[12.5px] font-bold ${value ? "text-[#0f2f3a]" : "text-slate-300"}`}>
                      {formatDate(value)}
                    </dd>
                  </div>
                ))}
              </dl>
            </Section>
          </aside>
        </div>
      </div>

      {/* MOBILE STICKY ACTION BAR */}
      {hasTopActions && (
        <div className="acd-slide-up fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-[60] rounded-[26px] bg-white p-2.5 shadow-[0_12px_36px_-10px_rgba(13,148,136,0.55)] md:hidden">
          {currentStatus === "Resolution Submitted" && (
            <p className="mb-2 text-center text-[11px] font-semibold text-violet-700">
              Resolution submitted — awaiting HOD confirmation.
            </p>
          )}
          <div className="acd-noscroll flex gap-2 overflow-x-auto">
            {renderActionButtons(true)}
          </div>
        </div>
      )}
    </div>
  );
}
