import { useEffect, useState } from "react";
import { showTicketFeedback } from "../components/ticketFeedback";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";

import {
  ArrowLeft,
  Clock3,
  Edit3,
  FileText,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Send,
  UserRound,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  X,
  MessageSquareWarning,
  Wrench,
  Image as ImageIcon,
  Video,
  Star,
  Check,
  ExternalLink,
} from "lucide-react";

import api from "../services/api";
import { getSocket } from "../services/socket";

// =========================================================
// STYLE CONSTANTS
// =========================================================

const CARD =
  "rounded-[24px] bg-white shadow-[0_10px_30px_-14px_rgba(70,40,160,0.22)]";

// =========================================================
// STATUS STYLE
// =========================================================

const statusClass = (status) => {
  if (status === "HOD Review") {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }

  if (status === "Returned to HOD") {
    return "bg-orange-50 text-orange-700 border-orange-200";
  }

  if (["Completed", "Closed"].includes(status)) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }

  if (["Assigned", "Accepted", "In Progress"].includes(status)) {
    return "bg-blue-50 text-blue-700 border-blue-200";
  }

  if (status === "Resolution Submitted") {
    return "bg-violet-50 text-violet-700 border-violet-200";
  }

  if (status === "Resolution Rejected") {
    return "bg-red-50 text-red-700 border-red-200";
  }

  if (["Admin Review", "Verified", "Ready for Assignment"].includes(status)) {
    return "bg-indigo-50 text-indigo-700 border-indigo-200";
  }

  return "bg-slate-50 text-slate-700 border-slate-200";
};

// =========================================================
// DATE FORMAT
// =========================================================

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

// =========================================================
// TITLE CASE
// =========================================================

const titleCase = (value) =>
  value
    ? String(value)
        .replace(/[-_]/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : "—";

// =========================================================
// MEDIA URL
// =========================================================

const getMediaUrl = (item) => {
  if (!item) return "";

  if (typeof item === "string") {
    if (
      item.startsWith("http://") ||
      item.startsWith("https://") ||
      item.startsWith("blob:")
    ) {
      return item;
    }

    const apiBase = api?.defaults?.baseURL || "http://localhost:3000/api";
    const serverBase = apiBase.replace(/\/api\/?$/, "");

    return `${serverBase}/${item.replace(/^\/+/, "")}`;
  }

  const raw =
    item.url ||
    item.secure_url ||
    item.path ||
    item.fileUrl ||
    item.location ||
    item.src ||
    "";

  if (!raw) return "";

  if (
    raw.startsWith("http://") ||
    raw.startsWith("https://") ||
    raw.startsWith("blob:")
  ) {
    return raw;
  }

  const apiBase = api?.defaults?.baseURL || "http://localhost:3000/api";
  const serverBase = apiBase.replace(/\/api\/?$/, "");

  return `${serverBase}/${raw.replace(/^\/+/, "")}`;
};

// =========================================================
// MEDIA TYPE
// =========================================================

const getMediaType = (item) => {
  if (!item) return "image";

  if (typeof item === "object") {
    const type = item.mimeType || item.mimetype || item.type || "";

    if (String(type).startsWith("video/")) {
      return "video";
    }
  }

  const value =
    typeof item === "string"
      ? item
      : item.url || item.path || item.fileUrl || item.location || "";

  return /\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(value) ? "video" : "image";
};

// =========================================================
// MEDIA NAME
// =========================================================

const getMediaName = (item, index) => {
  if (typeof item === "object" && item) {
    return item.originalName || item.filename || item.name || `Evidence ${index + 1}`;
  }

  return `Evidence ${index + 1}`;
};

// =========================================================
// MAIN COMPONENT
// =========================================================

export default function HODTicketDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  // =======================================================
  // HOD ACTION STATES
  // =======================================================

  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");

  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [showRejectResolutionModal, setShowRejectResolutionModal] = useState(false);
  const [showAcceptResolutionModal, setShowAcceptResolutionModal] = useState(false);

  const [remark, setRemark] = useState("");
  const [rating, setRating] = useState(0);
  const [ratingRemark, setRatingRemark] = useState("");

  const [selectedMedia, setSelectedMedia] = useState(null);

  /* Lock this page to light mode and load the page font. Restored on unmount. */
  useEffect(() => {
    const root = document.documentElement;
    const prevScheme = root.style.colorScheme;
    const prevBg = root.style.backgroundColor;
    root.style.colorScheme = "light";
    root.style.backgroundColor = "#f3f1f9";

    let meta = document.querySelector('meta[name="color-scheme"]');
    const created = !meta;
    const prevContent = meta ? meta.getAttribute("content") : null;
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "color-scheme");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", "only light");

    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href =
      "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(font);

    return () => {
      root.style.colorScheme = prevScheme;
      root.style.backgroundColor = prevBg;
      if (created) meta.remove();
      else meta.setAttribute("content", prevContent || "light dark");
      font.remove();
    };
  }, []);

  // =======================================================
  // FETCH TICKET
  // =======================================================

  const fetchTicket = async (silent = false) => {
    if (!silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    setError("");

    try {
      const response = await api.get(`/complaints/${id}`);

      setTicket(response.data);
    } catch (err) {
      console.error("HOD ticket load failed:", err);

      setError(err.response?.data?.message || "Unable to load this ticket.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // =======================================================
  // INITIAL LOAD
  // =======================================================

  useEffect(() => {
    fetchTicket();
  }, [id]);

  // =======================================================
  // SOCKET UPDATES
  // =======================================================

  useEffect(() => {
    const socket = getSocket();

    if (!socket) return;

    const handleUpdate = (updated) => {
      if (updated && String(updated._id) === String(id)) {
        setTicket(updated);
      }
    };

    const events = [
      "complaintUpdated",
      "ticketReturned",
      "ticketAssigned",
      "ticketReopened",
      "resolutionSubmitted",
      "resolutionRejected",
      "resolutionVerified",
      "ticketClosed",
      "ticketForwardedToAdmin",
      "hodCorrectionRequired",
    ];

    events.forEach((event) => {
      socket.on(event, handleUpdate);
    });

    return () => {
      events.forEach((event) => {
        socket.off(event, handleUpdate);
      });
    };
  }, [id]);

  // =======================================================
  // HOD VERIFY + FORWARD
  // =======================================================

  const handleHODVerify = async () => {
    setActionLoading(true);
    setActionError("");

    try {
      await api.patch(`/complaints/${id}/hod-verify`, {
        remark: remark.trim(),
      });
      showTicketFeedback("forwarded");

      setRemark("");

      await fetchTicket(true);
    } catch (err) {
      console.error("HOD verification failed:", err);

      setActionError(
        err.response?.data?.message || "Unable to verify and forward ticket."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // =======================================================
  // HOD REQUEST CORRECTION
  // =======================================================

  const handleHODCorrection = async () => {
    const reason = remark.trim();

    if (reason.length < 5) {
      setActionError("Please provide a correction reason of at least 5 characters.");

      return;
    }

    setActionLoading(true);
    setActionError("");

    try {
      await api.patch(`/complaints/${id}/hod-correction`, {
        reason,
      });
      showTicketFeedback("returned", "Correction requested.");

      setRemark("");
      setShowCorrectionModal(false);

      await fetchTicket(true);
    } catch (err) {
      console.error("HOD correction request failed:", err);

      setActionError(err.response?.data?.message || "Unable to request correction.");
    } finally {
      setActionLoading(false);
    }
  };

  // =======================================================
  // OPEN ACCEPT MODAL
  // =======================================================

  const openAcceptResolutionModal = () => {
    setActionError("");

    setRemark(ticket?.hodResolutionRemark || "");

    setRating(Number(ticket?.technicianRating?.score || 0));

    setRatingRemark(ticket?.technicianRating?.remark || "");

    setShowAcceptResolutionModal(true);
  };

  // =======================================================
  // HOD CONFIRM RESOLUTION
  // =======================================================

  const handleConfirmResolution = async () => {
    setActionLoading(true);
    setActionError("");

    try {
      await api.patch(`/complaints/${id}/verify-resolution`, {
        remark: remark.trim(),

        rating: rating > 0 ? rating : undefined,

        ratingRemark: ratingRemark.trim(),
      });
      showTicketFeedback("resolved");

      setRemark("");
      setRating(0);
      setRatingRemark("");
      setShowAcceptResolutionModal(false);

      await fetchTicket(true);
    } catch (err) {
      console.error("Resolution confirmation failed:", err);

      setActionError(err.response?.data?.message || "Unable to confirm resolution.");
    } finally {
      setActionLoading(false);
    }
  };

  // =======================================================
  // HOD REJECT RESOLUTION
  // =======================================================

  const handleRejectResolution = async () => {
    const reason = remark.trim();

    if (reason.length < 5) {
      setActionError("Please provide a reason for requesting rework.");

      return;
    }

    setActionLoading(true);
    setActionError("");

    try {
      await api.patch(`/complaints/${id}/reject-resolution`, {
        reason,
      });
      showTicketFeedback("rework");

      setRemark("");
      setShowRejectResolutionModal(false);

      await fetchTicket(true);
    } catch (err) {
      console.error("Resolution rejection failed:", err);

      setActionError(err.response?.data?.message || "Unable to reject resolution.");
    } finally {
      setActionLoading(false);
    }
  };

  const pageStyle = {
    colorScheme: "light",
    color: "#1c1c3d",
    fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
  };

  // =======================================================
  // LOADING
  // =======================================================

  if (loading) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center bg-[#f3f1f9]"
        style={pageStyle}
      >
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={32} className="animate-spin text-[#7438f0]" />
          <p className="text-sm text-[#8b8aa5]">Loading ticket...</p>
        </div>
      </div>
    );
  }

  // =======================================================
  // TICKET NOT FOUND
  // =======================================================

  if (!ticket) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center bg-[#f3f1f9] p-6"
        style={pageStyle}
      >
        <div className={`${CARD} max-w-md p-8 text-center`}>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500">
            <AlertTriangle size={26} />
          </div>

          <h1 className="mt-4 text-xl font-bold text-[#1c1c3d]">Ticket unavailable</h1>

          <p className="mt-2 text-sm text-[#8b8aa5]">
            {error || "The ticket could not be loaded."}
          </p>

          <button
            onClick={() => navigate("/hod")}
            className="mt-5 rounded-full bg-[#7438f0] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-violet-500/30 active:scale-95"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // =======================================================
  // DERIVED DATA
  // =======================================================

  const location = [
    ticket.location?.floor,
    ticket.location?.area,
    ticket.location?.roomName || ticket.location?.roomNumber,
  ]
    .filter(Boolean)
    .join(" · ");

  const canEdit = ["Returned to HOD"].includes(ticket.status);

  const isHODReview = ticket.status === "HOD Review";

  const isResolutionReview = ticket.status === "Resolution Submitted";

  const originalEvidence = Array.isArray(ticket.attachments) ? ticket.attachments : [];

  const resolutionEvidence = Array.isArray(ticket.resolutionAttachments)
    ? ticket.resolutionAttachments
    : [];

  const timelineEvents = Array.isArray(ticket.timeline)
    ? [...ticket.timeline].sort(
        (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      )
    : [];

  const ticketNo = ticket.ticketNumber || `#${String(ticket._id).slice(-8)}`;

  // =======================================================
  // RENDER
  // =======================================================

  return (
    <div className="min-h-dvh bg-[#f3f1f9] text-[#1c1c3d] antialiased" style={pageStyle}>
      {/* =================================================
          HEADER
      ================================================= */}

      <header className="relative overflow-hidden bg-[#7438f0] pb-14 pt-[calc(1rem+env(safe-area-inset-top))] text-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -right-10 top-4 h-36 w-36 rounded-full bg-[#5b21d6]/60" />
          <div className="absolute right-10 top-16 h-24 w-12 rotate-[18deg] rounded-full bg-cyan-400/50" />
          <div className="absolute right-24 top-8 h-20 w-8 -rotate-[12deg] rounded-full bg-indigo-300/40" />
          <div className="absolute -left-10 bottom-0 h-28 w-28 rounded-full bg-fuchsia-400/20" />
        </div>

        <div className="relative mx-auto flex w-full max-w-md items-center gap-3 px-4 lg:max-w-6xl">
          <button
            onClick={() => navigate("/hod")}
            aria-label="Back to dashboard"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 backdrop-blur active:scale-95"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-[11px] font-medium text-white/70">HOD Ticket Review</p>
            <h1 className="truncate font-mono text-base font-bold">{ticketNo}</h1>
          </div>

          <button
            onClick={() => fetchTicket(true)}
            disabled={refreshing}
            title="Refresh ticket"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 backdrop-blur active:scale-95 disabled:opacity-60"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          </button>
        </div>
      </header>

      {/* =================================================
          MAIN
      ================================================= */}

      <main className="relative mx-auto -mt-8 w-full max-w-md space-y-3 px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] lg:max-w-6xl">
        {/* TICKET SUMMARY */}

        <motion.div
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`${CARD} p-4 sm:p-5`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${statusClass(
                ticket.status
              )}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {ticket.status}
            </span>

            {ticket.priority && (
              <span className="rounded-full bg-[#f3eeff] px-3 py-1 text-xs font-bold text-[#7438f0]">
                {titleCase(ticket.priority)}
              </span>
            )}
          </div>

          <h2 className="mt-3 break-words text-xl font-extrabold leading-snug sm:text-2xl">
            {ticket.title || "Untitled ticket"}
          </h2>

          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#8b8aa5]">
            <Clock3 size={13} />
            Created {formatDate(ticket.createdAt)}
          </p>
        </motion.div>

        {/* ERROR */}

        {error && (
          <div className="rounded-2xl bg-red-50 p-4 text-sm font-semibold text-red-700 shadow-sm">
            {error}
          </div>
        )}

        {/* =================================================
            RETURNED TO HOD
        ================================================= */}

        {ticket.status === "Returned to HOD" && (
          <div className="relative overflow-hidden rounded-[24px] bg-[#fff3e6] p-4 ring-2 ring-orange-300 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/30">
                <motion.span
                  animate={reduce ? undefined : { opacity: [1, 0.35, 1] }}
                  transition={reduce ? undefined : { repeat: Infinity, duration: 1.2 }}
                  className="flex"
                >
                  <RotateCcw size={20} />
                </motion.span>
              </div>

              <div className="min-w-0 flex-1">
                <p className="font-bold text-[#5a2a05]">
                  Administration returned this ticket
                </p>

                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#a2570f]">
                  {ticket.returnReason || "Please review and correct the ticket details."}
                </p>

                {canEdit && (
                  <Link
                    to={`/hod/tickets/${ticket._id}/edit`}
                    className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 text-sm font-bold text-white shadow-lg shadow-orange-500/30 active:scale-[0.98] sm:w-auto sm:px-6"
                  >
                    <Edit3 size={15} />
                    Edit & Resubmit
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

        {/* =================================================
            HOD REVIEW ACTION PANEL
        ================================================= */}

        {isHODReview && (
          <div className="relative overflow-hidden rounded-[24px] bg-[#fff8e6] p-4 ring-2 ring-amber-300 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-lg shadow-amber-500/30">
                <ShieldCheck size={21} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-amber-700">HOD review required</p>

                <h2 className="mt-0.5 text-base font-bold text-[#3b2a05]">
                  Verify this ticket before forwarding
                </h2>

                <p className="mt-1 text-sm leading-6 text-[#7a5a14]">
                  Check the complaint details, location, reporting context and available
                  evidence before sending the ticket to Administration.
                </p>

                {actionError && <ActionError message={actionError} />}

                <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    onClick={() => {
                      setActionError("");
                      setRemark("");
                      setShowCorrectionModal(true);
                    }}
                    disabled={actionLoading}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-sm font-bold text-orange-700 shadow-sm active:scale-[0.98] disabled:opacity-50"
                  >
                    <MessageSquareWarning size={16} />
                    Request Correction
                  </button>

                  <button
                    onClick={handleHODVerify}
                    disabled={actionLoading}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#7438f0] px-5 text-sm font-bold text-white shadow-lg shadow-violet-500/30 active:scale-[0.98] disabled:opacity-50"
                  >
                    {actionLoading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Send size={16} />
                    )}
                    Verify & Forward to Admin
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================
            ADMIN REVIEW INFORMATION
        ================================================= */}

        {["Admin Review", "Verified", "Ready for Assignment"].includes(ticket.status) && (
          <div className="rounded-[24px] bg-[#eceaff] p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-500 text-white shadow-lg shadow-indigo-500/30">
                <Send size={19} />
              </div>

              <div>
                <p className="font-bold text-indigo-900">Ticket forwarded to Administration</p>

                <p className="mt-1 text-sm leading-6 text-indigo-700">
                  HOD verification is complete. Administration is now responsible for
                  verification and assignment.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* =================================================
            RESOLUTION REVIEW ACTION PANEL
        ================================================= */}

        {isResolutionReview && (
          <div className="relative overflow-hidden rounded-[24px] bg-[#f1eaff] p-4 ring-2 ring-violet-300 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#7438f0] text-white shadow-lg shadow-violet-500/30">
                <Wrench size={21} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-violet-700">
                  Technician resolution review
                </p>

                <h2 className="mt-0.5 text-base font-bold text-[#2a1260]">
                  Technician has submitted the work
                </h2>

                <p className="mt-1 text-sm leading-6 text-[#5b3fa6]">
                  Review the technician's work, feedback and repair evidence before
                  deciding whether the issue is actually resolved.
                </p>

                {actionError && <ActionError message={actionError} />}

                <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    onClick={() => {
                      setActionError("");
                      setRemark("");
                      setShowRejectResolutionModal(true);
                    }}
                    disabled={actionLoading}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-sm font-bold text-red-600 shadow-sm active:scale-[0.98] disabled:opacity-50"
                  >
                    <RotateCcw size={16} />
                    Reject / Request Rework
                  </button>

                  <button
                    onClick={openAcceptResolutionModal}
                    disabled={actionLoading}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 active:scale-[0.98] disabled:opacity-50"
                  >
                    <CheckCircle2 size={16} />
                    Accept Resolution
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================
            CONTENT GRID
        ================================================= */}

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {/* =================================================
              LEFT / MAIN CONTENT
          ================================================= */}

          <div className="space-y-3 lg:col-span-2">
            {/* ISSUE */}

            <Section title="Issue" icon={FileText} chip="bg-violet-100 text-violet-600">
              <Info label="Description" value={ticket.complaintText} multiline />

              <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">
                <Info label="Category" value={titleCase(ticket.category)} />

                <Info label="Subcategory" value={titleCase(ticket.subCategory)} />

                <Info label="Issue Type" value={ticket.issueType} />

                <Info
                  label="Department"
                  value={ticket.department ? String(ticket.department).toUpperCase() : "—"}
                />
              </div>
            </Section>

            {/* LOCATION */}

            <Section title="Location" icon={MapPin} chip="bg-sky-100 text-sky-600">
              <Info label="Location" value={location} />

              <Info
                label="Location Remarks"
                value={ticket.location?.locationRemarks || ticket.locationRemarks}
                multiline
              />

              {ticket.classroom?.className && (
                <Info label="Classroom" value={ticket.classroom.className} />
              )}
            </Section>

            {/* REPORT CONTEXT */}

            <Section title="Report Context" icon={UserRound} chip="bg-fuchsia-100 text-fuchsia-600">
              <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                <Info label="Reported By" value={titleCase(ticket.reportSource)} />

                <Info label="Source Name" value={ticket.reportSourceName} />

                <Info label="Created By" value={ticket.createdByName || ticket.createdBy?.name} />

                <Info label="Creator Role" value={ticket.createdByRole} />
              </div>

              <div className="mt-4">
                <Info label="Source Remarks" value={ticket.reportSourceRemarks} multiline />
              </div>
            </Section>

            {/* ORIGINAL COMPLAINT EVIDENCE */}

            <Section
              title="Original Complaint Evidence"
              icon={ImageIcon}
              chip="bg-sky-100 text-sky-600"
            >
              <EvidenceBox
                title="Uploaded Evidence"
                subtitle="Photos and videos attached to the original complaint"
                items={originalEvidence}
                prefix="complaint"
                tone="slate"
                emptyTitle="No complaint evidence uploaded"
                emptySub="Any photos or videos attached when reporting the issue will appear here."
                onOpen={setSelectedMedia}
              />
            </Section>

            {/* STUDENT DETAILS */}

            {ticket.studentDetails?.provided && (
              <Section title="Student Details" icon={UserRound} chip="bg-teal-100 text-teal-600">
                <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                  <Info label="Name" value={ticket.studentDetails.name} />

                  <Info label="Register Number" value={ticket.studentDetails.registerNumber} />

                  <Info label="Class" value={ticket.studentDetails.className} />

                  <Info label="Remarks" value={ticket.studentDetails.remarks} multiline />
                </div>
              </Section>
            )}

            {/* TECHNICIAN RESOLUTION */}

            {(ticket.resolutionSummary ||
              ticket.technicianNameSnapshot ||
              ticket.technicianRemark ||
              isResolutionReview ||
              ticket.resolutionVerified) && (
              <Section title="Technician Resolution" icon={Wrench} chip="bg-violet-100 text-violet-600">
                <div className="mb-4 flex items-center gap-3 rounded-2xl bg-[#f6f1ff] p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#7438f0] text-white">
                    <Wrench size={17} />
                  </div>

                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-violet-600">Technician work</p>

                    <p className="truncate font-bold">
                      {ticket.technicianNameSnapshot ||
                        ticket.assignedTechnician?.name ||
                        "Assigned technician"}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                  <Info
                    label="Technician"
                    value={ticket.technicianNameSnapshot || ticket.assignedTechnician?.name}
                  />

                  <Info label="Resolution Submitted" value={formatDate(ticket.resolutionSubmittedAt)} />

                  <Info
                    label="Resolution Decision"
                    value={
                      ticket.hodResolutionDecision ||
                      (ticket.resolutionVerified
                        ? "Accepted"
                        : ticket.resolutionRejected
                        ? "Rejected"
                        : "Pending")
                    }
                  />

                  <Info
                    label="Decision Date"
                    value={formatDate(ticket.hodResolutionDecisionAt || ticket.resolutionVerifiedAt)}
                  />
                </div>

                {/* RESOLUTION SUMMARY */}

                <div className="mt-4 rounded-2xl bg-[#f3f1f9] p-4">
                  <p className="mb-1.5 text-[11px] font-bold text-[#8b8aa5]">
                    Work / Resolution Summary
                  </p>

                  <p className="whitespace-pre-wrap text-sm leading-7 text-[#3a3960]">
                    {ticket.resolutionSummary || "No resolution summary has been submitted."}
                  </p>
                </div>

                {/* TECHNICIAN FEEDBACK */}

                <div className="mt-3 rounded-2xl bg-[#f3f1f9] p-4">
                  <div className="mb-1.5 flex items-center gap-2">
                    <MessageSquareWarning size={15} className="text-[#7438f0]" />

                    <p className="text-[11px] font-bold text-[#8b8aa5]">Technician Feedback</p>
                  </div>

                  <p className="whitespace-pre-wrap text-sm leading-7 text-[#3a3960]">
                    {ticket.technicianRemark ||
                      "The technician did not provide an additional remark."}
                  </p>
                </div>

                {/* BEFORE & AFTER EVIDENCE */}

                {(originalEvidence.length > 0 || resolutionEvidence.length > 0) && (
                  <div className="mt-5">
                    <p className="text-[11px] font-bold text-[#7438f0]">Evidence comparison</p>

                    <h3 className="mt-0.5 text-base font-bold">Before & After Evidence</h3>

                    <p className="mt-1 text-xs text-[#8b8aa5]">
                      Compare the original complaint evidence with the technician's resolution
                      evidence.
                    </p>

                    <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                      <EvidenceBox
                        title="Before"
                        subtitle="Original complaint evidence"
                        items={originalEvidence}
                        prefix="before"
                        tone="slate"
                        emptyTitle="No original evidence"
                        onOpen={setSelectedMedia}
                      />

                      <EvidenceBox
                        title="After"
                        subtitle="Technician resolution evidence"
                        items={resolutionEvidence}
                        prefix="after"
                        tone="emerald"
                        emptyTitle="No technician resolution evidence yet"
                        emptySub="Photos or videos uploaded by the technician will appear here."
                        onOpen={setSelectedMedia}
                      />
                    </div>
                  </div>
                )}

                {/* REWORK REASON */}

                {ticket.resolutionRejectionReason && (
                  <div className="mt-4 rounded-2xl bg-red-50 p-4">
                    <p className="text-[11px] font-bold text-red-600">Rework / Rejection reason</p>

                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-red-800">
                      {ticket.resolutionRejectionReason}
                    </p>
                  </div>
                )}

                {/* HOD PREVIOUS DECISION */}

                {ticket.hodResolutionRemark && ticket.status !== "Resolution Submitted" && (
                  <div className="mt-3 rounded-2xl bg-[#eceaff] p-4">
                    <p className="text-[11px] font-bold text-indigo-600">HOD Resolution Feedback</p>

                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-indigo-900">
                      {ticket.hodResolutionRemark}
                    </p>
                  </div>
                )}
              </Section>
            )}

            {/* HOD RATING AFTER COMPLETION */}

            {ticket.technicianRating?.score && (
              <Section title="Technician Feedback & Rating" icon={Star} chip="bg-amber-100 text-amber-600">
                <div className="mb-4 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={24}
                      className={
                        star <= Number(ticket.technicianRating.score)
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-200"
                      }
                    />
                  ))}

                  <span className="ml-2 text-sm font-bold">{ticket.technicianRating.score}/5</span>
                </div>

                <Info label="HOD Feedback" value={ticket.technicianRating.remark} multiline />

                <Info label="Rated At" value={formatDate(ticket.technicianRating.ratedAt)} />
              </Section>
            )}
          </div>

          {/* =================================================
              RIGHT SIDEBAR
          ================================================= */}

          <div className="space-y-3">
            {/* TICKET STATUS */}

            <Section title="Ticket Status" icon={Clock3} chip="bg-indigo-100 text-indigo-600">

              <div className={`rounded-2xl border p-4 ${statusClass(ticket.status)}`}>
                <p className="text-[11px] font-semibold opacity-70">Current status</p>
                <p className="mt-0.5 font-bold">{ticket.status}</p>
              </div>

              {(() => {
                const eta = ticket.technicianExpectedResolutionAt;
                const etaTime = eta ? new Date(eta).getTime() : NaN;
                const isFinished = ["Completed", "Closed", "Cancelled"].includes(ticket.status);
                const isEtaOverdue =
                  !isFinished && Number.isFinite(etaTime) && etaTime < Date.now();

                return (
                  <div className={`mt-3 rounded-2xl border p-4 ${
                    isEtaOverdue
                      ? "border-red-200 bg-red-50"
                      : "border-slate-200 bg-slate-50"
                  }`}>
                    <p className="text-[11px] font-semibold text-slate-500">
                      Technician's Expected Completion
                    </p>

                    <p className="mt-1 font-bold text-slate-800">
                      {eta && Number.isFinite(etaTime)
                        ? formatDate(eta)
                        : "Technician has not set an ETA yet"}
                    </p>

                    <p className={`mt-2 text-xs font-bold ${
                      isEtaOverdue
                        ? "text-red-700"
                        : "text-emerald-700"
                    }`}>
                      {isFinished
                        ? "Ticket finished"
                        : isEtaOverdue
                          ? "Expected completion time has passed"
                          : eta && Number.isFinite(etaTime)
                            ? "Within expected time"
                            : "Waiting for technician ETA"}
                    </p>
                  </div>
                );
              })()}


              <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-1">
                <Info label="HOD Verified" value={ticket.hodVerifiedAt ? formatDate(ticket.hodVerifiedAt) : "—"} />

                <Info label="HOD Remark" value={ticket.hodRemark} multiline />

                <Info label="Admin Verified" value={ticket.adminVerifiedAt ? formatDate(ticket.adminVerifiedAt) : "—"} />

                <Info
                  label="Resolution Submitted"
                  value={ticket.resolutionSubmittedAt ? formatDate(ticket.resolutionSubmittedAt) : "—"}
                />

                <Info label="Resolution Decision" value={ticket.hodResolutionDecision || "Pending"} />

                <Info label="Completed" value={ticket.completedAt ? formatDate(ticket.completedAt) : "—"} />

                <Info label="Closed" value={ticket.closedAt ? formatDate(ticket.closedAt) : "—"} />
              </div>
            </Section>

            {/* ASSIGNED TECHNICIAN */}

            {(ticket.technicianNameSnapshot || ticket.assignedTechnician) && (
              <Section title="Assigned Technician" icon={Wrench} chip="bg-emerald-100 text-emerald-600">
                <div className="space-y-4">
                  <Info
                    label="Name"
                    value={ticket.technicianNameSnapshot || ticket.assignedTechnician?.name}
                  />

                  <Info
                    label="Technician ID"
                    value={
                      ticket.assignedTechnician?.teacherId ||
                      ticket.assignedTechnician?.employeeId ||
                      ticket.assignedTechnician?.userId
                    }
                  />

                  <Info label="Assigned At" value={ticket.assignedAt ? formatDate(ticket.assignedAt) : "—"} />
                </div>
              </Section>
            )}

            {/* QUICK ACTION STATUS (desktop; mobile uses the panel above) */}

            {isResolutionReview && (
              <div className={`${CARD} hidden p-5 lg:block`}>
                <p className="text-[11px] font-bold text-violet-600">Decision required</p>

                <p className="mt-2 text-sm leading-6 text-[#6b6a88]">
                  Review the technician evidence and feedback before making the final HOD
                  decision.
                </p>

                <div className="mt-4 space-y-2">
                  <button
                    onClick={openAcceptResolutionModal}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 active:scale-[0.98]"
                  >
                    <CheckCircle2 size={17} />
                    Accept & Complete
                  </button>

                  <button
                    onClick={() => {
                      setRemark("");
                      setActionError("");
                      setShowRejectResolutionModal(true);
                    }}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-red-50 text-sm font-bold text-red-600 active:scale-[0.98]"
                  >
                    <RotateCcw size={17} />
                    Request Rework
                  </button>
                </div>
              </div>
            )}

            {/* AUDIT TIMELINE */}

            <Section title="Audit Timeline" icon={Clock3} chip="bg-[#efe8ff] text-[#7438f0]">
              {timelineEvents.length > 0 ? (
                <div className="space-y-4">
                  {timelineEvents.map((event, index) => (
                    <div
                      key={`${event.createdAt}-${index}`}
                      className="relative border-l-2 border-[#e6dfff] pl-5"
                    >
                      <div
                        className={`absolute -left-[7px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${
                          index === 0 ? "bg-[#7438f0]" : "bg-[#c9b8fa]"
                        }`}
                      />

                      <p className="text-sm font-bold">{titleCase(event.action)}</p>

                      <p className="mt-0.5 text-xs leading-5 text-[#6b6a88]">
                        {event.description || "No description"}
                      </p>

                      <p className="mt-1 text-[11px] text-[#a9a8bd]">
                        {event.performedByName || "System"} · {formatDate(event.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#8b8aa5]">No timeline events available.</p>
              )}
            </Section>
          </div>
        </div>
      </main>

      {/* =====================================================
          HOD CORRECTION MODAL
      ===================================================== */}

      {showCorrectionModal && (
        <ModalShell
          title="Request Correction"
          subtitle="Tell the ticket creator what needs to be corrected."
          icon={MessageSquareWarning}
          iconClass="bg-orange-100 text-orange-600"
          onClose={() => {
            if (actionLoading) return;

            setShowCorrectionModal(false);
            setRemark("");
            setActionError("");
          }}
        >
          {actionError && <ActionError message={actionError} />}

          <label className="mb-2 block text-xs font-bold text-[#6b6a88]">Correction Reason</label>

          <textarea
            value={remark}
            onChange={(e) => {
              setRemark(e.target.value);
              setActionError("");
            }}
            rows={5}
            placeholder="Example: Please provide the exact room number and upload a clear image of the damaged equipment."
            className="w-full resize-none rounded-2xl bg-[#f3f1f9] p-3.5 text-sm outline-none placeholder:text-[#a9a8bd] focus:ring-2 focus:ring-orange-400/40"
          />

          <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              onClick={() => {
                setShowCorrectionModal(false);
                setRemark("");
                setActionError("");
              }}
              disabled={actionLoading}
              className="h-11 rounded-2xl bg-[#f3f1f9] px-5 text-sm font-bold text-[#6b6a88] active:scale-[0.98] disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              onClick={handleHODCorrection}
              disabled={actionLoading}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 text-sm font-bold text-white shadow-lg shadow-orange-500/30 active:scale-[0.98] disabled:opacity-50"
            >
              {actionLoading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <MessageSquareWarning size={16} />
              )}
              Request Correction
            </button>
          </div>
        </ModalShell>
      )}

      {/* =====================================================
          REJECT / REWORK MODAL
      ===================================================== */}

      {showRejectResolutionModal && (
        <ModalShell
          title="Request Technician Rework"
          subtitle="Explain what the technician needs to fix or verify."
          icon={RotateCcw}
          iconClass="bg-red-100 text-red-600"
          onClose={() => {
            if (actionLoading) return;

            setShowRejectResolutionModal(false);
            setRemark("");
            setActionError("");
          }}
        >
          {actionError && <ActionError message={actionError} />}

          <div className="mb-4 rounded-2xl bg-red-50 p-3.5">
            <p className="text-xs font-bold text-red-700">The ticket will return to the technician.</p>

            <p className="mt-1 text-xs leading-5 text-red-600">
              The technician will see this reason and can submit the work again.
            </p>
          </div>

          <label className="mb-2 block text-xs font-bold text-[#6b6a88]">Rework Reason</label>

          <textarea
            value={remark}
            onChange={(e) => {
              setRemark(e.target.value);
              setActionError("");
            }}
            rows={5}
            placeholder="Example: The issue is still present. Please inspect the power connection again and upload a new repair image."
            className="w-full resize-none rounded-2xl bg-[#f3f1f9] p-3.5 text-sm outline-none placeholder:text-[#a9a8bd] focus:ring-2 focus:ring-red-400/40"
          />

          <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              onClick={() => {
                setShowRejectResolutionModal(false);
                setRemark("");
                setActionError("");
              }}
              disabled={actionLoading}
              className="h-11 rounded-2xl bg-[#f3f1f9] px-5 text-sm font-bold text-[#6b6a88] active:scale-[0.98] disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              onClick={handleRejectResolution}
              disabled={actionLoading}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-red-500 px-5 text-sm font-bold text-white shadow-lg shadow-red-500/30 active:scale-[0.98] disabled:opacity-50"
            >
              {actionLoading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <RotateCcw size={16} />
              )}
              Request Rework
            </button>
          </div>
        </ModalShell>
      )}

      {/* =====================================================
          ACCEPT RESOLUTION + RATING MODAL
      ===================================================== */}

      {showAcceptResolutionModal && (
        <ModalShell
          title="Accept Technician Resolution"
          subtitle="Confirm that the issue has been satisfactorily resolved."
          icon={CheckCircle2}
          iconClass="bg-emerald-100 text-emerald-600"
          onClose={() => {
            if (actionLoading) return;

            setShowAcceptResolutionModal(false);
            setRemark("");
            setRating(0);
            setRatingRemark("");
            setActionError("");
          }}
        >
          {actionError && <ActionError message={actionError} />}

          {/* SUMMARY */}

          <div className="rounded-2xl bg-[#f3f1f9] p-4">
            <p className="text-[11px] font-bold text-[#8b8aa5]">Technician Resolution</p>

            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-[#3a3960]">
              {ticket.resolutionSummary || "No resolution summary available."}
            </p>
          </div>

          {/* RATING */}

          <div className="mt-5">
            <label className="mb-2 block text-xs font-bold text-[#6b6a88]">
              Technician Rating
              <span className="ml-1 font-normal text-[#a9a8bd]">(optional)</span>
            </label>

            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <motion.button
                  type="button"
                  key={star}
                  whileTap={{ scale: 0.8 }}
                  onClick={() => setRating(star)}
                  className="rounded-lg p-1 hover:bg-amber-50"
                  aria-label={`Rate ${star} out of 5`}
                >
                  <Star
                    size={32}
                    className={star <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}
                  />
                </motion.button>
              ))}

              {rating > 0 && <span className="ml-2 text-sm font-bold text-[#6b6a88]">{rating}/5</span>}
            </div>
          </div>

          {/* RATING FEEDBACK */}

          <div className="mt-5">
            <label className="mb-2 block text-xs font-bold text-[#6b6a88]">Rating Feedback</label>

            <textarea
              value={ratingRemark}
              onChange={(e) => setRatingRemark(e.target.value)}
              rows={3}
              placeholder="Example: Technician completed the repair quickly and the equipment is functioning properly."
              className="w-full resize-none rounded-2xl bg-[#f3f1f9] p-3.5 text-sm outline-none placeholder:text-[#a9a8bd] focus:ring-2 focus:ring-emerald-400/40"
            />
          </div>

          {/* HOD DECISION REMARK */}

          <div className="mt-5">
            <label className="mb-2 block text-xs font-bold text-[#6b6a88]">HOD Resolution Feedback</label>

            <textarea
              value={remark}
              onChange={(e) => {
                setRemark(e.target.value);
                setActionError("");
              }}
              rows={4}
              placeholder="Optional: Add a final verification remark for the audit record."
              className="w-full resize-none rounded-2xl bg-[#f3f1f9] p-3.5 text-sm outline-none placeholder:text-[#a9a8bd] focus:ring-2 focus:ring-emerald-400/40"
            />
          </div>

          {/* ACTIONS */}

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              onClick={() => {
                setShowAcceptResolutionModal(false);
                setRemark("");
                setRating(0);
                setRatingRemark("");
                setActionError("");
              }}
              disabled={actionLoading}
              className="h-11 rounded-2xl bg-[#f3f1f9] px-5 text-sm font-bold text-[#6b6a88] active:scale-[0.98] disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              onClick={handleConfirmResolution}
              disabled={actionLoading}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-500/30 active:scale-[0.98] disabled:opacity-50"
            >
              {actionLoading ? <Loader2 size={16} className="animate-spin" /> : <Check size={17} />}
              Accept & Complete
            </button>
          </div>
        </ModalShell>
      )}

      {/* =====================================================
          MEDIA VIEWER
      ===================================================== */}

      {selectedMedia && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#12102b]/90 p-4 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setSelectedMedia(null)}
            aria-label="Close viewer"
            className="absolute right-4 top-[calc(1rem+env(safe-area-inset-top))] flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <X size={20} />
          </button>

          <div className="flex max-h-[90vh] w-full max-w-5xl flex-col items-center">
            {selectedMedia.type === "video" ? (
              <video
                src={selectedMedia.url}
                controls
                autoPlay
                className="max-h-[78vh] max-w-full rounded-2xl shadow-2xl"
              />
            ) : (
              <img
                src={selectedMedia.url}
                alt={selectedMedia.name}
                className="max-h-[78vh] max-w-full rounded-2xl object-contain shadow-2xl"
              />
            )}

            <div className="mt-4 flex items-center gap-3">
              <p className="max-w-[60vw] truncate text-sm font-semibold text-white">
                {selectedMedia.name}
              </p>

              {!selectedMedia.url.includes("/api/complaints/evidence/") && <a
                href={selectedMedia.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20"
              >
                <ExternalLink size={14} />
                Open
              </a>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =========================================================
// SECTION COMPONENT
// =========================================================

function Section({ title, icon: Icon, chip = "bg-violet-100 text-violet-600", children }) {
  return (
    <section className={`${CARD} p-4 sm:p-5`}>
      <div className="mb-4 flex items-center gap-2.5">
        <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${chip}`}>
          <Icon size={16} />
        </div>

        <h2 className="text-[15px] font-bold">{title}</h2>
      </div>

      {children}
    </section>
  );
}

// =========================================================
// INFO COMPONENT
// =========================================================

function Info({ label, value, multiline = false }) {
  return (
    <div className="mb-0 min-w-0 last:mb-0">
      <p className="mb-0.5 text-[11px] font-semibold text-[#8b8aa5]">{label}</p>

      <p
        className={`break-words text-sm font-semibold text-[#2b2a4c] ${
          multiline ? "whitespace-pre-wrap leading-6" : ""
        }`}
      >
        {value || "—"}
      </p>
    </div>
  );
}

// =========================================================
// EVIDENCE BOX (Before / After)
// =========================================================

function EvidenceBox({
  title,
  subtitle,
  items,
  prefix,
  tone,
  emptyTitle,
  emptySub,
  onOpen,
}) {
  const emerald = tone === "emerald";

  return (
    <div className={`rounded-2xl p-3.5 ${emerald ? "bg-emerald-50/60" : "bg-[#f3f1f9]"}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-extrabold">{title}</p>

          <p className="mt-0.5 text-[11px] text-[#8b8aa5]">{subtitle}</p>
        </div>

        <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#6b6a88] shadow-sm">
          {items.length} {items.length === 1 ? "file" : "files"}
        </span>
      </div>

      {items.length > 0 ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-3">
          {items.map((media, index) => {
            const url = getMediaUrl(media);
            const type = getMediaType(media);
            const name = getMediaName(media, index);

            if (!url) {
              return (
                <div
                  key={`${prefix}-${index}`}
                  className="flex aspect-square items-center justify-center rounded-xl bg-white p-2 text-center text-[10px] text-[#a9a8bd]"
                >
                  Evidence unavailable
                </div>
              );
            }

            return (
              <button
                key={`${prefix}-${url}-${index}`}
                type="button"
                onClick={() => onOpen({ url, type, name })}
                className="group relative aspect-square overflow-hidden rounded-xl bg-white active:scale-95"
              >
                {type === "video" ? (
                  <video
                    src={url}
                    muted
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={url}
                    alt={name}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                )}

                {type === "video" && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-full bg-white/90 ${
                        emerald ? "text-emerald-600" : "text-[#7438f0]"
                      }`}
                    >
                      <Video size={16} />
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#ddd6f0] bg-white p-6 text-center">
          {emerald ? (
            <Wrench size={24} className="mx-auto text-emerald-300" />
          ) : (
            <ImageIcon size={24} className="mx-auto text-[#cfc7e8]" />
          )}

          <p className="mt-2 text-xs font-semibold text-[#8b8aa5]">{emptyTitle}</p>

          {emptySub && <p className="mt-1 text-[11px] text-[#a9a8bd]">{emptySub}</p>}
        </div>
      )}
    </div>
  );
}

// =========================================================
// ACTION ERROR
// =========================================================

function ActionError({ message }) {
  if (!message) return null;

  return (
    <div className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
      {message}
    </div>
  );
}

// =========================================================
// MODAL SHELL (bottom sheet on mobile)
// =========================================================

function ModalShell({ title, subtitle, icon: Icon, iconClass, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#12102b]/55 backdrop-blur-sm sm:items-center sm:p-4">
      <motion.div
        initial={{ opacity: 0, y: 60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 36 }}
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#e3dff0] sm:hidden" />

        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${iconClass}`}
            >
              <Icon size={20} />
            </div>

            <div className="min-w-0">
              <h3 className="font-bold">{title}</h3>

              <p className="mt-0.5 text-xs leading-5 text-[#8b8aa5]">{subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f3f1f9] text-[#6b6a88] active:scale-90"
          >
            <X size={17} />
          </button>
        </div>

        <div className="px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-2">{children}</div>
      </motion.div>
    </div>
  );
}
