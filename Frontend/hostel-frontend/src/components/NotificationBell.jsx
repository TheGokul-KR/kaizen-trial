import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Bell, CheckCheck, ChevronRight, X } from "lucide-react";

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });
const activityFields = {
  Assigned: "assignedAt",
  "In Progress": "technicianStartedAt",
  "Resolution Submitted": "resolutionSubmittedAt",
  "Resolution Rejected": "hodResolutionDecisionAt",
  Completed: "completedAt",
  Closed: "closedAt",
};
const statusTones = {
  Assigned: "bg-teal-100 text-teal-900",
  Accepted: "bg-sky-100 text-sky-900",
  "In Progress": "bg-sky-100 text-sky-900",
  "Resolution Submitted": "bg-violet-100 text-violet-900",
  "Resolution Rejected": "bg-rose-100 text-rose-900",
  Completed: "bg-emerald-100 text-emerald-900",
  Closed: "bg-slate-100 text-slate-700",
};

function readSeen(storageKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (Array.isArray(saved?.keys) && Array.isArray(saved.previousIds)) return saved;
    const previousIds = JSON.parse(localStorage.getItem("seen_notifications") || "[]");
    return { keys: [], previousIds: Array.isArray(previousIds) ? previousIds : [], migratedAt: Date.now() };
  } catch {
    return { keys: [], previousIds: [], migratedAt: 0 };
  }
}

export default function NotificationBell({ complaints = [], userId }) {
  const storageKey = `kaizen:seen-ticket-activity:${userId}`;
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => readSeen(storageKey));
  const trigger = useRef(null);
  const closeButton = useRef(null);
  const panel = useRef(null);
  const panelId = useId();
  const headingId = useId();

  const items = useMemo(() => complaints.map(ticket => {
    const status = ticket.status || "Updated";
    const acceptedAt = status === "Accepted" && ticket.timeline?.findLast(event => event.action === "TICKET_ACCEPTED")?.createdAt;
    const activity = ticket[activityFields[status]] || acceptedAt || ticket.updatedAt || ticket.createdAt;
    const time = Date.parse(activity) || 0;
    return { ticket, status, time, key: `${ticket._id}:${status}:${time}` };
  }).sort((a, b) => b.time - a.time).slice(0, 10), [complaints]);
  const isRead = ({ ticket, time, key }) => seen.keys.includes(key)
    || (time <= seen.migratedAt && seen.previousIds.includes(ticket._id));
  const unread = items.filter(item => !isRead(item)).length;

  function markSeen(keys) {
    setSeen(previous => ({ ...previous, keys: [...new Set([...previous.keys, ...keys])].slice(-200) }));
  }

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(seen));
    } catch {
      // Keep the read state for this visit if browser storage is unavailable.
    }
  }, [storageKey, seen]);

  function closePanel() {
    setOpen(false);
    trigger.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    function positionPanel() {
      const bounds = trigger.current?.getBoundingClientRect();
      if (!bounds || !panel.current) return;
      const top = Math.max(8, bounds.bottom + 10);
      const right = Math.min(window.innerWidth - panel.current.offsetWidth - 12, window.innerWidth - bounds.right);
      panel.current.style.setProperty("--notifications-top", top + "px");
      panel.current.style.right = Math.max(12, right) + "px";
    }

    function onKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    }

    positionPanel();
    closeButton.current?.focus();
    window.addEventListener("resize", positionPanel);
    window.addEventListener("scroll", positionPanel, { passive: true });
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("resize", positionPanel);
      window.removeEventListener("scroll", positionPanel);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(!open)}
        className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${open ? "border-teal-300 bg-teal-50 text-teal-800" : "border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"}`}
      >
        <Bell size={18} aria-hidden="true" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-4 rounded-full border-2 border-white bg-teal-700 px-1 text-[10px] font-bold leading-4 text-white">
            {unread}
          </span>
        )}
      </button>

      {open && createPortal(
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[60]" onClick={closePanel} />
          <section
            ref={panel}
            id={panelId}
            aria-labelledby={headingId}
            className="fixed right-3 top-[var(--notifications-top,4rem)] z-[61] flex max-h-[min(28rem,calc(100dvh-var(--notifications-top,4rem)-0.75rem-env(safe-area-inset-bottom)))] w-[min(23rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-teal-100 bg-white text-slate-900 shadow-[0_22px_50px_-18px_rgba(15,67,75,0.42)]"
            style={{ fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif" }}
          >
            <div className="flex shrink-0 items-center gap-2 border-b border-teal-100 bg-[#eef7f8] px-3 py-2">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-800">
                <Bell size={17} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 id={headingId} className="text-sm font-extrabold leading-tight">Notifications</h2>
                <p className="mt-0.5 text-xs text-slate-600" aria-live="polite">
                  {unread ? `${unread} unread` : "All caught up"}
                </p>
              </div>
              <button ref={closeButton} type="button" onClick={closePanel} aria-label="Close notifications"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-600 hover:bg-white hover:text-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600">
                <X size={19} aria-hidden="true" />
              </button>
            </div>
            {items.length ? (
              <ul className="min-h-0 divide-y divide-slate-100 overflow-y-auto overscroll-contain">
                {items.map(item => {
                  const { ticket, status, time, key } = item;
                  const isUnread = !isRead(item);
                  const date = new Date(time);
                  const timestamp = time ? dateFormat.format(date) : "";
                  const location = ticket.location?.roomName || ticket.location?.roomNumber || ticket.roomNumber || ticket.location?.area;
                  return (
                    <li key={ticket._id}>
                      <Link to={`/technician/complaint/${ticket._id}`}
                        onClick={() => { markSeen([key]); setOpen(false); }}
                        className={`flex items-start gap-2.5 px-3 py-3 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 ${isUnread ? "bg-teal-50/55" : ""}`}
                      >
                        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${isUnread ? "bg-teal-600" : "bg-slate-200"}`} aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            {isUnread && <span className="sr-only">Unread.</span>}
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusTones[status] || "bg-slate-100 text-slate-700"}`}>{status}</span>
                            {timestamp && <time dateTime={date.toISOString()} className="text-[11px] text-slate-500">{timestamp}</time>}
                          </div>
                          <p className="mt-1.5 line-clamp-2 break-words text-sm font-semibold leading-snug text-slate-800">
                            {ticket.title || ticket.complaintText || "Maintenance ticket"}
                          </p>
                          {(ticket.ticketNumber || location) && (
                            <p className="mt-1 truncate text-xs text-slate-600">{[ticket.ticketNumber, location].filter(Boolean).join(" · ")}</p>
                          )}
                        </div>
                        <ChevronRight size={16} className="mt-1 shrink-0 text-teal-600" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-4 py-7 text-center text-sm text-slate-600">No notifications yet.</p>
            )}
            <div className="shrink-0 border-t border-teal-100 bg-white px-3 py-1">
              <button type="button" onClick={() => markSeen(items.map(item => item.key))} disabled={!unread}
                className="flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-teal-800 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600 disabled:text-slate-500 disabled:hover:bg-transparent">
                <CheckCheck size={16} aria-hidden="true" />
                Mark all as read
              </button>
            </div>
          </section>
        </>,
        document.body
      )}
    </>
  );
}
