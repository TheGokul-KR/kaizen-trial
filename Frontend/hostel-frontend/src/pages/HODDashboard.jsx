import { signOut } from "../services/sessionActions";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import PushNotificationControl from "../components/PushNotificationControl";

import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronRight,
  FilePlus2,
  Home,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Ticket,
  X,
  Settings,

} from "lucide-react";
import KaizenMark from "../components/KaizenMark";


import api from "../services/api";
import { getSocket } from "../services/socket";

/* =========================================================
   STATUS CONFIGURATION
========================================================= */

const STATUS_GROUPS = {
  // Kept for older tickets that are still in the previous workflow.
  review: ["HOD Review"],
  returned: ["Returned to HOD"],
  admin: ["Admin Review", "Verified", "Ready for Assignment"],
  active: ["Assigned", "Accepted", "In Progress"],
  resolution: ["Resolution Submitted", "Resolution Rejected"],
  completed: ["Completed", "Closed"],
};

/* =========================================================
   STATUS STYLE
========================================================= */

const statusStyle = (status) => {
  if (status === "HOD Review") return { cls: "bg-amber-50 text-amber-700", dot: "#f59e0b" };
  if (status === "Returned to HOD") return { cls: "bg-orange-50 text-orange-700", dot: "#f97316" };
  if (["Completed", "Closed"].includes(status)) return { cls: "bg-emerald-50 text-emerald-700", dot: "#10b981" };
  if (["Assigned", "Accepted", "In Progress"].includes(status)) return { cls: "bg-blue-50 text-blue-700", dot: "#3b82f6" };
  if (status === "Resolution Submitted") return { cls: "bg-violet-50 text-violet-700", dot: "#8b5cf6" };
  if (status === "Resolution Rejected") return { cls: "bg-rose-50 text-rose-700", dot: "#ef4444" };
  if (["Admin Review", "Verified", "Ready for Assignment"].includes(status)) {
    return { cls: "bg-indigo-50 text-indigo-700", dot: "#6366f1" };
  }
  return { cls: "bg-slate-100 text-slate-700", dot: "#64748b" };
};

const PRIORITY_STYLE = {
  Low: "bg-teal-50 text-teal-700",
  Medium: "bg-violet-50 text-violet-700",
  High: "bg-orange-50 text-orange-700",
  Critical: "bg-red-50 text-red-700",
};

/* =========================================================
   DATE FORMAT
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

/* =========================================================
   SMALL UI
========================================================= */

const CARD = "rounded-[24px] bg-white shadow-[0_10px_30px_-14px_rgba(70,40,160,0.22)]";

function Ping({ className = "bg-emerald-400" }) {
  return (
    <span className="relative flex h-2 w-2 shrink-0">
      <span
        className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-70 motion-reduce:animate-none ${className}`}
      />
      <span className={`relative inline-flex h-2 w-2 rounded-full ${className}`} />
    </span>
  );
}

function Blink({ children, className = "", duration = 1 }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      className={className}
      animate={reduce ? undefined : { opacity: [1, 0.3, 1] }}
      transition={reduce ? undefined : { repeat: Infinity, duration, ease: "easeInOut" }}
    >
      {children}
    </motion.span>
  );
}

function CountUp({ value }) {
  const reduce = useReducedMotion();
  const target = Number(value);
  const [display, setDisplay] = useState(Number.isFinite(target) ? target : value);
  const fromRef = useRef(0);

  useEffect(() => {
    if (!Number.isFinite(target) || reduce) {
      setDisplay(Number.isFinite(target) ? target : value);
      fromRef.current = Number.isFinite(target) ? target : 0;
      return undefined;
    }
    const from = fromRef.current;
    const start = performance.now();
    const duration = 600;
    let frame;
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (target - from) * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        fromRef.current = target;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, reduce, value]);

  return <>{display}</>;
}

/* =========================================================
   MAIN COMPONENT
========================================================= */

export default function HODDashboard() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const searchRef = useRef(null);

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  /* =======================================================
     USER INFO
  ======================================================= */

  const hodName = sessionStorage.getItem("name") || "HOD";
  const department = (sessionStorage.getItem("department") || "").toUpperCase();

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

  /* =======================================================
     FETCH TICKETS
  ======================================================= */

  const fetchTickets = async (silent = false) => {
    if (!silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    setError("");

    try {
      const response = await api.get("/complaints/my");

      const data = Array.isArray(response.data)
        ? response.data
        : response.data?.tickets || response.data?.complaints || [];

      setTickets(data);
    } catch (err) {
      console.error("HOD tickets load failed:", err);
      setError(
        err.response?.data?.message || "Unable to load your department tickets."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  /* =======================================================
     INITIAL LOAD
  ======================================================= */

  useEffect(() => {
    fetchTickets();
  }, []);

  /* =======================================================
     SOCKET REAL-TIME UPDATES
  ======================================================= */

  useEffect(() => {
    const socket = getSocket();

    if (!socket) {
      return;
    }

    const refreshForTicket = () => fetchTickets(true);

    const events = [
      "complaintUpdated",
      "ticketReturned",
      "ticketAssigned",
      "ticketReopened",
      "resolutionSubmitted",
      "resolutionRejected",
      "resolutionVerified",
      "ticketClosed",

      // HOD workflow events
      "ticketForwardedToAdmin",
      "hodCorrectionRequired",
    ];

    events.forEach((event) => {
      socket.on(event, refreshForTicket);
    });

    return () => {
      events.forEach((event) => {
        socket.off(event, refreshForTicket);
      });
    };
  }, []);

  /* =======================================================
     SEARCH
  ======================================================= */

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return tickets;
    }

    return tickets.filter((ticket) => {
      const location = ticket.location || {};

      const searchableValues = [
        ticket.ticketNumber,
        ticket.title,
        ticket.complaintText,
        ticket.status,
        ticket.priority,
        ticket.category,
        ticket.subCategory,
        ticket.issueType,
        ticket.department,

        location.floor,
        location.area,
        location.roomName,
        location.roomNumber,
        location.locationRemarks,

        ticket.classroom?.className,

        ticket.createdByName,
        ticket.reportSource,
        ticket.reportSourceName,

        ticket.studentDetails?.name,
        ticket.studentDetails?.registerNumber,
      ];

      return searchableValues
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [tickets, search]);

  /* =======================================================
     STATISTICS
  ======================================================= */

  const stats = useMemo(() => {
    const count = (group) =>
      tickets.filter((ticket) => STATUS_GROUPS[group].includes(ticket.status)).length;

    return {
      total: tickets.length,
      review: count("review"),
      returned: count("returned"),
      admin: count("admin"),
      active: count("active"),
      resolution: count("resolution"),
      completed: count("completed"),
    };
  }, [tickets]);

  const donePct =
    stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

  /* =======================================================
     LOGOUT
  ======================================================= */

  const logout = async () => {
    if (await signOut()) navigate("/login", { replace: true });
  };

  const focusSearch = () => {
    searchRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => searchRef.current?.focus(), 350);
  };

  const kpis = [
    { label: "Total tickets", value: stats.total, icon: Ticket, sub: "All tickets", subColor: "text-[#8b8aa5]", chip: "bg-violet-100 text-violet-600" },
    { label: "Awaiting admin", value: stats.admin, icon: Building2, sub: "With administration", subColor: "text-indigo-600", chip: "bg-indigo-100 text-indigo-600" },
    { label: "Returned", value: stats.returned, icon: RotateCcw, sub: "Needs correction", subColor: "text-orange-600", chip: "bg-orange-100 text-orange-600" },
    { label: "Active work", value: stats.active + stats.resolution, icon: Activity, sub: "In progress", subColor: "text-blue-600", chip: "bg-blue-100 text-blue-600" },
    { label: "Completed", value: stats.completed, icon: CheckCircle2, sub: `${donePct}% of total`, subColor: "text-emerald-600", chip: "bg-emerald-100 text-emerald-600" },
  ];

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <div
      className="min-h-dvh bg-[#f3f1f9] text-[#1c1c3d] antialiased"
      style={{
        colorScheme: "light",
        color: "#1c1c3d",
        fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <style>{`.adm-ns{scrollbar-width:none;-ms-overflow-style:none}.adm-ns::-webkit-scrollbar{display:none}`}</style>

      {/* HERO */}
      <header className="relative overflow-hidden bg-[#7438f0] pb-16 pt-[calc(1rem+env(safe-area-inset-top))] text-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -right-10 top-8 h-40 w-40 rounded-full bg-[#5b21d6]/60" />
          <div className="absolute right-10 top-24 h-28 w-14 rotate-[18deg] rounded-full bg-cyan-400/50" />
          <div className="absolute right-24 top-14 h-24 w-10 -rotate-[12deg] rounded-full bg-indigo-300/40" />
          <div className="absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-fuchsia-400/20" />
        </div>

        <div className="relative mx-auto w-full max-w-md px-4 lg:max-w-6xl">
<div className="flex min-w-0 items-center gap-3">
  <KaizenMark variant="tile" className="h-10 w-10 shrink-0" />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-bold">Departmental Portal</p>
              <p className="truncate text-[11px] text-white/70">
                {hodName}
                {department ? ` · ${department}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchTickets(true)}
              disabled={refreshing}
              title="Refresh Dashboard"
              className="flex h-9 items-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-semibold backdrop-blur active:scale-95 disabled:opacity-60"
            >
              <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Syncing" : "Live"}
              <Ping />
            </button>

            <Link
  to="/hod/settings"
  aria-label="Open settings"
  title="Settings"
  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white transition hover:bg-white/25 active:scale-95"
>
  <Settings size={17} />
</Link>

          </div>

          <div className="mt-5 flex items-end justify-between gap-3">
            <div>
              <p className="text-5xl font-extrabold tabular-nums leading-none tracking-tight">
                {loading ? (
                  <span className="inline-block h-11 w-20 animate-pulse rounded-xl bg-white/20" />
                ) : (
                  <CountUp value={stats.total} />
                )}
              </p>
              <p className="mt-2 text-[12px] font-medium text-white/75">
                My department tickets
              </p>
            </div>

<div className="flex flex-wrap items-center justify-end gap-2">
  <PushNotificationControl />

  <Link
    to="/hod/tickets/new"
    className="hidden h-10 items-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-[#7438f0] shadow-lg shadow-black/10 active:scale-95 sm:inline-flex"
  >
    <FilePlus2 size={15} />
    Create Ticket
  </Link>

  <button
    type="button"
    onClick={focusSearch}
    aria-label="Search tickets"
    className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 backdrop-blur active:scale-95"
  >
    <Search size={17} />
  </button>

  <button
    type="button"
    onClick={logout}
    aria-label="Sign out"
    title="Sign Out"
    className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 backdrop-blur active:scale-95"
  >
    <LogOut size={17} />
  </button>
</div>
          </div>
        </div>
      </header>


      

      <main className="relative mx-auto -mt-11 w-full max-w-md space-y-3 px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] lg:max-w-6xl">
        {/* KPI CARDS */}
        <div className="adm-ns -mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
          {kpis.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className={`${CARD} min-w-[148px] shrink-0 snap-start p-3.5 lg:min-w-0`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-semibold text-[#6b6a88]">{item.label}</p>
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${item.chip}`}>
                    <Icon size={12} />
                  </span>
                </div>
                <p className="mt-1.5 text-[28px] font-extrabold tabular-nums leading-none">
                  {loading ? (
                    <span className="inline-block h-7 w-10 animate-pulse rounded bg-[#f1edfb]" />
                  ) : (
                    <CountUp value={item.value} />
                  )}
                </p>
                <p className={`mt-1.5 truncate text-[11px] font-semibold ${item.subColor}`}>
                  {item.sub}
                </p>
              </div>
            );
          })}
        </div>

        {/* RETURNED ALERT */}
        {stats.returned > 0 && (
          <motion.button
            type="button"
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={() => {
              setSearch("Returned to HOD");
              focusSearch();
            }}
            className="relative flex w-full items-center gap-3 overflow-hidden rounded-[20px] bg-[#ffe9d6] p-2.5 text-left ring-2 ring-orange-400/70"
          >
            {!reduce && (
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-orange-400/15"
                animate={{ opacity: [0, 1, 0] }}
                transition={{ repeat: Infinity, duration: 1.4 }}
              />
            )}
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-orange-600">
              <Blink duration={0.9}>
                <AlertCircle size={18} />
              </Blink>
            </span>
            <span className="relative min-w-0 flex-1">
              <span className="block text-[13px] font-bold text-[#5a2a05]">
                {stats.returned} returned ticket{stats.returned === 1 ? "" : "s"}
              </span>
              <span className="block text-[11px] text-[#a2570f]">
                {stats.returned === 1 ? "Requires" : "Require"} correction or resubmission
              </span>
            </span>
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white">
              <ChevronRight size={16} />
            </span>
          </motion.button>
        )}

        {/* SEARCH */}
        <div className={`${CARD} p-2`}>
          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a9a8bd]" />
            <input
              ref={searchRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search ticket number, title, status, location, department..."
              className="h-11 w-full rounded-2xl bg-[#f3f1f9] pl-10 pr-10 text-xs font-medium outline-none placeholder:text-[#a9a8bd] focus:ring-2 focus:ring-[#7438f0]/30"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#8b8aa5] shadow-sm"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* ERROR */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-2.5 rounded-2xl bg-red-50 p-3 shadow-sm">
                <AlertCircle size={16} className="shrink-0 text-red-600" />
                <p className="flex-1 text-xs font-semibold text-red-800">{error}</p>
                <button
                  type="button"
                  onClick={() => fetchTickets(true)}
                  className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-red-700"
                >
                  Retry
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* LIST HEADER */}
        <div className="flex items-center justify-between px-1 pt-1">
          <h2 className="text-[15px] font-bold">My department tickets</h2>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#7438f0] shadow-sm">
            {filteredTickets.length}
          </span>
        </div>

        {/* TICKET LIST */}
        {loading ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {[1, 2, 3].map((item) => (
              <div key={item} className={`${CARD} animate-pulse space-y-2.5 p-4`}>
                <div className="h-3 w-28 rounded bg-[#f1edfb]" />
                <div className="h-4 w-3/4 rounded bg-[#f1edfb]" />
                <div className="h-3 w-full rounded bg-[#f1edfb]" />
                <div className="h-3 w-1/2 rounded bg-[#f1edfb]" />
              </div>
            ))}
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className={`${CARD} px-5 py-14 text-center`}>
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#f3f1f9] text-[#a9a8bd]">
              <Ticket size={24} />
            </div>
            <p className="text-base font-bold">
              {tickets.length ? "No matching tickets found" : "No tickets yet"}
            </p>
            <p className="mt-1 text-xs text-[#8b8aa5]">
              {tickets.length
                ? "Try searching for another keyword or ticket ID."
                : "Create the first official ticket for your department."}
            </p>
            {!tickets.length && (
              <Link
                to="/hod/tickets/new"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#7438f0] px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-violet-500/30 active:scale-95"
              >
                <FilePlus2 size={15} />
                Create Ticket
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {filteredTickets.map((ticket, index) => {
              const location = [
                ticket.location?.floor,
                ticket.location?.area,
                ticket.location?.roomName || ticket.location?.roomNumber,
              ]
                .filter(Boolean)
                .join(" · ");

              const style = statusStyle(ticket.status);
              const isReturned = ticket.status === "Returned to HOD";

              return (
                <motion.div
                  key={ticket._id}
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index, 8) * 0.03 }}
                  whileTap={{ scale: 0.985 }}
                >
                  <Link
                    to={`/hod/tickets/${ticket._id}`}
                    className={`group relative block overflow-hidden p-4 transition-shadow hover:shadow-[0_14px_34px_-14px_rgba(70,40,160,0.35)] ${CARD} ${
                      isReturned ? "bg-[#fff6ee] ring-1 ring-orange-300" : ""
                    }`}
                  >
                    {isReturned && (
                      <Blink
                        duration={1.2}
                        className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-orange-500"
                      />
                    )}

                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-[#f3eeff] px-2 py-0.5 font-mono text-[11px] font-bold text-[#7438f0]">
                          {ticket.ticketNumber || `#${String(ticket._id).slice(-8)}`}
                        </span>
                        {ticket.priority && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              PRIORITY_STYLE[ticket.priority] || "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {ticket.priority}
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold ${style.cls}`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: style.dot }} />
                        {ticket.status || "Unknown"}
                      </span>
                    </div>

                    <h3 className="mt-2.5 truncate text-sm font-bold transition-colors group-hover:text-[#7438f0]">
                      {ticket.title || "Untitled ticket"}
                    </h3>

                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#6b6a88]">
                      {ticket.complaintText || "No description provided."}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#f1edfb] pt-2.5">
                      <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[11px] font-medium text-[#8b8aa5]">
                        {ticket.issueType && <span>{ticket.issueType}</span>}
                        {location && (
                          <>
                            <span>·</span>
                            <span className="truncate">{location}</span>
                          </>
                        )}
                        {ticket.department && (
                          <>
                            <span>·</span>
                            <span>{String(ticket.department).toUpperCase()}</span>
                          </>
                        )}
                      </p>
                      <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold tabular-nums text-[#a9a8bd]">
                        {formatDate(ticket.createdAt)}
                        <ChevronRight
                          size={14}
                          className="transition-transform group-hover:translate-x-0.5"
                        />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>

      {/* BOTTOM NAV WITH CENTER CREATE BUTTON */}
      <nav className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md">
        <div className="relative grid grid-cols-5 items-end rounded-[28px] bg-white px-2 pb-2 pt-2.5 shadow-[0_12px_36px_-10px_rgba(60,30,150,0.35)]">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex flex-col items-center gap-1 py-0.5 active:scale-95"
          >
            <span className="flex h-8 w-10 items-center justify-center rounded-xl bg-[#efe8ff] text-[#7438f0]">
              <Home size={18} />
            </span>
            <span className="text-[10px] font-semibold text-[#7438f0]">Home</span>
          </button>

          <button
            type="button"
            onClick={focusSearch}
            className="flex flex-col items-center gap-1 py-0.5 active:scale-95"
          >
            <span className="flex h-8 w-10 items-center justify-center rounded-xl text-[#a9a8bd]">
              <Search size={18} />
            </span>
            <span className="text-[10px] font-semibold text-[#a9a8bd]">Search</span>
          </button>

          <div className="relative flex justify-center">
            <motion.div whileTap={{ scale: 0.92 }} className="absolute -top-9">
              <Link
                to="/hod/tickets/new"
                aria-label="Create Ticket"
                className="flex h-14 w-14 items-center justify-center rounded-full bg-[#27315a] text-white shadow-lg shadow-[#27315a]/40 ring-[5px] ring-white"
              >
                <Plus size={24} />
              </Link>
            </motion.div>
            <span className="invisible py-1 text-[10px]">.</span>
          </div>

          <button
            type="button"
            onClick={() => fetchTickets(true)}
            disabled={refreshing}
            className="flex flex-col items-center gap-1 py-0.5 active:scale-95 disabled:opacity-60"
          >
            <span className="flex h-8 w-10 items-center justify-center rounded-xl text-[#a9a8bd]">
              <RefreshCw size={18} className={refreshing ? "animate-spin" : ""} />
            </span>
            <span className="text-[10px] font-semibold text-[#a9a8bd]">Refresh</span>
          </button>

          <button
            type="button"
            onClick={logout}
            className="flex flex-col items-center gap-1 py-0.5 active:scale-95"
          >
            <span className="flex h-8 w-10 items-center justify-center rounded-xl text-[#a9a8bd]">
              <LogOut size={18} />
            </span>
            <span className="text-[10px] font-semibold text-[#a9a8bd]">Sign out</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
