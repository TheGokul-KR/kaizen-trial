import { useEffect, useRef, useState, useMemo } from "react";
import api from "../services/api";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence, animate, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Clock,
  Activity,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Zap,
  ChevronRight,
  Radar as RadarIcon,
} from "lucide-react";

/* ── animation presets ── */
const stagger = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.16 } },
};
const fadeUp = {
  hidden: { y: 5, opacity: 0 },
  visible: { y: 0, opacity: 1, transition: { duration: 0.18, ease: "easeOut" } },
};

/* Presentation only: colours tuned for the light theme */
const STATUS_CFG = {
  Pending: { color: "#b45309", bg: "#fef3c7", dot: "#f59e0b" },
  "In Progress": { color: "#0369a1", bg: "#e0f2fe", dot: "#0ea5e9" },
};
const activeStatuses = ["Pending", "Assigned", "Accepted", "In Progress", "Resolution Rejected"];
const getRoom = ticket => ticket.location?.roomNumber || ticket.location?.roomName ||
  ticket.location?.area || ticket.roomNumber || "–";

/* Presentation only: stable pseudo-random angle for a blip on the scope */
const hashId = (value) => {
  const text = String(value || "");
  let h = 7;
  for (let i = 0; i < text.length; i += 1) {
    h = (h * 31 + text.charCodeAt(i)) % 100003;
  }
  return h;
};

/* Presentation only: smooth number count-up */
function Count({ value }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);
  const previous = useRef(0);

  useEffect(() => {
    if (reduce) return;
    const controls = animate(previous.current, value, {
      duration: 0.25,
      ease: "easeOut",
      onUpdate: (v) => setShown(Math.round(v)),
    });
    previous.current = value;
    return () => controls.stop();
  }, [value, reduce]);

  return <>{String(reduce ? value : shown).padStart(2, "0")}</>;
}

function TechnicianRadar() {
  const [complaints, setComplaints] = useState([]);
  const [tick, setTick] = useState(0); // forces re-render every 5s for live age
  const [hoverId, setHoverId] = useState(null); // presentation only: scope <-> list highlight
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  useEffect(() => {
    const role = sessionStorage.getItem("role")?.toLowerCase();
    if (role !== "technician") navigate("/", { replace: true });
  }, [navigate]);

  useEffect(() => {
    const request = new AbortController();
    let loading = false;
    const refresh = async () => {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const res = await api.get("/complaints/technician", { signal: request.signal });
        if (!request.signal.aborted) setComplaints(Array.isArray(res.data) ? res.data : []);
      } catch {
        // Keep the last successful list during a temporary connection failure.
      } finally {
        loading = false;
      }
    };
    void refresh();
    const interval = setInterval(() => {
      if (document.hidden) return;
      setTick(value => value + 1);
      void refresh();
    }, 5000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      request.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const now = Date.now();

  const metrics = useMemo(() => {
    const active = complaints.filter((c) =>
      activeStatuses.includes(c.status)
    ).length;

    const highPriority = complaints.filter(
      (c) =>
        c.priority?.toLowerCase() === "high" &&
        activeStatuses.includes(c.status)
    ).length;

    const aging24 = complaints.filter((c) => {
      if (!activeStatuses.includes(c.status)) return false;
      return now - new Date(c.createdAt).getTime() > 86400000;
    }).length;

    const resolvedToday = complaints.filter((c) => {
      if (!["Completed", "Closed", "Resolved"].includes(c.status)) return false;
      const completedAt = c.completedAt || c.closedAt ||
        c.statusHistory?.findLast(entry => entry.status === "Resolved")?.changedAt;
      return Boolean(completedAt) && new Date(completedAt).toDateString() === new Date(now).toDateString();
    }).length;

    return { total: complaints.length, active, highPriority, aging24, resolvedToday };
  }, [complaints, now]);

  const activeComplaints = useMemo(
    () =>
      complaints
        .filter((c) => activeStatuses.includes(c.status))
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    [complaints]
  );

  const kpis = [
    { label: "Total queue", value: metrics.total, icon: FileText, tone: "text-slate-800", chip: "bg-slate-100 text-slate-500", bar: "#94a3b8" },
    { label: "Active now", value: metrics.active, icon: Activity, tone: "text-teal-700", chip: "bg-teal-50 text-teal-600", bar: "#14b8a6" },
    { label: "Critical", value: metrics.highPriority, icon: AlertTriangle, tone: "text-red-600", chip: "bg-red-50 text-red-500", bar: "#ef4444" },
    { label: "Aging > 24h", value: metrics.aging24, icon: Clock, tone: "text-amber-600", chip: "bg-amber-50 text-amber-600", bar: "#f59e0b" },
    { label: "Resolved today", value: metrics.resolvedToday, icon: CheckCircle2, tone: "text-emerald-600", chip: "bg-emerald-50 text-emerald-600", bar: "#10b981" },
  ];

  /* Presentation only: blips for the scope */
  const blips = activeComplaints.map((c) => {
    const ageHours = (now - new Date(c.createdAt).getTime()) / 36e5;
    const level = ageHours > 48 ? "critical" : ageHours > 24 ? "warning" : "normal";
    const h = hashId(c._id);
    const angle = ((h % 360) * Math.PI) / 180;
    const radius = 16 + Math.min(Math.max(ageHours, 0) / 72, 1) * 30; // % of the scope width
    return {
      id: c._id,
      room: getRoom(c),
      level,
      x: 50 + Math.cos(angle) * radius,
      y: 50 + Math.sin(angle) * radius,
    };
  });

  const blipColor = { critical: "#f43f5e", warning: "#fbbf24", normal: "#5eead4" };
  const criticalCount = blips.filter((b) => b.level === "critical").length;
  const warningCount = blips.filter((b) => b.level === "warning").length;
  const normalCount = blips.length - criticalCount - warningCount;

  return (
    <>
      <style>{`
        @keyframes trSweep { to { transform: rotate(360deg); } }
        @keyframes trPing { 0%{transform:scale(.8);opacity:.8} 100%{transform:scale(2.6);opacity:0} }
        @keyframes trBlink { 0%,100%{opacity:1} 50%{opacity:.35} }
        @keyframes trRing { 0%{transform:scale(.55);opacity:.55} 100%{transform:scale(1);opacity:0} }
        @keyframes trSync { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @keyframes trFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-3px)} }
        .tr-sweep { animation: trSweep 4.2s linear infinite; }
        .tr-blip-ping::before { content:''; position:absolute; inset:-5px; border-radius:50%; background:currentColor; opacity:.35; animation: trPing 2s ease-out infinite; }
        .tr-live { position: relative; display: inline-flex; }
        .tr-live::before { content: ''; position: absolute; inset: -4px; border-radius: 50%; background: rgba(239,68,68,.35); animation: trPing 1.8s ease-out infinite; }
        .tr-blink { animation: trBlink 1.5s ease-in-out infinite; }
        .tr-wave { animation: trRing 3.2s ease-out infinite; }
        .tr-sync { transform-origin: left; animation: trSync 5s linear forwards; }
        .tr-float { animation: trFloat 3.4s ease-in-out infinite; }
        .tr-grid { background-image: linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px); background-size: 28px 28px; }
        @media (prefers-reduced-motion: reduce) { .tr-sweep, .tr-blip-ping::before, .tr-live::before, .tr-blink, .tr-wave, .tr-sync, .tr-float { animation: none; } }
      `}</style>

      <div
        className="relative min-h-[100dvh] overflow-x-hidden bg-[#eaf4f6] text-slate-900 antialiased"
        style={{ fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif" }}
      >
        {/* soft background glow */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_80%_at_20%_0%,rgba(31,191,196,0.22),transparent),radial-gradient(50%_70%_at_90%_10%,rgba(14,143,154,0.15),transparent)]" />

        {/* ══ HEADER ══ */}
        <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
          <div className="relative mx-auto flex h-16 w-full max-w-[1040px] items-center justify-between px-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => navigate("/technician")}
                aria-label="Back to dashboard"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:-translate-x-0.5 hover:border-teal-300 hover:text-teal-600 active:scale-95"
              >
                <ArrowLeft size={16} />
              </button>

              <div className="min-w-0 leading-tight">
                <p className="text-[10px] font-bold text-slate-400">Live operations</p>
                <p className="truncate text-[15px] font-extrabold tracking-tight">
                  Technician <span className="text-teal-600">radar</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3.5 py-1.5">
              <span className="tr-live h-2 w-2">
                <span className="relative z-[1] block h-2 w-2 rounded-full bg-red-500" />
              </span>
              <span className="text-[10.5px] font-extrabold text-red-600">Live · 5s</span>
            </div>

            {/* sync progress: restarts every refresh */}
            <span className="absolute inset-x-0 bottom-0 h-[2px] bg-slate-200/60">
              <span
                key={tick}
                className="tr-sync block h-full bg-gradient-to-r from-[#1fbfc4] to-[#0b7f8c]"
              />
            </span>
          </div>
        </header>

        {/* ══ MAIN ══ */}
        <motion.div
          initial={reduce ? false : "hidden"}
          animate="visible"
          variants={stagger}
          className="relative mx-auto flex w-full max-w-[1040px] flex-col gap-5 px-3 pb-20 pt-5 sm:px-5"
        >
          {/* ── hero: scope + KPIs ── */}
          <motion.section
            variants={fadeUp}
            className="relative overflow-hidden rounded-[30px] bg-gradient-to-br from-[#06303a] via-[#0a4a55] to-[#0b6f7c] p-4 text-white shadow-[0_28px_60px_-28px_rgba(6,48,58,0.9)] sm:p-6"
          >
            <div aria-hidden="true" className="tr-grid pointer-events-none absolute inset-0 opacity-60" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-teal-300/10 blur-2xl" />

            <div className="relative grid items-center gap-6 md:grid-cols-[minmax(0,340px)_1fr]">
              {/* radar scope */}
              <div className="mx-auto w-full max-w-[340px]">
                <div className="relative aspect-square w-full">
                  <div className="absolute inset-0 rounded-full border border-teal-200/25 bg-[radial-gradient(circle,rgba(20,184,166,0.16),rgba(6,48,58,0.2)_70%)] shadow-[inset_0_0_50px_rgba(94,234,212,0.18)]" />
                  {[75, 50, 25].map((size) => (
                    <div
                      key={size}
                      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-teal-200/20"
                      style={{ width: `${size}%`, height: `${size}%` }}
                    />
                  ))}
                  <div className="absolute left-1/2 top-0 h-full w-px bg-teal-200/15" />
                  <div className="absolute left-0 top-1/2 h-px w-full bg-teal-200/15" />

                  {/* ripples */}
                  <span className="tr-wave absolute inset-0 rounded-full border border-teal-300/40" />
                  <span className="tr-wave absolute inset-0 rounded-full border border-teal-300/40" style={{ animationDelay: "1.6s" }} />

                  {/* sweep */}
                  <div className="tr-sweep absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 0deg, rgba(94,234,212,0) 0deg, rgba(94,234,212,0) 250deg, rgba(94,234,212,0.5) 360deg)" }} />

                  {/* centre */}
                  <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-teal-300/20 text-teal-100 ring-1 ring-teal-200/40">
                    <RadarIcon size={16} />
                  </span>

                  {/* blips */}
                  <AnimatePresence>
                    {blips.map((blip) => {
                      const hot = hoverId === blip.id;
                      return (
                        <motion.button
                          key={blip.id}
                          type="button"
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{ scale: hot ? 1.6 : 1, opacity: 1 }}
                          exit={{ scale: 0, opacity: 0 }}
                          transition={{ type: "spring", stiffness: 280, damping: 18 }}
                          onMouseEnter={() => setHoverId(blip.id)}
                          onMouseLeave={() => setHoverId(null)}
                          onFocus={() => setHoverId(blip.id)}
                          onBlur={() => setHoverId(null)}
                          onClick={() => navigate(`/technician/complaint/${blip.id}`)}
                          aria-label={`Open ticket for room ${blip.room}`}
                          className={`absolute z-10 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none ${
                            blip.level === "critical" ? "tr-blip-ping" : ""
                          }`}
                          style={{
                            left: `${blip.x}%`,
                            top: `${blip.y}%`,
                            color: blipColor[blip.level],
                            background: blipColor[blip.level],
                            boxShadow: `0 0 12px 2px ${blipColor[blip.level]}`,
                          }}
                        >
                          <AnimatePresence>
                            {hot && (
                              <motion.span
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-white px-2 py-1 text-[10px] font-extrabold text-slate-800 shadow-lg"
                              >
                                Room {blip.room}
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </motion.button>
                      );
                    })}
                  </AnimatePresence>
                </div>

                <div className="mt-4 flex items-center justify-center gap-3 text-[10.5px] font-semibold text-white/80">
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-400" />Over 48h · {criticalCount}</span>
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-300" />Over 24h · {warningCount}</span>
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-teal-300" />New · {normalCount}</span>
                </div>
              </div>

              {/* title + KPIs */}
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold ring-1 ring-white/15 backdrop-blur">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                  Scanning your queue
                </p>
                <h1 className="mt-3 text-[28px] font-extrabold leading-[1.1] tracking-tight sm:text-[38px]">
                  {activeComplaints.length === 0
                    ? "Your radar is clear"
                    : `${activeComplaints.length} ${activeComplaints.length === 1 ? "job needs" : "jobs need"} you`}
                </h1>
                <p className="mt-2 max-w-[44ch] text-[13px] leading-relaxed text-white/75">
                  Dots sit further from the centre the longer a ticket has waited. Tap a dot to open the ticket.
                </p>

                <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {kpis.map(({ label, value, icon: Icon, tone, chip, bar }, i) => (
                    <motion.div
                      key={label}
                      whileHover={{ y: -3, scale: 1.02 }}
                      transition={{ type: "spring", stiffness: 300, damping: 20 }}
                      className={`relative overflow-hidden rounded-2xl bg-white p-3.5 shadow-lg shadow-black/10 ${
                        i === 0 ? "col-span-2 sm:col-span-1" : ""
                      }`}
                    >
                      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: bar }} />
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-semibold text-slate-500">{label}</span>
                        <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${chip}`}>
                          <Icon size={13} />
                        </span>
                      </div>
                      <p className={`mt-2.5 text-[30px] font-extrabold leading-none tabular-nums tracking-tight ${tone}`}>
                        <Count value={value} />
                      </p>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </motion.section>

          {/* ── live tracker list ── */}
          <motion.div
            variants={fadeUp}
            className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_18px_40px_-28px_rgba(14,70,80,0.6)]"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-teal-50/80 to-white px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="tr-live h-2.5 w-2.5">
                  <span className="relative z-[1] block h-2.5 w-2.5 rounded-full bg-red-500" />
                </span>
                <div>
                  <p className="text-[15px] font-extrabold tracking-tight">Live activity tracker</p>
                  <p className="mt-0.5 text-[10.5px] font-medium text-slate-400">
                    Sorted oldest first · auto-refresh 5s
                  </p>
                </div>
              </div>

              <span className="rounded-full bg-teal-600 px-3.5 py-1.5 text-[11px] font-extrabold text-white shadow-sm shadow-teal-700/25">
                {activeComplaints.length} active
              </span>
            </div>

            <div className="flex flex-col gap-2.5 p-3 sm:p-4">
              {/* empty */}
              {activeComplaints.length === 0 && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="px-6 py-14 text-center"
                >
                  <div className="tr-float mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-500 ring-1 ring-emerald-100">
                    <CheckCircle2 size={28} />
                  </div>
                  <p className="text-[17px] font-extrabold text-emerald-600">All clear</p>
                  <p className="mt-1 text-[12px] text-slate-400">
                    No active complaints on radar.
                  </p>
                </motion.div>
              )}

              {/* rows */}
              <AnimatePresence>
                {activeComplaints.map((c) => {
                  const ageHours = (now - new Date(c.createdAt).getTime()) / 36e5;
                  const ageDisplay =
                    ageHours >= 24
                      ? `${(ageHours / 24).toFixed(1)}d`
                      : `${ageHours.toFixed(1)}h`;
                  const isCritical = ageHours > 48;
                  const isWarning = ageHours > 24 && !isCritical;
                  const sCfg = STATUS_CFG[c.status] || STATUS_CFG["Pending"];
                  const hot = hoverId === c._id;
                  const agePct = Math.min(Math.max(ageHours / 72, 0), 1) * 100;

                  const rowTone = isCritical
                    ? "border-red-200 bg-red-50/60"
                    : isWarning
                    ? "border-amber-200 bg-amber-50/50"
                    : "border-slate-200 bg-white";
                  const stripe = isCritical ? "#ef4444" : isWarning ? "#f59e0b" : "#14b8a6";
                  const roomTone = isCritical
                    ? "bg-red-100 text-red-600"
                    : isWarning
                    ? "bg-amber-100 text-amber-700"
                    : "bg-teal-50 text-teal-700";
                  const ageTone = isCritical
                    ? "bg-red-100 text-red-600"
                    : isWarning
                    ? "bg-amber-100 text-amber-700"
                    : "bg-slate-100 text-slate-500";

                  return (
                    <button
                      type="button"
                      key={c._id}
                      onMouseEnter={() => setHoverId(c._id)}
                      onMouseLeave={() => setHoverId(null)}
                      onClick={() => navigate(`/technician/complaint/${c._id}`)}
                      className={`group relative flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border p-3.5 pl-5 text-left transition duration-150 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-[0_14px_28px_-18px_rgba(14,143,154,0.7)] ${rowTone} ${
                        hot ? "ring-2 ring-teal-400/60" : ""
                      }`}
                    >
                      <span
                        className="absolute inset-y-0 left-0 w-1.5 transition-all group-hover:w-2"
                        style={{ background: stripe }}
                      />

                      <div className="flex min-w-0 flex-1 items-center gap-3.5">
                        <div
                          className={`flex h-[54px] min-w-[54px] shrink-0 flex-col items-center justify-center rounded-2xl transition group-hover:scale-105 ${roomTone}`}
                        >
                          <span className="text-[8px] font-bold opacity-60">ROOM</span>
                          <span className="text-[16px] font-extrabold leading-none tabular-nums">
                            {getRoom(c)}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="mb-1.5 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700">
                              {c.category}
                            </span>

                            <span
                              className="inline-flex items-center gap-1.5 rounded-full px-2 py-[3px] text-[9.5px] font-extrabold tracking-wide"
                              style={{ background: sCfg.bg, color: sCfg.color }}
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ background: sCfg.dot }}
                              />
                              {c.status.toUpperCase()}
                            </span>

                            {isCritical && (
                              <span className="tr-blink inline-flex items-center gap-1 text-[9.5px] font-extrabold tracking-wide text-red-600">
                                <AlertTriangle size={10} /> ACTION REQUIRED
                              </span>
                            )}
                          </div>

                          <p className="truncate text-[12.5px] font-medium text-slate-500">
                            {c.complaintText}
                          </p>

                          {/* waiting-time bar */}
                          <div className="mt-2 h-1 w-full max-w-[220px] overflow-hidden rounded-full bg-slate-200/70">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${agePct}%` }}
                              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                              className="h-full rounded-full"
                              style={{ background: stripe }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold tabular-nums ${ageTone}`}
                        >
                          <Clock size={11} />
                          {ageDisplay}
                        </span>
                        <ChevronRight
                          size={16}
                          className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-teal-500"
                        />
                      </div>
                    </button>
                  );
                })}
              </AnimatePresence>
            </div>
          </motion.div>

          {/* footer note */}
          <motion.div
            variants={fadeUp}
            className="flex items-start gap-2.5 rounded-2xl border border-teal-100 bg-white/70 px-4 py-3 backdrop-blur"
          >
            <Zap size={13} className="mt-0.5 shrink-0 text-teal-600" />
            <span className="text-[11px] font-medium leading-relaxed text-teal-800/80">
              Data auto-refreshes every 5 seconds. Complaints older than 24h are
              flagged. Older than 48h are critical.
            </span>
          </motion.div>
        </motion.div>
      </div>
    </>
  );
}

export default TechnicianRadar;
