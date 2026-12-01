import { signOut } from "../services/sessionActions";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import PushNotificationControl from "../components/PushNotificationControl";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Filter,
  FileDown,
  LayoutDashboard,
  Menu,
  RefreshCw,
  Search,
  ShieldCheck,
  Ticket,
  Users,
  Wrench,
  X,
  TrendingUp,
  Timer,
  ClipboardCheck,
  UserCheck,
  Inbox,
  Settings as SettingsIcon,
  LogOut,
  Flame,
} from "lucide-react";

import api from "../services/api";
import { preloadDashboardPage } from "../services/dashboardPageLoaders";
import { lastCompletedMonth, reportMonthLabel } from "../services/monthlyComplaintReport";
import { getSocket } from "../services/socket";
import BrandBar from "../components/BrandBar";
import KaizenMark from "../components/KaizenMark";

/* =========================================================
   STATUS CONFIG  (unchanged keys — used by the status filter)
========================================================= */

const STATUS_CONFIG = {
  "HOD Review": { label: "HOD Review", dot: "#a855f7", bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200" },
  "Returned to HOD": { label: "Returned to HOD", dot: "#f97316", bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-200" },
  "Admin Review": { label: "Admin Review", dot: "#f59e0b", bg: "bg-amber-50", text: "text-amber-800", border: "border-amber-200" },
  Verified: { label: "Verified", dot: "#0ea5e9", bg: "bg-sky-50", text: "text-sky-700", border: "border-sky-200" },
  "Ready for Assignment": { label: "Ready for Assignment", dot: "#6366f1", bg: "bg-indigo-50", text: "text-indigo-700", border: "border-indigo-200" },
  Assigned: { label: "Assigned", dot: "#14b8a6", bg: "bg-teal-50", text: "text-teal-700", border: "border-teal-200" },
  Accepted: { label: "Accepted", dot: "#06b6d4", bg: "bg-cyan-50", text: "text-cyan-700", border: "border-cyan-200" },
  "In Progress": { label: "In Progress", dot: "#3b82f6", bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
  "Resolution Submitted": { label: "Resolution Submitted", dot: "#8b5cf6", bg: "bg-violet-50", text: "text-violet-700", border: "border-violet-200" },
  "Resolution Rejected": { label: "Resolution Rejected", dot: "#ef4444", bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" },
  Completed: { label: "Completed", dot: "#10b981", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
  Closed: { label: "Closed", dot: "#64748b", bg: "bg-slate-100", text: "text-slate-700", border: "border-slate-200" },
  Cancelled: { label: "Cancelled", dot: "#94a3b8", bg: "bg-slate-100", text: "text-slate-500", border: "border-slate-200" },
};

/* =========================================================
   PRIORITY CONFIG  (unchanged keys — used by the priority filter)
   `blink` = presentation only (CSS blink classes below)
========================================================= */

const PRIORITY_CONFIG = {
  Low: { bg: "bg-slate-100 text-slate-600", border: "border-slate-200", blink: "" },
  Medium: { bg: "bg-blue-50 text-blue-700", border: "border-blue-200", blink: "" },
  High: { bg: "bg-orange-500 text-white", border: "border-orange-500", blink: "" },
  Critical: { bg: "bg-rose-600 text-white", border: "border-rose-600", blink: "adm-blink-mid" },
};

const PRIORITY_RANK = { Critical: 4, High: 3, Medium: 2, Low: 1 };

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "priority", label: "Highest priority" },
  { value: "overdue", label: "Overdue first" },
];

/* Presentation-only: 3 distinct alert levels (3 different reds/oranges)
   eta  = technician ETA exceeded  -> deep red, fastest blink
   crit = Critical priority        -> rose red, fast blink
   high = High priority            -> orange, slower blink
   Every ticket card gets a light border so each one reads as its own item. */
const DEFAULT_TICKET_CARD = "border border-slate-200 bg-white";

const ALERT_TONE = {
  eta: { card: "border border-red-200 bg-red-50/50", bar: "bg-red-700 adm-blink-fast" },
  crit: { card: "border border-rose-200 bg-rose-50/50", bar: "bg-rose-500 adm-blink-mid" },
  high: { card: "border border-orange-200 bg-orange-50/50", bar: "bg-orange-500" },
};

/* =========================================================
   HELPERS
========================================================= */

const getTicketArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.complaints)) return data.complaints;
  if (Array.isArray(data?.tickets)) return data.tickets;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const formatDate = (date) => {
  if (!date) return "—";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getLocationText = (ticket) => {
  const location = ticket?.location;
  if (!location) return "Location not specified";
  const parts = [
    location.floor,
    location.area,
    location.roomName || location.roomNumber,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Location not specified";
};

const isTicketOverdue = (ticket) => {
  if (["Completed", "Closed", "Cancelled"].includes(ticket?.status)) {
    return false;
  }

  const deadline =
    ticket?.technicianExpectedResolutionAt || ticket?.slaDueAt;

  return Boolean(deadline) && new Date(deadline).getTime() < Date.now();
};

const getInitials = (name = "Administrator") => {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
};

/* Presentation-only: "Overdue by 3h 20m" text using the same deadline
   fields as isTicketOverdue. Returns "" when not overdue. */
const getOverdueText = (ticket) => {
  if (!isTicketOverdue(ticket)) return "";
  const deadline =
    ticket?.technicianExpectedResolutionAt || ticket?.slaDueAt;
  const diff = Date.now() - new Date(deadline).getTime();
  if (!Number.isFinite(diff) || diff <= 0) return "";
  const minutes = Math.floor(diff / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${Math.max(mins, 1)}m`;
};

/* Presentation-only: which alert level a ticket gets (eta > critical > high) */
const getAlertLevel = (ticket) => {
  if (isTicketOverdue(ticket)) return "eta";
  if (ticket?.priority === "Critical") return "crit";
  if (ticket?.priority === "High") return "high";
  return null;
};

const sortTickets = (list, sortBy) => {
  const time = (ticket) => new Date(ticket.createdAt || 0).getTime();
  const sorted = [...list];

  sorted.sort((a, b) => {
    if (sortBy === "oldest") return time(a) - time(b);

    if (sortBy === "priority") {
      const difference =
        (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
      return difference || time(b) - time(a);
    }

    if (sortBy === "overdue") {
      const difference =
        Number(isTicketOverdue(b)) - Number(isTicketOverdue(a));
      return difference || time(b) - time(a);
    }

    return time(b) - time(a);
  });

  return sorted;
};

/* Card surface shared by every panel */
const CARD =
  "rounded-[22px] bg-white shadow-[0_10px_26px_-14px_rgba(13,148,136,0.45)]";

/* =========================================================
   SMALL UI COMPONENTS
========================================================= */

function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG["Admin Review"];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${config.bg} ${config.text} ${config.border}`}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: config.dot }}
      />
      {config.label}
    </span>
  );
}

function PriorityBadge({ priority }) {
  const config = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.Medium;
  const isCritical = priority === "Critical";
  const isHigh = priority === "High";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-[1px] text-[9.5px] font-bold uppercase tracking-wider ${config.bg} ${config.border} ${config.blink}`}
    >
      {isCritical && <Flame size={10} />}
      {isHigh && <AlertTriangle size={10} />}
      {priority || "Medium"}
    </span>
  );
}

function SectionTitle({ icon: Icon, title, count, action, tone = "default" }) {
  const toneClass =
    tone === "danger"
      ? "bg-rose-600 text-white"
      : "bg-teal-100 text-teal-700";
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <div
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${toneClass}`}
        >
          <Icon size={14} />
        </div>
        <h2 className="truncate text-[14px] font-extrabold tracking-tight text-[#0f2f3a]">
          {title}
        </h2>
        {count !== undefined && (
          <span className="inline-flex items-center rounded-full bg-teal-600 px-2 py-[1px] text-[10px] font-bold text-white">
            {count}
          </span>
        )}
      </div>
      {action}
    </div>
  );
}

/* =========================================================
   MAIN COMPONENT
========================================================= */

export default function AdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState(null);
  const [escalationAlert, setEscalationAlert] = useState(null);
  const [adminAccess, setAdminAccess] = useState(null);
  const [accessLoading, setAccessLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");

  /* Tickets that just arrived or changed through a live update (highlight only) */
  const [freshIds, setFreshIds] = useState({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [openingPage, startNavigation] = useTransition();

  const openPage = (path) => {
    setMobileMenuOpen(false);
    if (path === location.pathname) return;
    startNavigation(() => navigate(path));
  };

  const ticketsVisible = adminAccess?.isInitialAdmin === true ||
    adminAccess?.permissions?.includes("tickets.view") === true;
  useEffect(() => {
    if (loading || accessLoading || !adminAccess || !window.requestIdleCallback) return;
    const idle = window.requestIdleCallback(() => {
      preloadDashboardPage("/admin/settings");
      if (ticketsVisible) preloadDashboardPage("/admin/complaints");
    });
    return () => window.cancelIdleCallback(idle);
  }, [accessLoading, adminAccess, loading, ticketsVisible]);

  const adminName = sessionStorage.getItem("name") || "Administrator";

  /* Presentation only: light color scheme. Restored on unmount. */
  useEffect(() => {
    const root = document.documentElement;
    const prevScheme = root.style.colorScheme;
    const prevBg = root.style.backgroundColor;
    root.style.colorScheme = "light";
    root.style.backgroundColor = "#e6f7f5";

    const prevOverflowHtml = root.style.overflowX;
    const prevOverflowBody = document.body.style.overflowX;
    root.style.overflowX = "hidden";
    document.body.style.overflowX = "hidden";

    return () => {
      root.style.colorScheme = prevScheme;
      root.style.backgroundColor = prevBg;

      root.style.overflowX = prevOverflowHtml;
      document.body.style.overflowX = prevOverflowBody;

    };
  }, []);

  /* Escape closes the escalation popup and the mobile menu */
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") {
        setEscalationAlert(null);
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* =======================================================
     FETCH
  ======================================================= */

  const fetchDashboard = async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");

      const [ticketsResponse, statsResponse] = await Promise.all([
        api.get("/complaints/admin/all"),
        api.get("/complaints/admin/stats"),
      ]);

      setTickets(getTicketArray(ticketsResponse.data));
      setStats(statsResponse.data || null);
    } catch (err) {
      console.error("Admin dashboard error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load administration dashboard."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  /* =======================================================
     LOAD CURRENT ADMIN ACCESS BEFORE LOADING DASHBOARD DATA
  ======================================================= */

  useEffect(() => {
    let cancelled = false;

    const loadAdminAccess = async () => {
      setAccessLoading(true);
      try {
        const response = await api.get("/admin/my-access");
        const access = response.data?.admin;
        if (!access || !Array.isArray(access.permissions)) {
          throw new Error("The server returned invalid administrator access information.");
        }
        if (!cancelled) setAdminAccess(access);
      } catch (err) {
        if (!cancelled) {
          setAdminAccess(null);
          setError(
            err.response?.data?.message ||
              "Unable to verify your administrator permissions."
          );
        }
      } finally {
        if (!cancelled) setAccessLoading(false);
      }
    };

    loadAdminAccess();
    return () => {
      cancelled = true;
    };
  }, []);

  /* =======================================================
     INITIAL LOAD — ONLY FETCH DATA THE DASHBOARD IS ALLOWED TO SHOW
  ======================================================= */

  useEffect(() => {
    if (accessLoading) return;

    if (!adminAccess) {
      setLoading(false);
      return;
    }

    const permissions = new Set(adminAccess.permissions);
    const canViewDashboard =
      adminAccess.isInitialAdmin === true || permissions.has("dashboard.view");
    const canViewTickets =
      adminAccess.isInitialAdmin === true || permissions.has("tickets.view");

    if (!canViewDashboard || !canViewTickets) {
      setError(
        !canViewDashboard
          ? "Your administrator account does not have dashboard viewing permission."
          : "Your administrator account does not have ticket viewing permission."
      );
      setLoading(false);
      return;
    }

    fetchDashboard();
  }, [accessLoading, adminAccess]);

  /* =======================================================
     SOCKET
  ======================================================= */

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

    const handleTicketEscalated = async (ticket) => {
      if (!ticket?._id) return;
      markFresh(ticket._id);
      void fetchDashboard(true);
      try {
        const { data } = await api.get("/complaints/" + ticket._id);
        setEscalationAlert({ ...data, escalationType: data.etaEscalated ? "ETA Exceeded" : "Assignment Delay" });
      } catch { /* The ticket may have been archived or access changed. */ }
    };

    const handleTicketUpdate = (ticket) => {
      markFresh(ticket?._id);
      void fetchDashboard(true);
    };
    const handleNewTicket = handleTicketUpdate;

    socket.on("newComplaint", handleNewTicket);
    socket.on("complaintUpdated", handleTicketUpdate);
    socket.on("ticketReopened", handleTicketUpdate);
    socket.on("ticketEscalated", handleTicketEscalated);

    return () => {
      socket.off("newComplaint", handleNewTicket);
      socket.off("complaintUpdated", handleTicketUpdate);
      socket.off("ticketReopened", handleTicketUpdate);
      socket.off("ticketEscalated", handleTicketEscalated);
    };
  }, []);

  /* =======================================================
     COUNTS
  ======================================================= */

  const calculated = useMemo(() => {
    const adminReview = tickets.filter(
      (ticket) => ticket.status === "Admin Review"
    ).length;

    const readyForAssignment = tickets.filter(
      (ticket) => ticket.status === "Ready for Assignment"
    ).length;

    const technicianActive = tickets.filter((ticket) =>
      ["Assigned", "Accepted", "In Progress"].includes(ticket.status)
    ).length;

    const resolutionVerification = tickets.filter(
      (ticket) => ticket.status === "Resolution Submitted"
    ).length;

    const completed = tickets.filter(
      (ticket) => ticket.status === "Completed"
    ).length;

    const critical = tickets.filter(
      (ticket) => ticket.priority === "Critical"
    ).length;

    const high = tickets.filter(
      (ticket) => ticket.priority === "High"
    ).length;

    const returned = tickets.filter(
      (ticket) => ticket.status === "Returned to HOD"
    ).length;

    const overdue = tickets.filter(isTicketOverdue).length;

    return {
      total: tickets.length,
      adminReview,
      readyForAssignment,
      technicianActive,
      resolutionVerification,
      completed,
      critical,
      high,
      returned,
      overdue,
    };
  }, [tickets]);

  /* =======================================================
     FILTER + SORT
  ======================================================= */

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();

    const matching = tickets.filter((ticket) => {
      if (statusFilter !== "All" && ticket.status !== statusFilter) {
        return false;
      }
      if (priorityFilter !== "All" && ticket.priority !== priorityFilter) {
        return false;
      }
      if (!query) return true;

      const searchableText = [
        ticket.ticketNumber,
        ticket.title,
        ticket.complaintText,
        ticket.category,
        ticket.subCategory,
        ticket.department,
        ticket.issueType,
        ticket.createdByName,
        ticket.technicianNameSnapshot,
        getLocationText(ticket),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(query);
    });

    return sortTickets(matching, sortBy);
  }, [tickets, search, statusFilter, priorityFilter, sortBy]);

  const hasActiveFilters =
    search.trim() !== "" ||
    statusFilter !== "All" ||
    priorityFilter !== "All";

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setPriorityFilter("All");
  };

  const needsAttention = useMemo(() => {
    return tickets
      .filter((ticket) => {
        const overdue =
          ticket.slaDueAt &&
          new Date(ticket.slaDueAt).getTime() < Date.now() &&
          !["Completed", "Closed", "Cancelled"].includes(ticket.status);

        return (
          [
            "Admin Review",
            "Resolution Submitted",
            "Returned to HOD",
            "Resolution Rejected",
          ].includes(ticket.status) ||
          ticket.priority === "Critical" ||
          Boolean(overdue)
        );
      })
      .sort((a, b) => {
        const score = (ticket) => {
          const overdue =
            ticket.slaDueAt &&
            new Date(ticket.slaDueAt).getTime() < Date.now() &&
            !["Completed", "Closed", "Cancelled"].includes(ticket.status);

          return (
            (ticket.priority === "Critical" ? 100 : 0) +
            (overdue ? 80 : 0) +
            (ticket.status === "Admin Review" ? 60 : 0) +
            (ticket.status === "Resolution Submitted" ? 50 : 0) +
            (ticket.status === "Returned to HOD" ? 40 : 0) +
            (ticket.status === "Resolution Rejected" ? 40 : 0)
          );
        };
        return score(b) - score(a);
      })
      .slice(0, 6);
  }, [tickets]);

  const recentTickets = filteredTickets.slice(0, 8);

  /* =======================================================
     NAVIGATION
  ======================================================= */

  const adminPermissions = new Set(adminAccess?.permissions || []);
  const isInitialAdmin = adminAccess?.isInitialAdmin === true;
  const canAccess = (permission) =>
    isInitialAdmin || adminPermissions.has(permission);

  const navigation = [
    {
      label: "Overview",
      icon: LayoutDashboard,
      path: "/admin",
      active: location.pathname === "/admin",
      visible: canAccess("dashboard.view") && canAccess("tickets.view"),
    },
    {
      label: "Tickets",
      icon: Ticket,
      path: "/admin/complaints",
      active: location.pathname.startsWith("/admin/complaints"),
      visible: canAccess("tickets.view"),
    },
    {
      label: "Technicians",
      icon: Wrench,
      path: "/admin/technicians",
      active: location.pathname.startsWith("/admin/technicians"),
      visible: canAccess("technicians.view"),
    },
    {
      label: "HODs",
      icon: Users,
      path: "/admin/hods",
      active: location.pathname.startsWith("/admin/hods"),
      visible: canAccess("hods.view"),
    },
    {
      label: "Administrator Management",
      icon: UserCheck,
      path: "/admin/administrators",
      active: location.pathname.startsWith("/admin/administrators"),
      visible: canAccess("admins.view"),
    },
    {
      label: "Settings",
      icon: SettingsIcon,
      path: "/admin/settings",
      active: location.pathname === "/admin/settings",
      visible: true,
    },
  ].filter((item) => item.visible);

  /* =======================================================
     LOGOUT
  ======================================================= */

  const handleLogout = async () => {
    if (await signOut()) navigate("/login", { replace: true });
  };

  /* =======================================================
     KPI DEFINITIONS (same values/data sources as before)
  ======================================================= */

  const kpis = [
    {
      label: "Total Tickets",
      value: stats?.total ?? calculated.total,
      icon: Inbox,
      tint: "bg-sky-50",
      iconWrap: "bg-sky-500 text-white",
    },
    {
      label: "Needs Review",
      value: stats?.adminReview ?? stats?.pending ?? calculated.adminReview,
      icon: ClipboardCheck,
      tint: "bg-amber-50",
      iconWrap: "bg-amber-500 text-white",
      highlight: true,
    },
    {
      label: "Ready to Assign",
      value: calculated.readyForAssignment,
      icon: UserCheck,
      tint: "bg-indigo-50",
      iconWrap: "bg-indigo-500 text-white",
    },
    {
      label: "Active Work",
      value: calculated.technicianActive,
      icon: Wrench,
      tint: "bg-cyan-50",
      iconWrap: "bg-cyan-600 text-white",
    },
    {
      label: "Verification",
      value: calculated.resolutionVerification,
      icon: ShieldCheck,
      tint: "bg-violet-50",
      iconWrap: "bg-violet-500 text-white",
    },
    {
      label: "Completed",
      value: stats?.completed ?? calculated.completed,
      icon: CheckCircle2,
      tint: "bg-emerald-50",
      iconWrap: "bg-emerald-500 text-white",
    },
  ];

  /* Small summary chips shown in the hero (same values as the KPI cards) */
  const heroChips = [
    { label: "Total", value: kpis[0].value },
    { label: "Active", value: kpis[3].value },
    { label: "Review", value: kpis[1].value },
  ];

  /* Operations shortcuts follow the same permissions as the sidebar */
  const operations = [
    {
      label: "Technicians",
      sub: "Manage workforce",
      icon: Wrench,
      path: "/admin/technicians",
      tone: "bg-teal-50 text-teal-700",
      iconTone: "bg-teal-500",
      visible: canAccess("technicians.view"),
    },
    {
      label: "HODs",
      sub: "Departments",
      icon: Users,
      path: "/admin/hods",
      tone: "bg-sky-50 text-sky-700",
      iconTone: "bg-sky-500",
      visible: canAccess("hods.view"),
    },
  ].filter((item) => item.visible);

  /* =======================================================
     SIDEBAR CONTENT (a function, not a component, so it is
     not re-created on every update while the drawer is open)
  ======================================================= */

  const renderSidebar = (mobile = false) => (
    <div className="flex h-full flex-col bg-white text-[#0f2f3a]">
      <div className="relative overflow-hidden bg-gradient-to-br from-[#0ea5a4] via-[#0d9488] to-[#2563eb] px-3 pb-4 pt-[calc(0.875rem+env(safe-area-inset-top))] text-white sm:px-4">
        <div
          aria-hidden="true"
          className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-teal-200/30"
        />

        <div className="relative flex min-w-0 items-center gap-2">
          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="w-full min-w-0 overflow-hidden">
              <BrandBar
                tone="dark"
                size="sm"
                org="below"
                tagline={false}
                className="max-w-full [&_svg]:!h-8 [&_svg]:!w-8 [&_span]:!text-[18px] [&_span]:!tracking-[0.12em]"
              />
            </div>
          </div>

          {mobile && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/20 active:scale-95"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
        <nav className="space-y-1">
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onPointerEnter={() => preloadDashboardPage(item.path)}
                onFocus={() => preloadDashboardPage(item.path)}
                onClick={() => openPage(item.path)}
                className={`flex h-11 w-full cursor-pointer items-center gap-3 rounded-2xl px-3 text-left text-[13.5px] font-bold transition ${
                  item.active
                    ? "bg-teal-50 text-teal-700"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon size={17} />
                <span className="flex-1">{item.label}</span>
                {item.label === "Tickets" && calculated.adminReview > 0 && (
                  <span className="rounded-full bg-amber-400 px-2 text-[10.5px] font-bold text-slate-900">
                    {calculated.adminReview}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {(calculated.overdue > 0 || calculated.critical > 0) && (
          <div className="adm-eta rounded-2xl bg-red-50 p-3">
            <div className="adm-blink-fast flex items-center gap-2 text-[12px] font-extrabold text-red-700">
              <span className="h-2 w-2 rounded-full bg-red-600" />
              Live alerts
            </div>
            <p className="mt-1 text-[11.5px] font-semibold text-red-800">
              {calculated.overdue} ETA exceeded · {calculated.critical} critical
            </p>
          </div>
        )}
      </div>

      <div className="border-t border-slate-100 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2.5 rounded-2xl bg-teal-50 p-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-blue-600 text-[11px] font-bold text-white">
            {getInitials(adminName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-bold">{adminName}</p>
            <p className="truncate text-[10.5px] text-slate-500">Administration</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white text-slate-500 shadow-sm hover:text-rose-600"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </div>
  );

  /* =======================================================
     RENDER
  ======================================================= */

  const hasAlerts =
    calculated.critical > 0 ||
    calculated.high > 0 ||
    calculated.overdue > 0 ||
    calculated.returned > 0;

  const bottomNav = [
    {
      label: "Home",
      icon: LayoutDashboard,
      path: "/admin",
      active: location.pathname === "/admin",
      visible: canAccess("dashboard.view") && canAccess("tickets.view"),
    },
    {
      label: "Tickets",
      icon: Ticket,
      path: "/admin/complaints",
      active: location.pathname.startsWith("/admin/complaints"),
      visible: canAccess("tickets.view"),
    },
    {
      label: "Technicians",
      icon: Wrench,
      path: "/admin/technicians",
      active: location.pathname.startsWith("/admin/technicians"),
      visible: canAccess("technicians.view"),
    },
    {
      label: "HODs",
      icon: Users,
      path: "/admin/hods",
      active: location.pathname.startsWith("/admin/hods"),
      visible: canAccess("hods.view"),
    },
  ].filter((item) => item.visible);

  const renderBottomItem = (item) => {
    const Icon = item.icon;
    return (
      <button
        key={item.label}
        type="button"
        onPointerEnter={() => preloadDashboardPage(item.path)}
        onFocus={() => preloadDashboardPage(item.path)}
        onClick={() => openPage(item.path)}
        className="relative flex cursor-pointer flex-col items-center gap-1 py-0.5 active:scale-95"
      >
        <span
          className={`flex h-8 w-11 items-center justify-center rounded-xl ${
            item.active ? "bg-teal-100 text-teal-700" : "text-slate-400"
          }`}
        >
          <Icon size={18} />
        </span>
        <span className={`text-xs font-bold ${item.active ? "text-teal-700" : "text-slate-600"}`}>
          {item.label}
        </span>
        {item.label === "Tickets" && calculated.adminReview > 0 && (
          <span className="absolute right-1 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[8.5px] font-extrabold text-white">
            {calculated.adminReview}
          </span>
        )}
      </button>
    );
  };

  /* Keeps the centre menu button in the middle even when some items are hidden */
  const renderBottomSlot = (index) =>
    bottomNav[index] ? (
      renderBottomItem(bottomNav[index])
    ) : (
      <span key={`slot-${index}`} aria-hidden="true" />
    );

  return (
    <div
      className="relative min-h-dvh w-full max-w-[100vw] overflow-x-hidden bg-[#e6f7f5] text-[#0f2f3a] antialiased selection:bg-teal-500 selection:text-white"
      style={{
        colorScheme: "light",
        fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
      }}
    >
      {openingPage && (
        <div role="status" className="pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+0.5rem)] z-[80] -translate-x-1/2 rounded-full bg-teal-950 px-3 py-1.5 text-xs font-bold text-white shadow-md">
          Opening page…
        </div>
      )}
      <style>{`
        .adm-ns{scrollbar-width:none;-ms-overflow-style:none}.adm-ns::-webkit-scrollbar{display:none}
        @keyframes admBlink{0%,100%{opacity:1}50%{opacity:.5}}
        @keyframes admSoft{0%,100%{opacity:1}50%{opacity:.7}}
        .adm-eta{box-shadow:0 0 0 1.5px rgba(185,28,28,.75)}
        .adm-crit{box-shadow:0 0 0 1.5px rgba(244,63,94,.5)}
        .adm-high{box-shadow:0 0 0 1.5px rgba(249,115,22,.45)}
        .adm-blink-fast{animation:admBlink 1.2s ease-in-out 2}
        .adm-blink-mid{animation:admSoft 1.6s ease-in-out 2}
        .adm-fresh{border-color:#14b8a6 !important}
        @media (prefers-reduced-motion:reduce){.adm-blink-fast,.adm-blink-mid{animation:none}}
      `}</style>

      {/* EMERGENCY ESCALATION POPUP */}
      <AnimatePresence>
        {escalationAlert && (
          <motion.div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setEscalationAlert(null);
            }}
          >
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="admin-escalation-title"
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[26px] bg-white shadow-2xl ring-4 ring-red-600/40"
            >
              <div className="relative flex items-start gap-3 overflow-hidden bg-gradient-to-r from-red-800 via-red-700 to-rose-600 p-4 text-white">
                {!reduceMotion && (
                  <motion.div
                    className="absolute inset-0 bg-white/10"
                    animate={{ opacity: [0, 0.6, 0] }}
                    transition={{ repeat: 1, duration: 1.2 }}
                  />
                )}
                <motion.div
                  className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15"
                  animate={reduceMotion ? {} : { scale: [1, 1.12, 1] }}
                  transition={{ repeat: 1, duration: 0.9 }}
                >
                  <AlertTriangle size={22} />
                </motion.div>
                <div className="relative min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-rose-100">
                    Emergency Notification
                  </p>
                  <h2 id="admin-escalation-title" className="mt-0.5 text-lg font-black">
                    Ticket Escalation
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setEscalationAlert(null)}
                  aria-label="Close escalation popup"
                  className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3 p-5">
                <div className="rounded-2xl border border-red-200 bg-red-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                    Escalation Type
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {escalationAlert.escalationType ||
                      escalationAlert.type ||
                      "Ticket Escalation"}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    {escalationAlert.escalationReason ||
                      escalationAlert.message ||
                      "This ticket requires urgent attention."}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0 rounded-2xl bg-teal-50 p-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Ticket ID
                    </p>
                    <p className="mt-0.5 break-all font-mono text-xs font-bold text-slate-900">
                      {escalationAlert.complaintId ||
                        escalationAlert.ticketNumber ||
                        escalationAlert._id ||
                        escalationAlert.ticketId ||
                        "Unavailable"}
                    </p>
                  </div>
                  <div className="min-w-0 rounded-2xl bg-teal-50 p-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Status
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-700">
                      {escalationAlert.status || "Unknown"}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-teal-50 p-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Ticket Title
                  </p>
                  <p className="mt-0.5 break-words text-xs font-bold text-slate-800">
                    {escalationAlert.title ||
                      escalationAlert.complaintText ||
                      "Details unavailable"}
                  </p>
                </div>

                <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setEscalationAlert(null)}
                    className="h-10 cursor-pointer rounded-full border border-slate-200 px-4 text-xs font-bold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEscalationAlert(null);
                      openPage("/admin/complaints");
                    }}
                    className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-red-700 px-4 text-xs font-bold text-white shadow-md shadow-red-700/30 transition hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                  >
                    View Tickets
                    <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MOBILE DRAWER */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] lg:hidden"
            />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: "spring", stiffness: 350, damping: 35 }}
              className="fixed inset-y-0 left-0 z-50 w-[min(290px,86vw)] overflow-hidden rounded-r-[28px] shadow-2xl lg:hidden"
            >
              {renderSidebar(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* DESKTOP SIDEBAR */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] overflow-hidden border-r border-teal-100 bg-white shadow-[8px_0_30px_-18px_rgba(13,148,136,0.5)] lg:block">
        {renderSidebar(false)}
      </aside>

      <div className="lg:pl-[232px]">
        {/* HERO */}
        <header className="relative overflow-hidden bg-gradient-to-br from-[#0ea5a4] via-[#0d9488] to-[#2563eb] pb-14 pt-[calc(1rem+env(safe-area-inset-top))] text-white sm:pb-16">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute -right-10 top-2 h-44 w-44 rounded-full bg-teal-300/30" />
            <div className="absolute right-16 top-16 h-28 w-12 rotate-[20deg] rounded-full bg-sky-300/60" />
            <div className="absolute right-1/3 top-8 h-8 w-8 rounded-full bg-amber-200/90" />
            <div className="absolute -left-12 bottom-0 h-36 w-36 rounded-full bg-emerald-200/20" />
            <div className="absolute left-1/3 -top-10 h-28 w-28 rounded-full bg-cyan-200/20" />
          </div>

          <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-6">
            {/* top row */}
            <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
              {/* menu button: phone and tablet only */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/20 ring-1 ring-white/30 backdrop-blur transition active:scale-95 lg:hidden"
              >
                <Menu size={18} />
              </button>

              {/* avatar: hidden on small phones to keep the row clean */}
              <KaizenMark className="kaizen-dashboard-mark h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
              <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-bold shadow-md ring-2 ring-white/30 sm:flex">
                {getInitials(adminName)}
              </div>

              <div className="min-w-0 flex-1 self-center leading-tight">
                <h1 className="text-[16px] font-extrabold leading-tight tracking-tight sm:truncate sm:text-sm">
                  Administrative Dashboard
                </h1>
                <p className="mt-0.5 text-[10px] font-medium leading-tight text-white/90 sm:mt-0 sm:truncate sm:text-[11px]">
                  {adminName} · IIET Admin Portal
                </p>
              </div>

              <button
                type="button"
                onClick={() => setMobileSearchOpen((value) => !value)}
                aria-label="Search"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/15 backdrop-blur active:scale-95 sm:hidden"
              >
                <Search size={14} />
              </button>

              <button
                type="button"
                onClick={() => fetchDashboard(true)}
                disabled={refreshing}
                aria-label="Refresh"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white/15 text-[11px] font-bold backdrop-blur transition hover:bg-white/25 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:px-2.5"
              >
                <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />
                <span className="hidden sm:inline">{refreshing ? "Refreshing" : "Refresh"}</span>
                <span className="hidden h-1.5 w-1.5 rounded-full bg-emerald-300 sm:inline-block" />
              </button>

              <PushNotificationControl />
            </div>

            {/* compact summary chips */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {heroChips.map((chip) => (
                <span
                  key={chip.label}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[11px] font-semibold backdrop-blur"
                >
                  <b className="text-[12.5px] font-extrabold tabular-nums">
                    {loading ? "–" : chip.value}
                  </b>
                  {chip.label}
                </span>
              ))}
            </div>

            {/* mobile search */}
            <AnimatePresence>
              {mobileSearchOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden sm:hidden"
                >
                  <div className="relative mt-3">
                    <Search
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      autoFocus
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search tickets..."
                      className="h-11 w-full rounded-2xl bg-white pl-10 pr-3 text-xs font-medium text-slate-800 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-white/60"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        {/* MAIN */}
        <main className="relative z-10 mx-auto -mt-8 w-full max-w-[1280px] space-y-3.5 px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:pb-10">
          {ticketsVisible && canAccess("oversight.reports") && (
            <button
              type="button"
              onClick={() => openPage("/admin/complaints?report=monthly")}
              className="flex min-h-12 w-full items-center gap-3 rounded-2xl bg-white px-4 py-2 text-left text-teal-900 shadow-sm ring-1 ring-teal-100 hover:bg-teal-50"
            >
              <FileDown size={18} className="shrink-0" aria-hidden="true" />
              <span className="flex-1 text-sm font-bold">Monthly report available</span>
              <span className="text-right text-xs font-medium">{reportMonthLabel(lastCompletedMonth())}</span>
              <ChevronRight size={16} className="shrink-0" aria-hidden="true" />
            </button>
          )}

          {/* ERROR */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              role="alert"
              className="flex items-center gap-2.5 rounded-2xl bg-red-50 p-3 shadow-sm ring-1 ring-red-200"
            >
              <AlertCircle size={16} className="shrink-0 text-red-600" />
              <p className="flex-1 text-xs font-semibold text-red-800">{error}</p>
              <button
                type="button"
                onClick={() => fetchDashboard(true)}
                className="h-8 cursor-pointer rounded-full bg-white px-3 text-[11px] font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-100"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-red-400 hover:bg-red-100 hover:text-red-700"
              >
                <X size={14} />
              </button>
            </motion.div>
          )}

          {/* KPI CARDS */}
          <motion.section
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.03 }}
            className="adm-ns -mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-3 xl:grid-cols-6"
          >
            {kpis.map((item) => {
              const Icon = item.icon;
              const active = item.highlight && Number(item.value) > 0;
              return (
                <div
                  key={item.label}
                  className={`${CARD} ${item.tint} min-w-[138px] shrink-0 snap-start p-3 transition hover:-translate-y-0.5 sm:min-w-0 ${
                    active ? "ring-2 ring-amber-400/70" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[11.5px] font-semibold text-slate-600">
                      {item.label}
                    </p>
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${item.iconWrap}`}
                    >
                      <Icon size={12} />
                    </span>
                  </div>
                  <p className="mt-1.5 text-2xl font-extrabold tabular-nums leading-none tracking-tight text-[#0f2f3a]">
                    {loading ? (
                      <span className="inline-block h-6 w-9 animate-pulse rounded bg-white/70" />
                    ) : (
                      item.value
                    )}
                  </p>
                  {active && !loading && (
                    <p className="mt-1 text-[10.5px] font-bold text-amber-700">Awaiting action</p>
                  )}
                </div>
              );
            })}
          </motion.section>

          {/* ETA EXCEEDED RIBBON — technician time exceeded, the most urgent signal */}
          {calculated.overdue > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="adm-eta relative flex items-center gap-3 overflow-hidden rounded-[20px] bg-gradient-to-r from-red-800 via-red-700 to-rose-600 p-3 text-white"
            >
              <span className="adm-blink-fast relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-red-700">
                <Timer size={19} />
              </span>
              <div className="relative min-w-0 flex-1">
                <p className="text-[13px] font-extrabold leading-tight">
                  {calculated.overdue}{" "}
                  {calculated.overdue === 1 ? "technician ticket has" : "technician tickets have"} exceeded ETA
                </p>
                <p className="text-[11px] font-medium text-white/85">
                  Deadline passed — follow up with assigned technicians now.
                </p>
              </div>
            </motion.div>
          )}

          {/* ATTENTION CARDS */}
          {hasAlerts && (
            <motion.section
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06 }}
              className="space-y-2"
            >
              <SectionTitle
                icon={AlertTriangle}
                tone="danger"
                title="Needs Attention"
                count={
                  calculated.critical +
                  calculated.high +
                  calculated.overdue +
                  calculated.returned
                }
              />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                {calculated.overdue > 0 && (
                  <div className="adm-eta flex items-center gap-3 rounded-[20px] bg-red-50 p-3">
                    <div className="adm-blink-fast flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-700 text-white shadow-md shadow-red-700/40">
                      <Clock3 size={17} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-extrabold text-red-900">
                        {calculated.overdue} ETA Exceeded
                      </p>
                      <p className="text-[11px] font-semibold text-red-700">
                        Technician follow-up pending
                      </p>
                    </div>
                  </div>
                )}

                {calculated.critical > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("All");
                      setPriorityFilter("Critical");
                    }}
                    className="adm-crit group flex cursor-pointer items-center gap-3 rounded-[20px] bg-rose-50 p-3 text-left transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <div className="adm-blink-mid flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white shadow-md shadow-rose-500/40">
                      <Flame size={17} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-extrabold text-rose-950">
                        {calculated.critical} Critical{" "}
                        {calculated.critical === 1 ? "Ticket" : "Tickets"}
                      </p>
                      <p className="text-[11px] font-semibold text-rose-600">
                        Immediate action · tap to filter
                      </p>
                    </div>
                    <ArrowRight
                      size={15}
                      className="text-rose-500 transition-transform group-hover:translate-x-0.5"
                    />
                  </button>
                )}

                {calculated.high > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("All");
                      setPriorityFilter("High");
                    }}
                    className="adm-high group flex cursor-pointer items-center gap-3 rounded-[20px] bg-orange-50 p-3 text-left transition hover:bg-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white shadow-md shadow-orange-500/40">
                      <AlertTriangle size={17} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-extrabold text-orange-950">
                        {calculated.high} High Priority
                      </p>
                      <p className="text-[11px] font-semibold text-orange-700">
                        Needs quick attention · tap to filter
                      </p>
                    </div>
                    <ArrowRight
                      size={15}
                      className="text-orange-500 transition-transform group-hover:translate-x-0.5"
                    />
                  </button>
                )}

                {calculated.returned > 0 && (
                  <div className="flex items-center gap-3 rounded-[20px] bg-purple-50 p-3 ring-1 ring-purple-200">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-600 text-white">
                      <ArrowRight size={17} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-extrabold text-purple-950">
                        {calculated.returned} Returned to HOD
                      </p>
                      <p className="text-[11px] font-semibold text-purple-600">
                        Awaiting clarification
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </motion.section>
          )}

          {/* TWO COLUMN WORKSPACE */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            {/* LEFT */}
            <section className={`${CARD} min-w-0 overflow-hidden`}>
              <div className="space-y-3 p-3.5">
                <SectionTitle
                  icon={Ticket}
                  title="Recent Tickets"
                  count={filteredTickets.length}
                  action={
                    <button
                      type="button"
                      onClick={() => openPage("/admin/complaints")}
                      className="flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-bold text-teal-700 transition hover:bg-teal-50"
                    >
                      View all
                      <ArrowRight size={13} />
                    </button>
                  }
                />

                {/* FILTER + SORT BAR */}
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <div className="relative col-span-2 min-w-0 sm:flex-1">
                    <Search
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search tickets, departments, locations..."
                      className="h-11 w-full rounded-2xl border border-teal-100 bg-[#eaf7f6] pl-10 pr-3 text-xs font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-300 focus:bg-white focus:ring-2 focus:ring-teal-500/30"
                    />
                  </div>

                  <div className="relative min-w-0 sm:w-[170px]">
                    <Filter
                      size={14}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <select
                      value={statusFilter}
                      onChange={(event) => setStatusFilter(event.target.value)}
                      aria-label="Filter by status"
                      className="h-11 w-full cursor-pointer appearance-none rounded-2xl border border-teal-100 bg-[#eaf7f6] pl-9 pr-8 text-xs font-bold text-slate-700 outline-none focus:border-teal-300 focus:bg-white focus:ring-2 focus:ring-teal-500/30"
                    >
                      <option value="All">All Statuses</option>
                      {Object.keys(STATUS_CONFIG).map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                    <ChevronRight
                      size={13}
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-slate-400"
                    />
                  </div>

                  <div className="relative min-w-0 sm:w-[140px]">
                    <select
                      value={priorityFilter}
                      onChange={(event) => setPriorityFilter(event.target.value)}
                      aria-label="Filter by priority"
                      className="h-11 w-full cursor-pointer appearance-none rounded-2xl border border-teal-100 bg-[#eaf7f6] px-3.5 pr-8 text-xs font-bold text-slate-700 outline-none focus:border-teal-300 focus:bg-white focus:ring-2 focus:ring-teal-500/30"
                    >
                      <option value="All">All Priorities</option>
                      {Object.keys(PRIORITY_CONFIG).map((priority) => (
                        <option key={priority} value={priority}>
                          {priority}
                        </option>
                      ))}
                    </select>
                    <ChevronRight
                      size={13}
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-slate-400"
                    />
                  </div>

                  <div className="relative col-span-2 min-w-0 sm:col-span-1 sm:w-[160px]">
                    <ArrowUpDown
                      size={14}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <select
                      value={sortBy}
                      onChange={(event) => setSortBy(event.target.value)}
                      aria-label="Sort tickets"
                      className="h-11 w-full cursor-pointer appearance-none rounded-2xl border border-teal-100 bg-[#eaf7f6] pl-9 pr-8 text-xs font-bold text-slate-700 outline-none focus:border-teal-300 focus:bg-white focus:ring-2 focus:ring-teal-500/30"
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

                {hasActiveFilters && (
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                    <span>
                      Showing {filteredTickets.length} of {tickets.length} tickets
                    </span>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="cursor-pointer rounded-full px-2.5 py-1 font-bold text-teal-700 transition hover:bg-teal-50"
                    >
                      Clear filters
                    </button>
                  </div>
                )}
              </div>

              {/* TICKETS LIST — tinted panel so each white bordered card reads as its own item */}
              <div className="border-t border-teal-100/70 bg-[#f4fbfa] p-3 sm:p-3.5">
                {loading ? (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {[1, 2, 3, 4].map((item) => (
                      <div
                        key={item}
                        className="animate-pulse space-y-2.5 rounded-[18px] border border-slate-200 bg-white p-3.5"
                      >
                        <div className="h-3 w-28 rounded bg-slate-100" />
                        <div className="h-4 w-3/4 rounded bg-slate-100" />
                        <div className="h-3 w-1/2 rounded bg-slate-100" />
                      </div>
                    ))}
                  </div>
                ) : recentTickets.length === 0 ? (
                  <div className="px-5 py-10 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-500">
                      <Ticket size={22} />
                    </div>
                    <p className="mt-3 text-sm font-bold">No tickets found</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Try clearing your filters or search terms.
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="mt-3 inline-flex h-9 cursor-pointer items-center rounded-full bg-teal-600 px-4 text-xs font-bold text-white transition hover:bg-teal-700"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {recentTickets.map((ticket, index) => {
                      const overdue = isTicketOverdue(ticket);
                      const level = getAlertLevel(ticket);
                      const tone = level ? ALERT_TONE[level] : null;
                      return (
                        <motion.button
                          key={ticket._id}
                          type="button"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: Math.min(index, 8) * 0.03 }}
                          whileTap={{ scale: 0.985 }}
                          onPointerEnter={() => preloadDashboardPage(`/admin/complaints/${ticket._id}`)}
                          onFocus={() => preloadDashboardPage(`/admin/complaints/${ticket._id}`)}
                          onClick={() => openPage(`/admin/complaints/${ticket._id}`)}
                          className={`group relative flex w-full min-w-0 cursor-pointer flex-col overflow-hidden rounded-[18px] p-3.5 pl-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-[0_14px_30px_-14px_rgba(13,148,136,0.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                            tone ? tone.card : DEFAULT_TICKET_CARD
                          } ${freshIds[ticket._id] ? "adm-fresh" : ""}`}
                        >
                          {tone && (
                            <span
                              className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${tone.bar}`}
                            />
                          )}

                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="rounded-md bg-teal-100 px-2 py-0.5 font-mono text-[10.5px] font-bold text-teal-800">
                                {ticket.ticketNumber}
                              </span>
                              <PriorityBadge priority={ticket.priority} />
                            </div>
                            <StatusBadge status={ticket.status} />
                          </div>

                          <h3 className="mt-2.5 line-clamp-2 text-[13.5px] font-bold leading-snug text-[#0f2f3a] group-hover:text-teal-700">
                            {ticket.title || "Untitled ticket"}
                          </h3>

                          <p className="mt-1 truncate text-[11.5px] font-medium text-slate-500">
                            <span className="font-bold text-slate-700">
                              {ticket.department ? ticket.department.toUpperCase() : "—"}
                            </span>
                            {" · "}
                            {ticket.issueType || "Issue"}
                            {" · "}
                            {getLocationText(ticket)}
                          </p>

                          {overdue && (
                            <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-red-700 px-2.5 py-1.5 text-[11px] font-bold text-white">
                              <Timer size={12} className="shrink-0" />
                              <span className="truncate">
                                ETA exceeded by {getOverdueText(ticket)}
                                {ticket.technicianNameSnapshot
                                  ? ` · ${ticket.technicianNameSnapshot}`
                                  : ""}
                              </span>
                            </div>
                          )}

                          <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] font-semibold text-slate-400">
                            <span>{formatDate(ticket.createdAt)}</span>
                            <ChevronRight
                              size={15}
                              className="transition-transform group-hover:translate-x-0.5 group-hover:text-teal-600"
                            />
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                )}
              </div>

              {!loading && filteredTickets.length > 8 && (
                <button
                  type="button"
                  onClick={() => openPage("/admin/complaints")}
                  className="flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 border-t border-teal-100/70 bg-teal-50 text-xs font-bold text-teal-700 transition hover:bg-teal-100"
                >
                  View all {filteredTickets.length} tickets
                  <ArrowRight size={13} />
                </button>
              )}
            </section>

            {/* RIGHT SIDEBAR */}
            <aside className="min-w-0 space-y-4">
              {/* ACTION QUEUE */}
              <section className={`${CARD} overflow-hidden`}>
                <div className="p-3.5 pb-2">
                  <SectionTitle icon={Clock3} title="Action Queue" count={needsAttention.length} />
                </div>
                {needsAttention.length === 0 ? (
                  <div className="px-4 pb-7 pt-3 text-center">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                      <CheckCircle2 size={18} />
                    </div>
                    <p className="mt-2 text-xs font-bold">All caught up!</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      No pending items require action.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 px-2.5 pb-3">
                    {needsAttention.map((ticket) => {
                      const overdue = isTicketOverdue(ticket);
                      const level = getAlertLevel(ticket);
                      const tone = level ? ALERT_TONE[level] : null;
                      const dotColor = overdue
                        ? "#b91c1c"
                        : ticket.priority === "Critical"
                        ? "#f43f5e"
                        : ticket.priority === "High"
                        ? "#f97316"
                        : STATUS_CONFIG[ticket.status]?.dot || "#64748b";
                      return (
                        <button
                          key={ticket._id}
                          type="button"
                          onPointerEnter={() => preloadDashboardPage(`/admin/complaints/${ticket._id}`)}
                          onFocus={() => preloadDashboardPage(`/admin/complaints/${ticket._id}`)}
                          onClick={() => openPage(`/admin/complaints/${ticket._id}`)}
                          className={`group flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-left transition hover:border-teal-300 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                            freshIds[ticket._id] ? "adm-fresh" : ""
                          }`}
                        >
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${tone ? tone.bar.split(" ").pop() : ""}`}
                            style={{ backgroundColor: dotColor }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12.5px] font-bold text-[#0f2f3a] group-hover:text-teal-700">
                              {ticket.title || "Untitled ticket"}
                            </p>
                            <p className="mt-0.5 truncate text-[10.5px] font-medium text-slate-500">
                              {ticket.ticketNumber} · {ticket.department?.toUpperCase() || "—"}
                              {overdue && (
                                <span className="font-bold text-red-700">
                                  {" "}· ETA +{getOverdueText(ticket)}
                                </span>
                              )}
                            </p>
                          </div>
                          {(ticket.priority === "Critical" || ticket.priority === "High") && (
                            <PriorityBadge priority={ticket.priority} />
                          )}
                          <ChevronRight
                            size={14}
                            className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-600"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* OPERATIONS */}
              {operations.length > 0 && (
                <section className={`${CARD} p-3.5`}>
                  <SectionTitle icon={Wrench} title="Operations" />
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {operations.map((op) => {
                      const Icon = op.icon;
                      return (
                        <button
                          key={op.label}
                          type="button"
                          onPointerEnter={() => preloadDashboardPage(op.path)}
                          onFocus={() => preloadDashboardPage(op.path)}
                          onClick={() => openPage(op.path)}
                          title={op.sub}
                          className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl p-2.5 text-center transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${op.tone}`}
                        >
                          <span
                            className={`flex h-9 w-9 items-center justify-center rounded-xl text-white ${op.iconTone}`}
                          >
                            <Icon size={16} />
                          </span>
                          <span className="text-[11px] font-bold leading-tight text-[#0f2f3a]">
                            {op.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* PRIORITY BREAKDOWN */}
              <section className={`${CARD} p-3.5`}>
                <div className="flex items-center justify-between">
                  <p className="text-[14px] font-extrabold">Priority Breakdown</p>
                  <TrendingUp size={14} className="text-teal-500" />
                </div>
                <div className="mt-3 space-y-3">
                  {[
                    { label: "Critical", value: calculated.critical, dot: "#f43f5e", bg: "bg-rose-500", blink: "adm-blink-mid" },
                    { label: "High", value: calculated.high, dot: "#f97316", bg: "bg-orange-500", blink: "" },
                    {
                      label: "Medium",
                      value: tickets.filter((t) => t.priority === "Medium").length,
                      dot: "#2563eb",
                      bg: "bg-blue-600",
                      blink: "",
                    },
                    {
                      label: "Low",
                      value: tickets.filter((t) => t.priority === "Low").length,
                      dot: "#94a3b8",
                      bg: "bg-slate-400",
                      blink: "",
                    },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-600">
                          <span
                            className={`h-2 w-2 rounded-full ${item.blink}`}
                            style={{ backgroundColor: item.dot }}
                          />
                          {item.label}
                        </span>
                        <span className="font-bold tabular-nums">{item.value}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-teal-50">
                        <motion.div
                          className={`h-full rounded-full ${item.bg}`}
                          initial={{ width: 0 }}
                          animate={{
                            width: `${
                              tickets.length > 0 ? (item.value / tickets.length) * 100 : 0
                            }%`,
                          }}
                          transition={{ duration: 0.6, ease: "easeOut" }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </aside>
          </div>
        </main>
      </div>

      {/* MOBILE BOTTOM DOCK (center button opens the full menu) */}
      <nav className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md lg:hidden">
        <div className="relative grid grid-cols-5 items-end rounded-[28px] bg-white px-2 pb-2 pt-2.5 shadow-[0_12px_36px_-10px_rgba(13,148,136,0.5)]">
          {renderBottomSlot(0)}
          {renderBottomSlot(1)}

          <div className="relative flex justify-center">
            <motion.div whileTap={{ scale: 0.92 }} className="absolute -top-9">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                className="relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#0f766e] text-white shadow-lg shadow-teal-800/40 ring-[5px] ring-white"
              >
                <Menu size={22} />
                {(calculated.overdue > 0 || calculated.critical > 0) && (
                  <span className="adm-blink-fast absolute -right-0.5 top-0 h-3.5 w-3.5 rounded-full bg-red-600 ring-2 ring-white" />
                )}
              </button>
            </motion.div>
            <span className="invisible py-1 text-[10px]">.</span>
          </div>

          {renderBottomSlot(2)}
          {renderBottomSlot(3)}
        </div>
      </nav>
    </div>
  );
}
