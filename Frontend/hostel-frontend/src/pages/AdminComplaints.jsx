import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Search,
  RefreshCw,
  ChevronRight,
  SlidersHorizontal,
  Ticket,
  MapPin,
  Building2,
  Clock3,
  FileDown,
  X,
  LayoutDashboard,
} from "lucide-react";
import { getSocket } from "../services/socket";
import api from "../services/api";
import { lastCompletedMonth, prepareMonthlyReport, reportMonthLabel } from "../services/monthlyComplaintReport";

/* =========================================================
   STATUS CONFIG
========================================================= */

const STATUS_CONFIG = {
  "Submitted": { label: "Submitted", bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", dot: "bg-blue-500" },
  "HOD Review": { label: "HOD Review", bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200", dot: "bg-purple-500" },
  "Returned to HOD": { label: "Returned to HOD", bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-200", dot: "bg-orange-500" },
  "Admin Review": { label: "Admin Review", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", dot: "bg-amber-500" },
  "Verified": { label: "Verified", bg: "bg-sky-50", text: "text-sky-700", border: "border-sky-200", dot: "bg-sky-500" },
  "Ready for Assignment": { label: "Ready for Assignment", bg: "bg-indigo-50", text: "text-indigo-700", border: "border-indigo-200", dot: "bg-indigo-500" },
  "Assigned": { label: "Assigned", bg: "bg-teal-50", text: "text-teal-700", border: "border-teal-200", dot: "bg-teal-500" },
  "Accepted": { label: "Accepted", bg: "bg-cyan-50", text: "text-cyan-700", border: "border-cyan-200", dot: "bg-cyan-500" },
  "In Progress": { label: "In Progress", bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", dot: "bg-blue-500" },
  "Resolution Submitted": { label: "Resolution Submitted", bg: "bg-violet-50", text: "text-violet-700", border: "border-violet-200", dot: "bg-violet-500" },
  "Resolution Rejected": { label: "Resolution Rejected", bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200", dot: "bg-rose-500" },
  "Completed": { label: "Completed", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", dot: "bg-emerald-500" },
  "Closed": { label: "Closed", bg: "bg-slate-100", text: "text-slate-700", border: "border-slate-200", dot: "bg-slate-500" },
  "Cancelled": { label: "Cancelled", bg: "bg-slate-100", text: "text-slate-600", border: "border-slate-200", dot: "bg-slate-400" },
};

const STATUS_OPTIONS = Object.keys(STATUS_CONFIG);

const PRIORITY_CONFIG = {
  Low: { bg: "bg-slate-100 text-slate-700", border: "border-slate-200" },
  Medium: { bg: "bg-blue-50 text-blue-700", border: "border-blue-200" },
  High: { bg: "bg-orange-500 text-white", border: "border-orange-500" },
  Critical: { bg: "bg-rose-600 text-white", border: "border-rose-600" },
};

const ISSUE_TYPES = [
  "Classroom",
  "Laboratory",
  "Department Facility",
  "Common Facility",
  "Office",
  "Toilet",
  "Workshop",
  "Equipment",
  "Other",
];

const DEPARTMENTS = ["cse", "ece", "eee", "civil"];

const normalize = (value) =>
  String(value || "")
    .trim()
    .toLowerCase();

const formatDepartment = (value) => {
  if (!value) return "—";
  const normalized = normalize(value);
  return normalized.toUpperCase();
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStatusStyle = (status) =>
  STATUS_CONFIG[status] || {
    label: status || "Unknown",
    bg: "bg-slate-100",
    text: "text-slate-600",
    border: "border-slate-200",
    dot: "bg-slate-400",
  };

const getPriorityStyle = (priority) =>
  PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.Medium;

const getLocationText = (ticket) => {
  const location = ticket?.location || {};
  const parts = [];

  if (location.floor) parts.push(`Floor ${location.floor}`);
  if (location.roomName) parts.push(location.roomName);
  else if (location.roomNumber) parts.push(`Room ${location.roomNumber}`);
  if (location.area) parts.push(location.area);

  return parts.length ? parts.join(" • ") : "Location not specified";
};

const getTitle = (ticket) =>
  ticket?.title ||
  ticket?.complaintText ||
  ticket?.category ||
  "Untitled ticket";

const getTicketNumber = (ticket) =>
  ticket?.ticketNumber ||
  (ticket?._id ? `#${String(ticket._id).slice(-8).toUpperCase()}` : "—");

/* Presentation-only: a small colored pin marks urgent tickets.
   overdue (deep red, gentle fade) > Critical (rose) > High (orange) */
const getPinClass = (overdue, priority) => {
  if (overdue) return "bg-red-700 adm-fade";
  if (priority === "Critical") return "bg-rose-500";
  if (priority === "High") return "bg-orange-500";
  return "";
};

const CARD = "rounded-[22px] bg-white shadow-[0_10px_26px_-16px_rgba(13,148,136,0.45)]";

const selectClass =
  "h-11 w-full cursor-pointer rounded-2xl bg-[#eaf7f6] px-3.5 text-xs font-bold text-slate-700 outline-none transition focus:bg-white focus:ring-2 focus:ring-teal-500/40";

/* =========================================================
   ADMIN TICKET REGISTRY
========================================================= */

export default function AdminComplaints() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");

  const initialSearch = searchParams.get("search") || "";
  const [search, setSearch] = useState(initialSearch);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "ALL");
  const [priorityFilter, setPriorityFilter] = useState(searchParams.get("priority") || "ALL");
  const [attentionOnly, setAttentionOnly] = useState(searchParams.get("attention") === "true");
  const [sort, setSort] = useState(searchParams.get("sort") || "newest");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [issueTypeFilter, setIssueTypeFilter] = useState("ALL");
  const [overdueOnly, setOverdueOnly] = useState(false);

  const [showFilters, setShowFilters] = useState(Boolean(searchParams.get("status") || searchParams.get("priority")));

  // PDF report filters
  const showReport = searchParams.get("report") === "monthly";
  const [reportMode, setReportMode] = useState("monthly");
  const [reportMonth, setReportMonth] = useState(lastCompletedMonth);
  const [reportFrom, setReportFrom] = useState("");
  const [reportTo, setReportTo] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportParts, setReportParts] = useState([]);

  /* Presentation only: light color scheme. Restored on unmount. */
  useEffect(() => {
    const root = document.documentElement;
    const prevScheme = root.style.colorScheme;
    const prevBg = root.style.backgroundColor;
    root.style.colorScheme = "light";
    root.style.backgroundColor = "#e6f7f5";

    return () => {
      root.style.colorScheme = prevScheme;
      root.style.backgroundColor = prevBg;
    };
  }, []);

  /* =======================================================
     FETCH
  ======================================================= */

  const fetchTickets = useCallback(async (silent = false, signal) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await api.get("/complaints/admin/all", { signal, params: {
        page, limit: 50, search: searchQuery, sort,
        attention: attentionOnly ? "true" : undefined,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        priority: priorityFilter === "ALL" ? undefined : priorityFilter,
        department: departmentFilter === "ALL" ? undefined : departmentFilter,
        issueType: issueTypeFilter === "ALL" ? undefined : issueTypeFilter,
        overdue: overdueOnly ? "true" : undefined,
      } });
      if (!signal?.aborted) {
        setTickets(response.data);
        setTotal(Number(response.headers["x-total-count"]) || response.data.length);
        setLoadError("");
      }
    } catch (error) {
      if (!signal?.aborted && error.code !== "ERR_CANCELED") {
        console.error("Could not load tickets:", error.message);
        setLoadError(error.response?.status === 403
          ? "Your account doesn’t have permission to view these tickets."
          : "Tickets couldn’t load. Check your connection and try again.");
        if (!silent) {
          setTickets([]);
          setTotal(0);
        }
      }
    } finally {
      if (!signal?.aborted) { setLoading(false); setRefreshing(false); }
    }
  }, [page, searchQuery, statusFilter, priorityFilter, departmentFilter, issueTypeFilter, overdueOnly, attentionOnly, sort]);

  useEffect(() => {
    if (search === searchQuery) return;
    if (!search) {
      setSearchQuery("");
      return;
    }
    const timeout = setTimeout(() => {
      setPage(1);
      setSearchQuery(search);
    }, 200);
    return () => clearTimeout(timeout);
  }, [search, searchQuery]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchTickets(false, controller.signal);
    return () => controller.abort();
  }, [fetchTickets]);

  const fetchStats = useCallback((signal) => {
    void api.get("/complaints/admin/stats", { signal })
      .then(response => { if (!signal.aborted) setStats(response.data); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchStats(controller.signal);
    return () => controller.abort();
  }, [fetchStats]);

  useEffect(() => {
    const socket = getSocket();
    const controller = new AbortController();
    const refresh = () => {
      void fetchTickets(true, controller.signal);
      fetchStats(controller.signal);
    };
    const events = ["newComplaint", "complaintUpdated", "ticketAssigned", "ticketEscalated", "ticketReopened"];
    events.forEach(event => socket?.on(event, refresh));
    return () => {
      controller.abort();
      events.forEach(event => socket?.off(event, refresh));
    };
  }, [fetchStats, fetchTickets]);

  /* =======================================================
     FILTERING
  ======================================================= */

  const filteredTickets = tickets;
  const summary = {
    total: stats?.total ?? total,
    adminReview: (stats?.adminReview || 0) + (stats?.returnedToHod || 0),
    ready: stats?.readyForAssignment || 0,
    active: (stats?.assigned || 0) + (stats?.accepted || 0) + (stats?.inProgress || 0),
    verification: stats?.resolutionSubmitted || 0,
    completed: (stats?.completed || 0) + (stats?.closed || 0),
    critical: stats?.critical || 0,
    overdue: stats?.overdue || 0,
  };

  const applyFirstPage = (change) => { setPage(1); change(); };

  const hasFilters =
    search ||
    statusFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    departmentFilter !== "ALL" ||
    issueTypeFilter !== "ALL" ||
    attentionOnly ||
    overdueOnly;

  const clearFilters = () => {
    applyFirstPage(() => setSearch(""));
    applyFirstPage(() => setStatusFilter("ALL"));
    applyFirstPage(() => setPriorityFilter("ALL"));
    applyFirstPage(() => setDepartmentFilter("ALL"));
    applyFirstPage(() => setIssueTypeFilter("ALL"));
    applyFirstPage(() => setOverdueOnly(false));
    setAttentionOnly(false);
    setSort("newest");
    if (searchParams.has("search") || searchParams.has("attention") || searchParams.has("sort") ||
      searchParams.has("status") || searchParams.has("priority")) {
      const remaining = new URLSearchParams(searchParams);
      for (const filter of ["search", "attention", "sort", "status", "priority"]) remaining.delete(filter);
      setSearchParams(remaining, { replace: true });
    }
  };

  const applyStatusFilter = (status) => {
    applyFirstPage(() => setStatusFilter(status));
    setShowFilters(true);
  };

  const applyPriorityFilter = (priority) => {
    applyFirstPage(() => setPriorityFilter(priority));
    setShowFilters(true);
  };

  const applyOverdueFilter = () => {
    applyFirstPage(() => setOverdueOnly(true));
    setShowFilters(true);
  };


  /* =======================================================
     SIMPLE PDF REPORT
  ======================================================= */

  const resetReportFilters = () => {
    setReportFrom("");
    setReportTo("");
  };

  const setShowReport = (open) => {
    setReportError("");
    setReportParts([]);
    const params = new URLSearchParams(searchParams);
    if (open) params.set("report", "monthly");
    else params.delete("report");
    setSearchParams(params, { replace: true });
  };

  const downloadMonthlyPDF = async () => {
    setReportError("");
    if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(reportMonth) || reportMonth > lastCompletedMonth()) {
      setReportError("Choose a completed month.");
      return;
    }
    const nativePrinter = window.KaizenReport;
    const reportWindow = nativePrinter ? null : window.open("", "_blank", "width=1200,height=800");
    if (!nativePrinter && !reportWindow) {
      setReportError("Allow pop-ups to open the report.");
      return;
    }
    if (reportWindow) reportWindow.opener = null;
    setReportBusy(true);
    try {
      const parts = await prepareMonthlyReport(reportMonth, { splitForAndroid: Boolean(nativePrinter) });
      if (parts.length > 1) {
        setReportParts(parts);
      } else if (nativePrinter) {
        nativePrinter.postMessage(parts[0]);
      } else if (!reportWindow.closed) {
        reportWindow.document.open();
        reportWindow.document.write(parts[0]);
        reportWindow.document.close();
        reportWindow.print();
      }
    } catch (error) {
      reportWindow?.close();
      setReportError(error.response?.status === 403
        ? "Your administrator account doesn’t have permission to download monthly reports."
        : error.response?.data?.message || error.message || "Could not prepare the monthly report.");
    } finally {
      setReportBusy(false);
    }
  };

  const escapeHtml = (value) =>
    String(value ?? "—")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  const downloadReportPDF = async () => {
    const nativePrinter = window.KaizenReport;
    const reportWindow = nativePrinter ? null : window.open("", "_blank", "width=1200,height=800");
    if (!nativePrinter && !reportWindow) { window.alert("Please allow pop-ups for the PDF report."); return; }
    setReportBusy(true);
    const reportTickets = [];
    try {
      const from = reportFrom ? new Date(reportFrom + "T00:00:00").toISOString() : undefined;
      const to = reportTo ? new Date(reportTo + "T23:59:59.999").toISOString() : new Date().toISOString();
      for (let reportPage = 1; ; reportPage++) {
        const response = await api.get("/complaints/admin/all", { params: { page: reportPage, limit: 100, from, to } });
        reportTickets.push(...response.data);
        if (response.data.length < 100 || reportTickets.length >= Number(response.headers["x-total-count"])) break;
      }
      if (!reportTickets.length) throw new Error("No tickets are available for the selected dates.");
    } catch (error) {
      reportWindow?.close();
      window.alert(error.response?.data?.message || error.message || "Could not prepare the report.");
      setReportBusy(false);
      return;
    }

    const generatedAt = new Date().toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });

    const periodText =
      reportFrom || reportTo
        ? `${reportFrom || "Beginning"} to ${reportTo || "Today"}`
        : "All tickets up to download time";

    const rows = reportTickets
      .map(
        (ticket) => `
          <tr>
            <td><b>${escapeHtml(getTicketNumber(ticket))}</b><br>${escapeHtml(getTitle(ticket))}</td>
            <td>${escapeHtml(formatDate(ticket.createdAt))}</td>
            <td>${escapeHtml(ticket.category || "General")}<br>${escapeHtml(ticket.issueType || "Other")}</td>
            <td>${escapeHtml(formatDepartment(ticket.department))}</td>
            <td>${escapeHtml(getLocationText(ticket))}</td>
            <td>${escapeHtml(ticket.priority || "Medium")}</td>
            <td>${escapeHtml(ticket.status || "Unknown")}</td>
            <td>${escapeHtml(ticket.technicianNameSnapshot || ticket.assignedTechnician?.name || "Unassigned")}</td>
            <td>${escapeHtml(ticket.resolutionSummary || "—")}</td>
          </tr>
        `
      )
      .join("");

    const html = `
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>IIET Maintenance Report</title>
        <style>
          @page { size: A4 landscape; margin: 12mm; }
          * { box-sizing: border-box; }
          body { font-family: Arial, Helvetica, sans-serif; color: #172033; margin: 0; font-size: 9px; }
          .header { display:flex; justify-content:space-between; border-bottom:2px solid #111827; padding-bottom:10px; margin-bottom:12px; }
          .brand { font-size:20px; font-weight:800; }
          .sub { color:#64748b; margin-top:3px; }
          .meta { text-align:right; color:#64748b; line-height:1.5; }
          .count { margin:8px 0 12px; padding:7px 10px; border:1px solid #dbe2ea; background:#f8fafc; border-radius:6px; }
          table { width:100%; border-collapse:collapse; font-size:8px; }
          th { background:#111827; color:white; text-align:left; padding:5px; }
          td { border:1px solid #dbe2ea; padding:5px; vertical-align:top; line-height:1.3; }
          tr { page-break-inside:avoid; }
          .footer { margin-top:15px; padding-top:6px; border-top:1px solid #dbe2ea; color:#64748b; font-size:8px; display:flex; justify-content:space-between; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">IIET Maintenance System</div>
            <div class="sub">Maintenance Ticket Report</div>
          </div>
          <div class="meta">
            <div><b>Period:</b> ${escapeHtml(periodText)}</div>
            <div>Generated: ${escapeHtml(generatedAt)}</div>
          </div>
        </div>

        <div class="count"><b>${reportTickets.length}</b> maintenance ticket(s)</div>

        <table>
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Created</th>
              <th>Issue</th>
              <th>Department</th>
              <th>Location</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Technician</th>
              <th>Resolution</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>

        <div class="footer">
          <span>IIET • Maintenance Management Platform</span>
          <span>Administrative Report</span>
        </div>

      </body>
      </html>
    `;

    if (nativePrinter) {
      nativePrinter.postMessage(html);
      setReportBusy(false);
      return;
    }
    if (reportWindow.closed) {
      setReportBusy(false);
      return;
    }
    reportWindow.document.open();
    reportWindow.document.write(html);
    reportWindow.document.close();

    setTimeout(() => {
      if (!reportWindow.closed) reportWindow.print();
      setReportBusy(false);
    }, 300);
  };

  /* =======================================================
     RENDER
  ======================================================= */

  const summaryCards = [
    { label: "Total", value: summary.total, tint: "bg-sky-50", onClick: clearFilters },
    { label: "Admin Review", value: summary.adminReview, tint: "bg-amber-50", onClick: () => applyStatusFilter("Admin Review") },
    { label: "Ready", value: summary.ready, tint: "bg-indigo-50", onClick: () => applyStatusFilter("Ready for Assignment") },
    {
      label: "Active Work",
      value: summary.active,
      tint: "bg-cyan-50",
      onClick: () => {
        applyFirstPage(() => setStatusFilter("ALL"));
        applyFirstPage(() => setSearch(""));
        applyFirstPage(() => setPriorityFilter("ALL"));
        applyFirstPage(() => setDepartmentFilter("ALL"));
        applyFirstPage(() => setIssueTypeFilter("ALL"));
        applyFirstPage(() => setOverdueOnly(false));
        setShowFilters(true);
      },
    },
    { label: "Verification", value: summary.verification, tint: "bg-violet-50", onClick: () => applyStatusFilter("Resolution Submitted") },
    { label: "Completed", value: summary.completed, tint: "bg-emerald-50", onClick: () => applyFirstPage(() => setStatusFilter("Completed")) },
    { label: "Critical", value: summary.critical, tint: "bg-rose-50", onClick: () => applyPriorityFilter("Critical") },
    { label: "Overdue", value: summary.overdue, tint: "bg-red-50", onClick: applyOverdueFilter },
  ];

  return (
    <div
      className="relative min-h-dvh overflow-x-hidden bg-[#e6f7f5] text-[#0f2f3a] antialiased selection:bg-teal-500 selection:text-white"
      style={{
        colorScheme: "light",
        fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <style>{`
        .adm-ns{scrollbar-width:none;-ms-overflow-style:none}.adm-ns::-webkit-scrollbar{display:none}
        @keyframes admFade{0%,100%{opacity:1}50%{opacity:.5}}
        @keyframes admFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
        .adm-fade{animation:admFade 2s ease-in-out infinite}
        .adm-float{animation:admFloat 9s ease-in-out infinite}
        @media (prefers-reduced-motion:reduce){.adm-fade,.adm-float{animation:none!important}}
      `}</style>

      {/* HERO */}
      <header className="relative overflow-hidden bg-gradient-to-br from-[#0ea5a4] via-[#0d9488] to-[#2563eb] pb-14 pt-[calc(0.75rem+env(safe-area-inset-top))] text-white lg:pb-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="adm-float absolute -right-10 top-2 h-44 w-44 rounded-full bg-teal-300/30" />
          <div className="absolute right-16 top-16 h-28 w-12 rotate-[20deg] rounded-full bg-sky-300/60" />
          <div className="adm-float absolute right-1/3 top-8 h-8 w-8 rounded-full bg-amber-200/90" />
          <div className="absolute -left-12 bottom-0 h-36 w-36 rounded-full bg-emerald-200/20" />
          <div className="absolute left-1/3 -top-10 h-28 w-28 rounded-full bg-cyan-200/20" />
        </div>

        <div className="relative mx-auto flex w-full max-w-[1600px] items-center gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 ring-2 ring-white/30">
            <Ticket size={18} />
          </div>

          <div className="min-w-0 flex-1 leading-tight">
            <h1 className="truncate text-lg font-extrabold tracking-tight sm:text-2xl">
              Ticket Registry
            </h1>
            <p className="truncate text-[11px] text-white/75 sm:text-xs">
              View and manage all IIET maintenance tickets.
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => fetchTickets(true)}
              disabled={refreshing}
              aria-label="Refresh"
              className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white/15 px-0 text-[11px] font-bold backdrop-blur transition hover:bg-white/25 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 max-sm:w-9 sm:px-3.5"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => setShowReport(true)}
              aria-label="PDF Report"
              className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white/15 px-0 text-[11px] font-bold backdrop-blur transition hover:bg-white/25 active:scale-95 max-sm:w-9 sm:px-3.5"
            >
              <FileDown size={14} />
              <span className="hidden sm:inline">PDF Report</span>
            </button>

<button
  type="button"
  onClick={() => navigate("/admin")}
  className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/70 bg-white px-3 text-[11px] font-extrabold text-teal-800 shadow-md transition hover:bg-teal-50 active:scale-95 sm:px-4"
>
  <LayoutDashboard size={14} />
  <span>Back to Dashboard</span>
</button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto -mt-8 w-full max-w-[1600px] space-y-3.5 px-4 pb-10 sm:px-6 lg:px-8">
        {/* SUMMARY CARDS */}
        <div className="adm-ns -mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 xl:grid-cols-8">
          {summaryCards.map(({ label, value, tint, onClick }) => (
            <button
              key={label}
              type="button"
              onClick={onClick}
              className={`${CARD} ${tint} min-w-[110px] shrink-0 cursor-pointer snap-start p-3 text-left transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:min-w-0`}
            >
              <p className="text-2xl font-extrabold leading-none tabular-nums text-[#0f2f3a]">
                {loading ? (
                  <span className="inline-block h-6 w-8 animate-pulse rounded bg-white/70" />
                ) : (
                  value
                )}
              </p>
              <p className="mt-1.5 text-[11px] font-semibold text-slate-600">{label}</p>
            </button>
          ))}
        </div>

        {/* FILTER PANEL */}
        <div className={`${CARD} p-3 sm:p-4`}>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSearch(value);
                    if (!value) {
                      setPage(1);
                      setSearchQuery("");
                    }
                  }}
                  placeholder="Search ticket, title, department, location, technician..."
                  className="h-11 w-full rounded-2xl bg-[#eaf7f6] pl-10 pr-4 text-xs font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-teal-500/40"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowFilters((value) => !value)}
                  className={`inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 text-xs font-bold transition sm:flex-none ${
                    showFilters
                      ? "bg-teal-600 text-white shadow-md shadow-teal-600/25"
                      : "bg-[#eaf7f6] text-slate-700 hover:bg-teal-100"
                  }`}
                >
                  <SlidersHorizontal size={15} />
                  Filters
                  {hasFilters ? (
                    <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-900">
                      Active
                    </span>
                  ) : null}
                </button>

                {hasFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-3.5 text-xs font-bold text-slate-500 transition hover:bg-red-50 hover:text-red-700"
                  >
                    <X size={14} />
                    Clear
                  </button>
                ) : null}
              </div>
            </div>

            {showFilters ? (
              <div className="grid grid-cols-2 gap-2.5 pt-1 lg:grid-cols-4">
                <select
                  value={statusFilter}
                  onChange={(event) => applyFirstPage(() => setStatusFilter(event.target.value))}
                  className={selectClass}
                >
                  <option value="ALL">All Statuses</option>
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>

                <select
                  value={priorityFilter}
                  onChange={(event) => applyFirstPage(() => setPriorityFilter(event.target.value))}
                  className={selectClass}
                >
                  <option value="ALL">All Priorities</option>
                  {Object.keys(PRIORITY_CONFIG).map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>

                <select
                  value={departmentFilter}
                  onChange={(event) => applyFirstPage(() => setDepartmentFilter(event.target.value))}
                  className={selectClass}
                >
                  <option value="ALL">All Departments</option>
                  {DEPARTMENTS.map((department) => (
                    <option key={department} value={department}>
                      {department.toUpperCase()}
                    </option>
                  ))}
                </select>

                <select
                  value={issueTypeFilter}
                  onChange={(event) => applyFirstPage(() => setIssueTypeFilter(event.target.value))}
                  className={selectClass}
                >
                  <option value="ALL">All Issue Types</option>
                  {ISSUE_TYPES.map((issueType) => (
                    <option key={issueType} value={issueType}>
                      {issueType}
                    </option>
                  ))}
                </select>

                <label className="col-span-2 flex h-11 cursor-pointer items-center gap-2.5 rounded-2xl bg-[#eaf7f6] px-3.5 text-xs font-semibold text-slate-700 lg:col-span-4">
                  <input
                    type="checkbox"
                    checked={overdueOnly}
                    onChange={(event) => applyFirstPage(() => setOverdueOnly(event.target.checked))}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500/30"
                  />
                  Show overdue tickets only
                </label>
              </div>
            ) : null}
          </div>
        </div>

        {/* PDF REPORT PANEL */}
        {showReport ? (
          <div className="fixed inset-0 z-[9999] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
            <div role="dialog" aria-modal="true" aria-labelledby="report-heading" className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-white shadow-2xl sm:rounded-[26px]">
              <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
                    <FileDown size={18} />
                  </div>
                  <div className="min-w-0">
                    <h2 id="report-heading" className="text-sm font-extrabold text-[#0f2f3a]">
                      Maintenance Reports
                    </h2>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                      Save a monthly report or create a summary for a date range.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={reportBusy}
                  onClick={() => setShowReport(false)}
                  aria-label="Close"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#eaf7f6] text-slate-500 hover:bg-teal-100"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 pt-2">
                <label className="block text-xs font-bold text-teal-900">
                  Report type
                  <select
                    value={reportMode}
                    disabled={reportBusy}
                    onChange={(event) => {
                      setReportMode(event.target.value);
                      setReportError("");
                      setReportParts([]);
                    }}
                    className={`mt-1.5 ${selectClass}`}
                  >
                    <option value="monthly">Detailed monthly report</option>
                    <option value="summary">Date range summary</option>
                  </select>
                </label>

                {reportMode === "monthly" ? (
                  <div className="mt-4 space-y-3">
                    <label className="block text-xs font-bold text-teal-900">
                      Month (IST)
                      <input
                        type="month"
                        placeholder="YYYY-MM"
                        min="2000-01"
                        max={lastCompletedMonth()}
                        value={reportMonth}
                        disabled={reportBusy}
                        onChange={(event) => {
                          setReportMonth(event.target.value);
                          setReportError("");
                          setReportParts([]);
                        }}
                        className={`mt-1.5 min-w-0 ${selectClass}`}
                      />
                    </label>
                    <p className="rounded-2xl bg-teal-50 p-3 text-xs leading-relaxed text-teal-900">
                      Includes each complaint, its recorded timeline, and open work carried forward. The latest completed month is {reportMonthLabel(lastCompletedMonth())}.
                    </p>
                    {reportParts.length > 0 ? (
                      <div className="grid gap-2">
                        <p className="text-xs text-slate-600">This report is split for Android printing. Save each part.</p>
                        {reportParts.map((part, index) => (
                          <button key={index} type="button" onClick={() => window.KaizenReport.postMessage(part)}
                            className="min-h-11 rounded-xl bg-teal-50 px-3 text-sm font-bold text-teal-900 hover:bg-teal-100">
                            Save part {index + 1} of {reportParts.length}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <button type="button" disabled={reportBusy} onClick={downloadMonthlyPDF}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#0f766e] px-4 text-xs font-extrabold text-white hover:bg-[#115e59] disabled:opacity-50">
                        <FileDown size={15} />
                        {reportBusy ? "Preparing report…" : "Download detailed PDF"}
                      </button>
                    )}
                    {reportError && <p role="alert" className="text-xs font-semibold text-rose-800">{reportError}</p>}
                  </div>
                ) : (
                  <>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700/60">
                    From
                    <input
                      type="date"
                      value={reportFrom}
                      onChange={(event) => setReportFrom(event.target.value)}
                      className="mt-1.5 h-11 w-full rounded-2xl bg-[#eaf7f6] px-3 text-xs font-semibold text-slate-700 outline-none focus:bg-white focus:ring-2 focus:ring-teal-500/40"
                    />
                  </label>

                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700/60">
                    To
                    <input
                      type="date"
                      value={reportTo}
                      onChange={(event) => setReportTo(event.target.value)}
                      className="mt-1.5 h-11 w-full rounded-2xl bg-[#eaf7f6] px-3 text-xs font-semibold text-slate-700 outline-none focus:bg-white focus:ring-2 focus:ring-teal-500/40"
                    />
                  </label>
                </div>

                <div className="mt-4 rounded-2xl bg-teal-50 p-4">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700/70">
                    Tickets included
                  </p>
                  <p className="mt-1 text-3xl font-black text-[#0f2f3a]">
                    All matching tickets
                  </p>
                </div>

                <div className="mt-5 flex gap-2">
                  {(reportFrom || reportTo) ? (
                    <button
                      type="button"
                      onClick={resetReportFilters}
                      className="h-11 cursor-pointer rounded-2xl bg-[#eaf7f6] px-4 text-xs font-extrabold text-slate-600 hover:bg-teal-100"
                    >
                      Clear
                    </button>
                  ) : null}

                  <button
                    type="button"
                    disabled={reportBusy}
                    onClick={downloadReportPDF}
                    className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#0f766e] px-4 text-xs font-extrabold text-white shadow-md shadow-teal-700/25 hover:bg-[#115e59] disabled:opacity-50"
                  >
                    <FileDown size={15} />
                    Download PDF
                  </button>
                </div>
                  </>
                )}

                <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
                  Choose <b>Save as PDF</b> in the print window.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {loadError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-900">
            <p>{loadError}</p>
            <button type="button" disabled={loading || refreshing} onClick={() => fetchTickets(true)} className="min-h-11 rounded-xl px-3 font-semibold underline disabled:opacity-50">Try again</button>
          </div>
        )}

        {/* RESULT COUNT */}
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-bold text-teal-800/70">
            {total} matching tickets
          </p>

          {hasFilters ? (
            <p className="rounded-full bg-teal-600 px-2.5 py-0.5 text-[10.5px] font-bold text-white">
              Filters applied
            </p>
          ) : null}
        </div>

        <nav aria-label="Ticket pages" className="flex items-center gap-4 text-sm font-semibold text-teal-900">
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="underline disabled:opacity-40">Previous</button>
          <span>Page {page}</span>
          <button type="button" disabled={page * 50 >= total} onClick={() => setPage(page + 1)} className="underline disabled:opacity-40">Next</button>
        </nav>

        {/* DESKTOP TABLE */}
        <div className={`${CARD} hidden overflow-hidden lg:block`}>
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#eaf7f6]">
                {["Ticket", "Issue", "Department", "Location", "Priority", "Status", "Technician", "Created"].map(
                  (heading) => (
                    <th
                      key={heading}
                      className="px-5 py-3.5 text-left text-[10px] font-extrabold uppercase tracking-wider text-teal-700/70"
                    >
                      {heading}
                    </th>
                  )
                )}
                <th className="px-4 py-3.5" />
              </tr>
            </thead>

            <tbody className="divide-y divide-teal-50">
              {loading ? (
                [...Array(6)].map((_, index) => (
                  <tr key={index} className="animate-pulse">
                    {[...Array(9)].map((__, cell) => (
                      <td key={cell} className="px-5 py-5">
                        <div className="h-3 w-3/4 rounded bg-[#eaf7f6]" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-20 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center">
                      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-500">
                        <Ticket size={22} />
                      </div>
                      <p className="font-bold text-[#0f2f3a]">{loadError ? "Tickets unavailable" : "No tickets found"}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {loadError ? "Use Try again to reload the list." : "Try changing your search or filters."}
                      </p>
                      {hasFilters ? (
                        <button
                          type="button"
                          onClick={clearFilters}
                          className="mt-4 h-10 cursor-pointer rounded-full bg-[#0f766e] px-5 text-xs font-bold text-white transition hover:bg-[#115e59]"
                        >
                          Clear filters
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredTickets.map((ticket) => {
                  const status = getStatusStyle(ticket.status);
                  const priority = getPriorityStyle(ticket.priority);
                  const overdue =
                    !["Completed", "Closed", "Cancelled"].includes(
                      ticket.status
                    ) &&
                    Boolean(
                      ticket.isOverdue ||
                        (ticket.slaDueAt &&
                          new Date(ticket.slaDueAt).getTime() < Date.now())
                    );
                  const pin = getPinClass(overdue, ticket.priority);

                  return (
                    <tr
                      key={ticket._id}
                      onClick={() =>
                        navigate(`/admin/complaints/${ticket._id}`)
                      }
                      className="group cursor-pointer transition hover:bg-teal-50/60"
                    >
                      <td className="relative px-5 py-4">
                        {pin && (
                          <span
                            className={`absolute inset-y-2.5 left-0 w-1 rounded-r-full ${pin}`}
                          />
                        )}
                        <div className="min-w-[145px]">
                          <p className="font-mono text-[11px] font-bold tracking-wider text-teal-700/70">
                            {getTicketNumber(ticket)}
                          </p>
                          <p className="mt-0.5 max-w-[180px] truncate text-xs font-bold text-[#0f2f3a]">
                            {getTitle(ticket)}
                          </p>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div>
                          <p className="font-bold capitalize text-slate-800">
                            {ticket.category || "General"}
                          </p>
                          <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
                            {ticket.issueType || "Other"}
                          </p>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[10px] font-bold text-teal-700">
                          {formatDepartment(ticket.department)}
                        </span>
                      </td>

                      <td className="max-w-[190px] px-5 py-4">
                        <div className="flex items-start gap-1.5">
                          <MapPin
                            size={14}
                            className="mt-0.5 shrink-0 text-teal-500"
                          />
                          <span className="line-clamp-2 text-xs font-medium text-slate-600">
                            {getLocationText(ticket)}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${priority.bg} ${priority.border}`}
                        >
                          {ticket.priority || "Medium"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-tight ${status.bg} ${status.text} ${status.border}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                            {status.label}
                          </span>

                          {overdue ? (
                            <span className="adm-fade text-[9.5px] font-extrabold uppercase tracking-wide text-red-700">
                              Overdue
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        {ticket.technicianNameSnapshot ||
                        ticket.assignedTechnician?.name ? (
                          <div>
                            <p className="max-w-[150px] truncate text-xs font-bold text-slate-800">
                              {ticket.technicianNameSnapshot ||
                                ticket.assignedTechnician?.name}
                            </p>
                            <p className="text-[10px] font-medium text-slate-400">
                              Assigned
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-slate-400">
                            Unassigned
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-slate-500">
                          <Clock3 size={13} className="text-teal-500" />
                          {formatDate(ticket.createdAt)}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <ChevronRight
                          size={16}
                          className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-teal-600"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* MOBILE/TABLET CARDS */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:hidden">
          {loading ? (
            [...Array(5)].map((_, index) => (
              <div
                key={index}
                className="h-40 animate-pulse rounded-[22px] bg-white/70"
              />
            ))
          ) : filteredTickets.length === 0 ? (
            <div className={`${CARD} px-5 py-16 text-center sm:col-span-2`}>
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-500">
                <Ticket size={22} />
              </div>
              <p className="font-bold text-[#0f2f3a]">{loadError ? "Tickets unavailable" : "No tickets found"}</p>
              <p className="mt-1 text-xs text-slate-500">
                {loadError ? "Use Try again to reload the list." : "Try changing your search or filters."}
              </p>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 h-10 cursor-pointer rounded-full bg-[#0f766e] px-5 text-xs font-bold text-white transition hover:bg-[#115e59]"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            filteredTickets.map((ticket) => {
              const status = getStatusStyle(ticket.status);
              const priority = getPriorityStyle(ticket.priority);
              const overdue =
                !["Completed", "Closed", "Cancelled"].includes(ticket.status) &&
                Boolean(
                  ticket.isOverdue ||
                    (ticket.slaDueAt &&
                      new Date(ticket.slaDueAt).getTime() < Date.now())
                );
              const pin = getPinClass(overdue, ticket.priority);

              return (
                <button
                  type="button"
                  key={ticket._id}
                  onClick={() =>
                    navigate(`/admin/complaints/${ticket._id}`)
                  }
                  className={`${CARD} group relative w-full cursor-pointer overflow-hidden p-4 text-left transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500`}
                >
                  {pin && (
                    <span
                      className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${pin}`}
                    />
                  )}

                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-teal-100 px-2 py-0.5 font-mono text-[10.5px] font-bold text-teal-800">
                        {getTicketNumber(ticket)}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-1.5 py-[1px] text-[9.5px] font-bold uppercase tracking-wider ${priority.bg} ${priority.border}`}
                      >
                        {ticket.priority || "Medium"}
                      </span>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${status.bg} ${status.text} ${status.border}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                      {status.label}
                    </span>
                  </div>

                  <h2 className="mt-2.5 line-clamp-2 text-[13.5px] font-bold leading-snug text-[#0f2f3a] group-hover:text-teal-700">
                    {getTitle(ticket)}
                  </h2>

                  <p className="mt-1 text-[11.5px] font-medium capitalize text-slate-500">
                    {ticket.category || "General"} • {ticket.issueType || "Other"}
                  </p>

                  <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-2xl bg-[#f4fbfa] p-2.5">
                    <div className="flex items-start gap-1.5">
                      <Building2 size={13} className="mt-0.5 shrink-0 text-teal-500" />
                      <div className="min-w-0">
                        <p className="text-[9px] font-extrabold uppercase tracking-wider text-teal-700/60">
                          Department
                        </p>
                        <p className="mt-0.5 text-xs font-bold text-slate-700">
                          {formatDepartment(ticket.department)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-1.5">
                      <MapPin size={13} className="mt-0.5 shrink-0 text-teal-500" />
                      <div className="min-w-0">
                        <p className="text-[9px] font-extrabold uppercase tracking-wider text-teal-700/60">
                          Location
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-slate-700">
                          {getLocationText(ticket)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {overdue ? (
                    <div className="adm-fade mt-3 rounded-xl bg-red-700 px-3 py-1.5 text-[10.5px] font-bold text-white">
                      SLA overdue
                    </div>
                  ) : null}

                  <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-slate-400">
                    <span>{formatDate(ticket.createdAt)}</span>
                    <ChevronRight
                      size={15}
                      className="transition-transform group-hover:translate-x-0.5 group-hover:text-teal-600"
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
}
