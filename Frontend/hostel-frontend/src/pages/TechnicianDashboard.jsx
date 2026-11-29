import { signOut } from "../services/sessionActions";
import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import PushNotificationControl from "../components/PushNotificationControl";

import { getSocket } from "../services/socket";
import {
  Radar,
  Search,
  Clock,
  ChevronRight,
  Power,
  Briefcase,
  AlertOctagon,
  Wrench,
  ClipboardList,
  ShieldCheck,
  Settings,
  RefreshCw,
  X,
  MapPin,
  Phone,
  Building2,
  ArrowUpDown,
  Home,
  Timer,
  Flame,
  User,
} from "lucide-react";
import NotificationBell from "../components/NotificationBell";
import KaizenMark from "../components/KaizenMark";

/* =========================================================
   HELPERS  (logic unchanged)
========================================================= */

const timeAgo = (date) => {
  if (!date) return "";
  const diff = new Date() - new Date(date);
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  if (days > 0) return `${days}d ago`;
  if (hrs > 0) return `${hrs}h ago`;
  return `${mins}m ago`;
};

const isDisplaced = (complaint) => {
  const history = complaint.technicianHistory;
  if (!Array.isArray(history) || history.length === 0) return false;
  const last = history[history.length - 1];
  const myTechMasterId = sessionStorage.getItem("techMasterId");
  const myName = sessionStorage.getItem("name");
  if (last.assignedByRole === "Admin") {
    if (myTechMasterId && last.technicianId) {
      return String(last.technicianId) !== String(myTechMasterId);
    }
    return last.technicianName !== myName;
  }
  return false;
};

/* Presentation only: colours tuned for the light theme */
const priorityConfig = {
  High: { color: "#ef4444", bg: "#fee2e2", text: "#b91c1c", label: "CRITICAL" },
  Medium: { color: "#f59e0b", bg: "#fef3c7", text: "#b45309", label: "MEDIUM" },
  Low: { color: "#22c55e", bg: "#dcfce7", text: "#15803d", label: "LOW" },
};

const statusConfig = {
  Pending: { color: "#b45309", bg: "#fef3c7", dot: "#f59e0b", label: "PENDING" },
  "HOD Forwarded": { color: "#6d28d9", bg: "#ede9fe", dot: "#8b5cf6", label: "HOD FORWARDED" },
  Verified: { color: "#1d4ed8", bg: "#dbeafe", dot: "#3b82f6", label: "VERIFIED" },
  "Ready for Assignment": { color: "#0e7490", bg: "#cffafe", dot: "#06b6d4", label: "READY" },
  Assigned: { color: "#b45309", bg: "#fef3c7", dot: "#f59e0b", label: "ASSIGNED" },
  Accepted: { color: "#c2410c", bg: "#ffedd5", dot: "#fb923c", label: "ACCEPTED" },
  "In Progress": { color: "#0369a1", bg: "#e0f2fe", dot: "#0ea5e9", label: "IN PROGRESS" },
  "Resolution Submitted": { color: "#7e22ce", bg: "#f3e8ff", dot: "#a855f7", label: "RESOLUTION SUBMITTED" },
  "Admin Verification": { color: "#4338ca", bg: "#e0e7ff", dot: "#6366f1", label: "ADMIN VERIFICATION" },
  Completed: { color: "#15803d", bg: "#dcfce7", dot: "#22c55e", label: "COMPLETED" },
  Closed: { color: "#047857", bg: "#d1fae5", dot: "#10b981", label: "CLOSED" },
  Resolved: { color: "#15803d", bg: "#dcfce7", dot: "#22c55e", label: "RESOLVED" },
  "Returned to HOD": { color: "#c2410c", bg: "#ffedd5", dot: "#f97316", label: "RETURNED" },
  "Resolution Rejected": { color: "#b91c1c", bg: "#fee2e2", dot: "#ef4444", label: "RESOLUTION REJECTED" },
  Cancelled: { color: "#4b5563", bg: "#f3f4f6", dot: "#6b7280", label: "CANCELLED" },
};

const TERMINAL_STATUSES = ["Completed", "Closed", "Cancelled"];

const STATUS_FILTERS = [
  "All",
  "Assigned",
  "Accepted",
  "In Progress",
  "Resolution Rejected",
  "Resolution Submitted",
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "deadline", label: "Deadline soonest" },
  { value: "priority", label: "Urgent first" },
];

const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1 };

const getDeadlineValue = (complaint) =>
  complaint?.technicianExpectedResolutionAt || complaint?.deadline;

const getRoomLabel = (complaint) =>
  complaint?.location?.roomNumber ||
  complaint?.location?.roomName ||
  complaint?.location?.area ||
  "—";

/* ── animations ── */
const stagger = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06, delayChildren: 0.03 } },
};
const slideUp = {
  hidden: { y: 16, opacity: 0 },
  visible: { y: 0, opacity: 1, transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] } },
};

/* =========================================================
   WRENCH TRACK  (presentation only)
   Maps the ticket status to one of five steps.
========================================================= */

const STEPS = ["Assigned", "Accepted", "Working", "Submit", "Verified"];

const stepIndex = (status) => {
  switch (status) {
    case "Assigned":
      return 0;
    case "Accepted":
      return 1;
    case "In Progress":
    case "Resolution Rejected":
      return 2;
    case "Resolution Submitted":
    case "Admin Verification":
      return 3;
    case "Completed":
    case "Closed":
    case "Resolved":
      return 4;
    default:
      return -1;
  }
};

function JobTrack({ status }) {
  const idx = stepIndex(status);
  if (idx < 0) return null;

  const rejected = status === "Resolution Rejected";
  const accent = rejected ? "#ef4444" : idx === 4 ? "#22c55e" : "#0e8f9a";
  const last = STEPS.length - 1;
  const pct = (idx / last) * 100;

  return (
    <div className="mt-3" role="img" aria-label={`Progress: ${STEPS[idx]}`}>
      <div className="relative mx-3.5 h-7">
        <div className="absolute left-0 right-0 top-[12px] h-[3px] rounded-full bg-slate-200" />
        <div
          className="absolute left-0 top-[12px] h-[3px] rounded-full"
          style={{ width: `${pct}%`, background: accent, transition: "width .6s ease" }}
        />
        {STEPS.map((step, i) => (
          <span
            key={step}
            className="absolute top-[7px] h-[13px] w-[13px] -translate-x-1/2 rounded-full border-2"
            style={{
              left: `${(i / last) * 100}%`,
              borderColor: i <= idx ? accent : "#dbe6ea",
              background: i <= idx ? accent : "#fff",
            }}
          />
        ))}
        <span
          className="absolute top-0 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full bg-white"
          style={{
            left: `${pct}%`,
            color: accent,
            boxShadow: `0 0 0 2px ${accent}, 0 6px 12px -6px ${accent}`,
            transition: "left .6s ease",
          }}
        >
          <Wrench size={13} className="tk-wob" />
        </span>
      </div>

      <div className="relative mx-3.5 mt-0.5 h-3">
        {STEPS.map((step, i) => (
          <span
            key={step}
            className="absolute whitespace-nowrap text-[8.5px] font-semibold"
            style={{
              color: i === idx ? accent : "#94a3b8",
              fontWeight: i === idx ? 800 : 600,
              ...(i === 0
                ? { left: 0 }
                : i === last
                ? { right: 0 }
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

/* ══════════════════════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════════════════════ */
function TechnicianDashboard() {
  const department = sessionStorage.getItem("department") || "General";
  const techName = sessionStorage.getItem("name") || "Technician";
  const phone = sessionStorage.getItem("phone") || null;
  const reduce = useReducedMotion();

  const [complaints, setComplaints] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [activeTab, setActiveTab] = useState("mine");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  /* Tickets that just changed through a live update (highlight only) */
  const [freshIds, setFreshIds] = useState({});
  // Live display clock only. The actual deadline remains saved in MongoDB.
  const [clockNow, setClockNow] = useState(Date.now());

  useEffect(() => {
    const timerId = setInterval(() => {
      setClockNow(Date.now());
    }, 1000);

    return () => clearInterval(timerId);
  }, []);

  /* Same light page and font as the other dashboards. Restored on leave. */
  useEffect(() => {
    const root = document.documentElement;
    const prevScheme = root.style.colorScheme;
    const prevBg = root.style.backgroundColor;
    root.style.colorScheme = "light";
    root.style.backgroundColor = "#eef7f8";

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

  /* Escape closes the popups */
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") {
        setIsProfileOpen(false);
        setShowLogoutConfirm(false);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const navigate = useNavigate();

  const handleLogout = async () => {
    if (await signOut()) navigate("/login", { replace: true });
  };

  const fetchComplaints = async () => {
    try {
      const res = await api.get("/complaints/technician");
      const data = Array.isArray(res.data) ? res.data : [];
      setComplaints(data);
      sessionStorage.setItem("tech_complaints_cache", JSON.stringify(data));
    } catch { /* Keep the last loaded tickets during a network interruption. */ }
  };

  const fetchAll = async () => {
    await fetchComplaints();
    setLoading(false);
  };

  const refresh = async () => {
    setRefreshing(true);
    await fetchComplaints();
    setRefreshing(false);
  };

  useEffect(() => {
    // Show cached data instantly while fresh data loads in background
    const cached = sessionStorage.getItem("tech_complaints_cache");
    if (cached) {
      try {
        setComplaints(JSON.parse(cached));
        setLoading(false); // cached = no skeleton needed
      } catch { sessionStorage.removeItem("tech_complaints_cache"); }
    }
    fetchAll();
  }, []);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    /* Highlight a ticket for a few seconds after a live update */
    const markFresh = (id) => {
      if (!id) return;

      setFreshIds((previous) => ({ ...previous, [id]: true }));

      setTimeout(() => {
        setFreshIds((previous) => {
          const next = { ...previous };
          delete next[id];
          return next;
        });
      }, 6000);
    };

    const onUpdate = (ticket) => {
      markFresh(ticket?._id);
      void fetchComplaints();
    };
    const events = ["complaintUpdated", "ticketAssigned", "ticketReopened", "newComplaint"];
    events.forEach(event => socket.on(event, onUpdate));
    return () => events.forEach(event => socket.off(event, onUpdate));
  }, []);

  const isOverdue = (complaint) => {
    const deadline = getDeadlineValue(complaint);
    if (!deadline) return false;
    if (TERMINAL_STATUSES.includes(complaint.status)) return false;
    return new Date(deadline).getTime() < Date.now();
  };

  const stats = {
    total: complaints.length,
    assigned: complaints.filter((c) =>
      ["Assigned", "Accepted"].includes(c.status)
    ).length,
    inProgress: complaints.filter((c) => c.status === "In Progress").length,
    awaitingVerification: complaints.filter((c) =>
      ["Resolution Submitted", "Admin Verification"].includes(c.status)
    ).length,
    urgent: complaints.filter((c) => c.priority === "High").length,
  };

  const overdueCount = complaints.filter(isOverdue).length;

  const statusCounts = useMemo(() => {
    const counts = {};
    complaints.forEach((c) => {
      counts[c.status] = (counts[c.status] || 0) + 1;
    });
    return counts;
  }, [complaints]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    const matching = complaints.filter((c) => {
      const loc = c.location || {};
      const searchable = [
        c.complaintText,
        c.roomNumber,
        c.title,
        c.ticketNumber,
        loc.floor,
        loc.area,
        loc.roomName,
        loc.roomNumber,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        (statusFilter === "All" || c.status === statusFilter) &&
        (!query || searchable.includes(query))
      );
    });

    const created = (c) => new Date(c.createdAt || 0).getTime();

    const deadlineTime = (c) => {
      const value = getDeadlineValue(c);
      const time = value ? new Date(value).getTime() : NaN;
      if (Number.isNaN(time) || TERMINAL_STATUSES.includes(c.status)) {
        return Number.POSITIVE_INFINITY;
      }
      return time;
    };

    return [...matching].sort((a, b) => {
      if (sortBy === "deadline") {
        const da = deadlineTime(a);
        const db = deadlineTime(b);
        if (da !== db) return da < db ? -1 : 1;
        return created(b) - created(a);
      }

      if (sortBy === "priority") {
        const difference =
          (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
        return difference || created(b) - created(a);
      }

      return created(b) - created(a);
    });
  }, [complaints, search, statusFilter, sortBy]);

  /* The active job with the soonest deadline */
  const nextDue = useMemo(() => {
    let best = null;
    let bestTime = Number.POSITIVE_INFINITY;

    complaints.forEach((c) => {
      if (TERMINAL_STATUSES.includes(c.status)) return;
      const value = getDeadlineValue(c);
      const time = value ? new Date(value).getTime() : NaN;
      if (!Number.isNaN(time) && time < bestTime) {
        best = c;
        bestTime = time;
      }
    });

    return best;
  }, [complaints]);

  const hasActiveFilters = search.trim() !== "" || statusFilter !== "All";

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("All");
  };

  const formatDeadline = (deadline) => {
    if (!deadline) return null;
    const d = new Date(deadline);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString([], {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatRemaining = (complaint) => {
    const deadline = getDeadlineValue(complaint);

    if (!deadline) return null;

    const deadlineMs = new Date(deadline).getTime();

    if (Number.isNaN(deadlineMs)) return null;

    if (TERMINAL_STATUSES.includes(complaint.status)) {
      return "TIMER STOPPED";
    }

    const difference = deadlineMs - clockNow;
    const totalSeconds = Math.floor(Math.abs(difference) / 1000);

    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const duration =
      `${days > 0 ? `${days}d ` : ""}` +
      `${String(hours).padStart(2, "0")}:` +
      `${String(minutes).padStart(2, "0")}:` +
      `${String(seconds).padStart(2, "0")}`;

    return difference < 0
      ? `OVERDUE BY ${duration.trim()}`
      : `TIME LEFT ${duration.trim()}`;
  };

  const scrollToList = () => {
    document
      .getElementById("tk-job-list")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /* =========================================================
     UI
  ========================================================= */

  const statTiles = [
    { label: "Total jobs", value: stats.total, icon: ClipboardList, chip: "bg-teal-100 text-teal-700", tone: "text-teal-700" },
    { label: "Assigned", value: stats.assigned, icon: Wrench, chip: "bg-amber-100 text-amber-600", tone: "text-amber-600" },
    { label: "In progress", value: stats.inProgress, icon: Clock, chip: "bg-sky-100 text-sky-600", tone: "text-sky-600" },
    { label: "Await verify", value: stats.awaitingVerification, icon: ShieldCheck, chip: "bg-violet-100 text-violet-600", tone: "text-violet-600" },
  ];

  const nextDueOverdue = nextDue ? isOverdue(nextDue) : false;

  const nextDueCard = nextDue ? (
    <button
      type="button"
      onClick={() => navigate(`/technician/complaint/${nextDue._id}`)}
      className={`group flex w-full items-center gap-3 rounded-[20px] border p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
        nextDueOverdue
          ? "border-red-200 bg-red-50"
          : "border-teal-200 bg-white hover:border-teal-300"
      }`}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
          nextDueOverdue ? "bg-red-100 text-red-600" : "bg-teal-50 text-teal-600"
        }`}
      >
        <Timer size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">
          Next deadline
        </span>
        <span className="mt-0.5 block truncate text-[13px] font-bold text-slate-800">
          Room {getRoomLabel(nextDue)}
          {nextDue.complaintText ? ` · ${nextDue.complaintText}` : ""}
        </span>
        <span
          className={`mt-0.5 block text-[12px] font-extrabold tabular-nums ${
            nextDueOverdue ? "text-red-600" : "text-teal-700"
          }`}
        >
          {formatRemaining(nextDue)}
        </span>
      </span>
      <ChevronRight
        size={17}
        className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-500"
      />
    </button>
  ) : null;

  return (
    <>
      <style>{`
        @keyframes tkWob { 0%,100%{transform:rotate(-16deg)} 50%{transform:rotate(16deg)} }
        @keyframes tkSkel { 0%,100%{opacity:.55} 50%{opacity:1} }
        @keyframes tkBlink { 0%,100%{opacity:1} 50%{opacity:.55} }
        @keyframes tkFresh { 0%{box-shadow:0 0 0 0 rgba(20,184,166,.55)} 70%{box-shadow:0 0 0 10px rgba(20,184,166,0)} 100%{box-shadow:0 0 0 0 rgba(20,184,166,0)} }
        .tk-wob { animation: tkWob 2.8s ease-in-out infinite; }
        .tk-skel { animation: tkSkel 1.4s ease-in-out infinite; }
        .tk-blink { animation: tkBlink 1.6s ease-in-out infinite; }
        .tk-fresh { border-color:#14b8a6 !important; animation: tkFresh 1.6s ease-out 3; }
        .tk-ns { scrollbar-width: none; -ms-overflow-style: none; }
        .tk-ns::-webkit-scrollbar { display: none; }
        @media (prefers-reduced-motion: reduce) { .tk-wob, .tk-skel, .tk-blink, .tk-fresh { animation: none; } }
      `}</style>

      <div
        className="min-h-[100dvh] overflow-x-hidden bg-[#eef7f8] text-slate-900 antialiased"
        style={{
          colorScheme: "light",
          fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
        }}
      >
        {/* ══ HEADER ══ */}
        <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur">
          <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-2 px-3 sm:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <KaizenMark variant="tile" className="kaizen-dashboard-mark h-10 w-10 shrink-0" />
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[15px] font-black tracking-[0.16em] text-[#153c2e]">
                  KAIZEN
                </p>
                <p className="truncate text-[10.5px] font-semibold text-slate-500">
                  Technician Portal
                  <span className="hidden md:inline"> · IIET Maintenance System</span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">


              <button
                type="button"
                onClick={() => navigate("/technician/radar")}
                aria-label="Open radar"
                title="Radar"
                className="hidden h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-teal-300 hover:text-teal-600 sm:flex"
              >
                <Radar size={16} />
              </button>

              <button
                type="button"
                onClick={() => navigate("/technician/settings")}
                aria-label="Open settings"
                title="Settings"
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 sm:flex"
              >
                <Settings size={16} />
              </button>

              <div className="hidden sm:block">
                <PushNotificationControl />
              </div>

              <NotificationBell complaints={complaints} />

              <button
                type="button"
                onClick={() => setIsProfileOpen(true)}
                aria-label="Open profile"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#1fbfc4] to-[#0b7f8c] text-sm font-extrabold text-white shadow-sm transition active:scale-95"
              >
                {techName.charAt(0).toUpperCase()}
              </button>
            </div>
          </div>
        </header>

        {/* ══ MAIN ══ */}
        <motion.main
          initial={reduce ? false : "hidden"}
          animate="visible"
          variants={stagger}
          className="mx-auto w-full max-w-[1120px] px-3 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-5 sm:pb-12 sm:pt-5"
        >
          {/* ── hero ── */}
          <motion.section
            variants={slideUp}
            className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#1fbfc4] via-[#0e8f9a] to-[#0b6f7c] p-4 text-white shadow-[0_18px_40px_-22px_rgba(11,127,140,0.85)] sm:p-6"
          >
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <div className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10" />
              <div className="absolute right-20 top-10 h-16 w-16 rounded-full bg-amber-300/30" />
              <div className="absolute -bottom-14 -left-10 h-40 w-40 rounded-full bg-cyan-200/15" />
            </div>

            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10.5px] font-bold backdrop-blur">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  On duty
                </p>
                <h1 className="mt-2.5 break-words text-[26px] font-extrabold leading-tight tracking-tight sm:text-4xl">
                  Hi, {techName.split(" ")[0]}
                </h1>
                <p className="mt-1 flex items-center gap-1.5 text-[12px] font-medium text-white/85">
                  <Building2 size={13} className="shrink-0" />
                  <span className="truncate">Department · {department}</span>
                </p>
              </div>

              <div className="shrink-0 rounded-2xl bg-white/15 px-4 py-2.5 text-center ring-1 ring-white/25 backdrop-blur">
                <p className="text-[30px] font-extrabold leading-none tabular-nums sm:text-4xl">
                  {stats.total}
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-white/80">
                  jobs
                </p>
              </div>
            </div>

            {(stats.urgent > 0 || overdueCount > 0) && (
              <div className="relative mt-3 flex flex-wrap gap-1.5">
                {stats.urgent > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-rose-600 shadow-sm">
                    <Flame size={12} />
                    {stats.urgent} urgent
                  </span>
                )}
                {overdueCount > 0 && (
                  <span className="tk-blink inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-[11px] font-extrabold text-white shadow-sm">
                    <Clock size={12} />
                    {overdueCount} overdue
                  </span>
                )}
              </div>
            )}

            <div className="relative mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
              {statTiles.map(({ label, value, icon: Icon, chip, tone }) => (
                <div
                  key={label}
                  className="flex items-center gap-2.5 rounded-2xl bg-white p-2.5 shadow-sm sm:p-3"
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${chip}`}
                  >
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0">
                    <span
                      className={`block text-[22px] font-extrabold leading-none tabular-nums ${tone}`}
                    >
                      {String(value).padStart(2, "0")}
                    </span>
                    <span className="mt-1 block truncate text-[10.5px] font-semibold text-slate-500">
                      {label}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </motion.section>

          {/* ── two columns on PC ── */}
          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            {/* LEFT: jobs */}
            <div className="min-w-0 space-y-3">
              {/* overdue alert */}
              {overdueCount > 0 && (
                <motion.button
                  variants={slideUp}
                  type="button"
                  onClick={() => {
                    setSortBy("deadline");
                    setStatusFilter("All");
                    scrollToList();
                  }}
                  className="tk-blink flex w-full items-center gap-3 rounded-[20px] border border-red-200 bg-red-50 p-3 text-left transition hover:bg-red-100"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
                    <Clock size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-extrabold text-red-700">
                      {overdueCount} {overdueCount === 1 ? "job is" : "jobs are"} past the deadline
                    </span>
                    <span className="block text-[11px] font-semibold text-red-600/90">
                      Tap to sort by deadline
                    </span>
                  </span>
                  <ChevronRight size={17} className="shrink-0 text-red-400" />
                </motion.button>
              )}

              {/* next deadline (phone and tablet) */}
              {nextDueCard && <div className="lg:hidden">{nextDueCard}</div>}

              {/* list header */}
              <motion.div
                variants={slideUp}
                id="tk-job-list"
                className="flex scroll-mt-20 items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => setActiveTab("mine")}
                  className="flex items-center gap-2 text-left"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#1fbfc4] to-[#0b7f8c] text-white shadow-sm">
                    <Briefcase size={15} />
                  </span>
                  <span className="text-[16px] font-extrabold tracking-tight">
                    My assigned tickets
                  </span>
                  {complaints.length > 0 && (
                    <span className="rounded-full bg-teal-600 px-2 py-[1px] text-[10.5px] font-bold text-white">
                      {complaints.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={refresh}
                  disabled={refreshing}
                  aria-label="Refresh jobs"
                  title="Refresh"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-teal-300 hover:text-teal-600 disabled:opacity-60"
                >
                  <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
                </button>
              </motion.div>

              <AnimatePresence mode="wait">
                {activeTab === "mine" && (
                  <motion.div
                    key="mine"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.2 }}
                  >
                    {/* search + sort */}
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <div className="relative min-w-0 flex-1">
                        <Search
                          size={15}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          placeholder="Search ticket, location or description..."
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-10 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400 focus:ring-4 focus:ring-teal-500/10"
                        />
                        {search && (
                          <button
                            type="button"
                            onClick={() => setSearch("")}
                            aria-label="Clear search"
                            className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>

                      <div className="relative sm:w-[170px]">
                        <ArrowUpDown
                          size={14}
                          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <select
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value)}
                          aria-label="Sort jobs"
                          className="h-12 w-full cursor-pointer appearance-none rounded-2xl border border-slate-200 bg-white pl-9 pr-8 text-[12.5px] font-bold text-slate-700 outline-none transition focus:border-teal-400 focus:ring-4 focus:ring-teal-500/10"
                        >
                          {SORT_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        <ChevronRight
                          size={13}
                          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-slate-400"
                        />
                      </div>
                    </div>

                    {/* status filters */}
                    <div className="tk-ns -mx-3 mt-2.5 flex gap-2 overflow-x-auto px-3 pb-1 sm:-mx-5 sm:px-5 lg:mx-0 lg:px-0">
                      {STATUS_FILTERS.map((f) => {
                        const count =
                          f === "All" ? complaints.length : statusCounts[f] || 0;
                        const active = statusFilter === f;

                        return (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setStatusFilter(f)}
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition ${
                              active
                                ? "border-teal-600 bg-teal-600 text-white shadow-sm shadow-teal-700/25"
                                : "border-slate-200 bg-white text-slate-500 hover:border-teal-300 hover:text-teal-600"
                            }`}
                          >
                            {f}
                            {count > 0 && (
                              <span
                                className={`rounded-full px-1.5 py-[1px] text-[9.5px] font-extrabold ${
                                  active
                                    ? "bg-white/25 text-white"
                                    : "bg-slate-100 text-slate-500"
                                }`}
                              >
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 px-1 text-[11px] font-semibold text-slate-400">
                      <span>
                        {filtered.length} {filtered.length === 1 ? "result" : "results"}
                      </span>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={clearFilters}
                          className="rounded-full px-2.5 py-1 font-bold text-teal-700 transition hover:bg-teal-50"
                        >
                          Clear filters
                        </button>
                      )}
                    </div>

                    {/* skeleton */}
                    {loading && (
                      <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                        {[...Array(4)].map((_, i) => (
                          <div
                            key={i}
                            className="tk-skel rounded-[22px] border border-slate-200 bg-white p-4"
                            style={{ animationDelay: `${i * 0.1}s` }}
                          >
                            <div className="flex gap-3">
                              <div className="h-12 w-12 rounded-2xl bg-slate-100" />
                              <div className="flex-1 space-y-2">
                                <div className="h-3 w-24 rounded bg-slate-100" />
                                <div className="h-3.5 w-4/5 rounded bg-slate-100" />
                              </div>
                            </div>
                            <div className="mt-4 h-7 rounded-full bg-slate-100" />
                          </div>
                        ))}
                      </div>
                    )}

                    {/* job cards */}
                    {!loading && (
                      <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                        <AnimatePresence mode="popLayout">
                          {filtered.map((c, idx) => {
                            const displaced = isDisplaced(c);
                            const pConfig = priorityConfig[c.priority] || priorityConfig.Low;
                            const sConfig = statusConfig[c.status] || {
                              color: "#475569",
                              bg: "#f1f5f9",
                              dot: "#94a3b8",
                            };
                            const overdue = isOverdue(c);
                            const deadlineValue = getDeadlineValue(c);
                            const remaining = deadlineValue ? formatRemaining(c) : null;
                            const roomLabel = getRoomLabel(c);
                            const placeText = [c.location?.floor, c.location?.area]
                              .filter(Boolean)
                              .join(" · ");

                            return (
                              <motion.div
                                key={c._id}
                                layout
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.97 }}
                                transition={{ delay: Math.min(idx, 8) * 0.03, duration: 0.3 }}
                              >
                                <button
                                  type="button"
                                  onClick={() => navigate(`/technician/complaint/${c._id}`)}
                                  className={`group relative block h-full w-full overflow-hidden rounded-[22px] border bg-white p-3.5 pl-4 text-left shadow-[0_10px_28px_-22px_rgba(14,70,80,0.55)] transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-[0_16px_34px_-18px_rgba(14,143,154,0.55)] sm:p-4 sm:pl-5 ${
                                    displaced ? "border-amber-200 opacity-70" : "border-slate-200"
                                  } ${freshIds[c._id] ? "tk-fresh" : ""}`}
                                >
                                  <span
                                    className="absolute inset-y-0 left-0 w-1.5"
                                    style={{
                                      background: pConfig.color,
                                      opacity: c.priority === "High" ? 1 : 0.55,
                                    }}
                                  />

                                  <div className="flex items-start gap-3">
                                    <div
                                      className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl ${
                                        c.priority === "High"
                                          ? "bg-rose-50 text-rose-700"
                                          : "bg-teal-50 text-teal-700"
                                      }`}
                                    >
                                      <span className="text-[8px] font-bold opacity-60">ROOM</span>
                                      <span
                                        title={String(roomLabel)}
                                        className="max-w-[48px] break-words text-center text-[12px] font-extrabold leading-tight tabular-nums"
                                      >
                                        {roomLabel}
                                      </span>
                                    </div>

                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span
                                          className="inline-flex items-center gap-1.5 rounded-full px-2 py-[3px] text-[9.5px] font-extrabold tracking-wide"
                                          style={{ background: sConfig.bg, color: sConfig.color }}
                                        >
                                          <span
                                            className="h-1.5 w-1.5 rounded-full"
                                            style={{ background: sConfig.dot }}
                                          />
                                          {sConfig.label || c.status.toUpperCase()}
                                        </span>

                                        {c.priority === "High" && (
                                          <span
                                            className="inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[9.5px] font-extrabold tracking-wide"
                                            style={{ background: pConfig.bg, color: pConfig.text }}
                                          >
                                            <AlertOctagon size={9} />
                                            CRITICAL
                                          </span>
                                        )}

                                        {overdue && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-[3px] text-[9.5px] font-extrabold tracking-wide text-white">
                                            <Clock size={9} />
                                            SLA OVERDUE
                                          </span>
                                        )}

                                        {displaced && (
                                          <span className="rounded-full bg-amber-100 px-2 py-[3px] text-[9.5px] font-extrabold tracking-wide text-amber-700">
                                            REASSIGNED
                                          </span>
                                        )}
                                      </div>

                                      <p
                                        title={c.complaintText}
                                        className="mt-1.5 line-clamp-3 break-words text-[13px] font-bold leading-snug text-slate-800"
                                      >
                                        {c.complaintText}
                                      </p>

                                      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] font-semibold text-slate-400">
                                        <span className="flex items-center gap-1">
                                          <Clock size={10} />
                                          {timeAgo(c.createdAt)}
                                        </span>
                                        {c.ticketNumber && (
                                          <span className="font-mono text-slate-500">
                                            {c.ticketNumber}
                                          </span>
                                        )}
                                        {placeText && (
                                          <span className="flex min-w-0 items-center gap-1">
                                            <MapPin size={10} className="shrink-0" />
                                            <span className="truncate">{placeText}</span>
                                          </span>
                                        )}
                                      </p>
                                    </div>

                                    <ChevronRight
                                      size={17}
                                      className="mt-1 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-500"
                                    />
                                  </div>

                                  {deadlineValue && (
                                    <div
                                      className={`mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl px-3 py-2 ${
                                        overdue ? "bg-red-50" : "bg-teal-50/70"
                                      }`}
                                    >
                                      <span className="min-w-0 text-[10px] font-semibold text-slate-500">
                                        Deadline · {formatDeadline(deadlineValue)}
                                      </span>
                                      <span
                                        className={`break-words text-[10px] font-extrabold tabular-nums sm:text-[11px] ${
                                          overdue ? "text-red-600" : "text-teal-700"
                                        }`}
                                      >
                                        {remaining}
                                      </span>
                                    </div>
                                  )}

                                  <JobTrack status={c.status} />
                                </button>
                              </motion.div>
                            );
                          })}
                        </AnimatePresence>
                      </div>
                    )}

                    {/* empty */}
                    {!loading && filtered.length === 0 && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="mt-2 rounded-[22px] border border-dashed border-teal-200 bg-white px-6 py-12 text-center"
                      >
                        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-500">
                          <Briefcase size={24} />
                        </div>
                        <p className="text-[14px] font-extrabold text-slate-700">
                          {complaints.length === 0
                            ? "No jobs assigned yet"
                            : "No jobs match your search"}
                        </p>
                        <p className="mt-1 text-[12px] text-slate-500">
                          {complaints.length === 0
                            ? "New assignments will appear here and you will be notified."
                            : "Try another filter or search term."}
                        </p>
                        {complaints.length > 0 && hasActiveFilters && (
                          <button
                            type="button"
                            onClick={clearFilters}
                            className="mt-4 inline-flex h-9 items-center rounded-full bg-teal-600 px-5 text-[12px] font-bold text-white transition hover:bg-teal-700 active:scale-95"
                          >
                            Clear filters
                          </button>
                        )}
                      </motion.div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* RIGHT: PC sidebar */}
            <aside className="hidden min-w-0 space-y-3 lg:sticky lg:top-[88px] lg:block lg:self-start">
              {nextDueCard}

              <div className="rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  Quick actions
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => navigate("/technician/radar")}
                    className="flex flex-col items-center gap-1.5 rounded-2xl bg-teal-50 px-2 py-3 text-[12px] font-bold text-teal-800 transition hover:-translate-y-0.5 hover:bg-teal-100"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500 text-white">
                      <Radar size={17} />
                    </span>
                    Radar
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/technician/settings")}
                    className="flex flex-col items-center gap-1.5 rounded-2xl bg-sky-50 px-2 py-3 text-[12px] font-bold text-sky-800 transition hover:-translate-y-0.5 hover:bg-sky-100"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500 text-white">
                      <Settings size={17} />
                    </span>
                    Settings
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center gap-3 bg-gradient-to-br from-[#1fbfc4] to-[#0b7f8c] p-4 text-white">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-[20px] font-extrabold ring-2 ring-white/30">
                    {techName.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[10.5px] font-semibold text-white/80">
                      Technician · Verified
                    </span>
                    <span className="block truncate text-[16px] font-extrabold">
                      {techName}
                    </span>
                  </span>
                </div>
                <div className="divide-y divide-slate-100 text-[12px]">
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="flex items-center gap-1.5 font-semibold text-slate-400">
                      <Building2 size={13} /> Department
                    </span>
                    <span className="truncate font-bold text-slate-700">{department}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="flex items-center gap-1.5 font-semibold text-slate-400">
                      <Phone size={13} /> Mobile
                    </span>
                    <span
                      className={`truncate font-bold ${
                        phone ? "text-teal-700" : "text-slate-400"
                      }`}
                    >
                      {phone || "Not on record"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="flex items-center gap-1.5 font-semibold text-slate-400">
                      <User size={13} /> Status
                    </span>
                    <span className="font-bold text-emerald-600">On duty</span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </motion.main>

        {/* ══ MOBILE DOCK ══ */}
        <nav className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md sm:hidden">
          <div className="grid grid-cols-4 rounded-[26px] bg-white px-2 py-2 shadow-[0_12px_36px_-10px_rgba(11,127,140,0.5)]">
            {[
              {
                label: "Jobs",
                icon: Home,
                active: true,
                onClick: () => window.scrollTo({ top: 0, behavior: "smooth" }),
              },
              {
                label: "Radar",
                icon: Radar,
                onClick: () => navigate("/technician/radar"),
              },
              {
                label: "Settings",
                icon: Settings,
                onClick: () => navigate("/technician/settings"),
              },
              {
                label: "Profile",
                icon: User,
                onClick: () => setIsProfileOpen(true),
              },
            ].map(({ label, icon: Icon, onClick, active }) => (
              <button
                key={label}
                type="button"
                onClick={onClick}
                className="flex flex-col items-center gap-1 py-0.5 active:scale-95"
              >
                <span
                  className={`flex h-8 w-11 items-center justify-center rounded-xl ${
                    active ? "bg-teal-100 text-teal-700" : "text-slate-400"
                  }`}
                >
                  <Icon size={18} />
                </span>
                <span
                  className={`text-[10px] font-bold ${
                    active ? "text-teal-700" : "text-slate-400"
                  }`}
                >
                  {label}
                </span>
              </button>
            ))}
          </div>
        </nav>

        {/* ══ PROFILE POPUP ══ */}
        <AnimatePresence>
          {isProfileOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsProfileOpen(false)}
                className="fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-sm"
              />
              <div className="pointer-events-none fixed inset-0 z-[120] flex items-end justify-center sm:items-center sm:p-4">
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Profile"
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 40, opacity: 0 }}
                  transition={{ type: "spring", damping: 28, stiffness: 240 }}
                  className="pointer-events-auto max-h-[92dvh] w-full max-w-[460px] overflow-y-auto rounded-t-[28px] bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl sm:rounded-[28px]"
                >
                  <div className="flex items-center gap-4 bg-gradient-to-br from-[#1fbfc4] to-[#0b7f8c] px-6 py-6 text-white">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-[22px] font-extrabold ring-2 ring-white/30">
                      {techName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-white/80">
                        Technician · Verified
                      </p>
                      <p className="truncate text-[20px] font-extrabold tracking-tight">
                        {techName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsProfileOpen(false)}
                      aria-label="Close profile"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 transition hover:bg-white/30"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="px-5 pb-6 pt-4">
                    <div className="overflow-hidden rounded-2xl border border-slate-200">
                      {[
                        { label: "Department", value: department, color: "text-slate-800" },
                        {
                          label: "Mobile",
                          value: phone || "Not on record",
                          color: phone ? "text-teal-700" : "text-slate-400",
                        },
                        { label: "Status", value: "On duty", color: "text-emerald-600" },
                      ].map(({ label, value, color }, i, arr) => (
                        <div
                          key={label}
                          className={`flex items-center justify-between px-4 py-3.5 ${
                            i < arr.length - 1 ? "border-b border-slate-100" : ""
                          }`}
                        >
                          <span className="text-[12px] font-semibold text-slate-400">
                            {label}
                          </span>
                          <span className={`text-[13px] font-bold ${color}`}>{value}</span>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileOpen(false);
                        navigate("/technician/settings");
                      }}
                      className="mt-3 flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-[13px] font-bold text-slate-700 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
                    >
                      Settings
                      <Settings size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileOpen(false);
                        setShowLogoutConfirm(true);
                      }}
                      className="mt-3 flex w-full items-center justify-between rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-[13px] font-bold text-red-600 transition hover:bg-red-100"
                    >
                      End session
                      <Power size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsProfileOpen(false)}
                      className="mt-2.5 w-full rounded-2xl bg-slate-100 py-3.5 text-[13px] font-bold text-slate-500 transition hover:bg-slate-200"
                    >
                      Close
                    </button>
                  </div>
                </motion.div>
              </div>
            </>
          )}
        </AnimatePresence>

        {/* ══ END SESSION CONFIRMATION ══ */}
        <AnimatePresence>
          {showLogoutConfirm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[130] flex items-end justify-center bg-slate-900/55 p-3 backdrop-blur-sm sm:items-center sm:p-4"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setShowLogoutConfirm(false);
              }}
            >
              <motion.div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="tk-logout-title"
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 24, scale: 0.98 }}
                className="w-full max-w-sm rounded-[26px] bg-white p-5 shadow-2xl sm:p-6"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                  <Power size={21} />
                </div>
                <h2
                  id="tk-logout-title"
                  className="mt-4 text-[18px] font-extrabold text-slate-900"
                >
                  End your session?
                </h2>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-500">
                  You will need to sign in again to see your assigned jobs.
                </p>
                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setShowLogoutConfirm(false)}
                    className="h-11 rounded-full border border-slate-200 px-5 text-[12.5px] font-bold text-slate-600 transition hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="h-11 rounded-full bg-red-600 px-6 text-[12.5px] font-bold text-white shadow-md shadow-red-600/25 transition hover:bg-red-700 active:scale-95"
                  >
                    End session
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

export default TechnicianDashboard;
