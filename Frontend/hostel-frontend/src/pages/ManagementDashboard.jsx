import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { signOut } from "../services/sessionActions";
import { getSocket } from "../services/socket";
import KaizenMark from "../components/KaizenMark";

export default function ManagementDashboard() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [summary, list] = await Promise.all([
        api.get("/admin/management-admin/overview"),
        api.get("/admin/management-admin/tickets", { params: { page, limit: 30 } }),
      ]);
      setOverview(summary.data);
      setTickets(list.data.tickets);
      setHasMore(Boolean(list.data.hasMore));
      setError("");
    } catch {
      setError("Could not load the management dashboard.");
    }
  }, [page]);

  useEffect(() => {
    void load();
    const socket = getSocket();
    const events = ["complaintUpdated", "ticketAssigned", "ticketEscalated", "resolutionSubmitted", "resolutionVerified"];
    events.forEach(event => socket?.on(event, load));
    return () => events.forEach(event => socket?.off(event, load));
  }, [load]);

  const openTicket = async id => {
    try {
      setSelected((await api.get("/admin/management-admin/tickets/" + id)).data);
    } catch {
      setError("Could not open this ticket.");
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-5 p-6 text-slate-800">
      <header className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <KaizenMark className="kaizen-dashboard-mark h-9 w-9 shrink-0" />
          <h1 className="text-lg font-bold leading-tight sm:text-2xl">Management dashboard</h1>
        </div>
        <button type="button" className="rounded-xl border px-4 py-2" onClick={async () => {
          if (await signOut()) navigate("/login", { replace: true });
        }}>Sign out</button>
      </header>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {overview && <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["Total", "totalTickets"], ["Open", "activeTickets"], ["Completed", "completedTickets"], ["Escalated", "escalatedTickets"]].map(([label, key]) => (
          <div key={key} className="rounded-xl border bg-white p-4"><dt>{label}</dt><dd className="text-2xl font-semibold">{overview[key]}</dd></div>
        ))}
      </dl>}
      {selected && <section className="space-y-2 rounded-xl border bg-white p-4">
        <button type="button" className="float-right text-sm underline" onClick={() => setSelected(null)}>Close</button>
        <h2 className="text-lg font-semibold">{selected.title}</h2>
        <p>{selected.status} · {selected.department?.toUpperCase()}</p>
        <p className="whitespace-pre-wrap">{selected.complaintText}</p>
        {(selected.attachments || []).concat(selected.resolutionAttachments || []).map(file => (
          <p key={file._id || file.url}><a className="text-teal-800 underline" href={file.url} target="_blank" rel="noreferrer">{file.originalName || "View evidence"}</a></p>
        ))}
      </section>}
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Tickets</h2>
        {overview && !tickets.length && <p>No tickets to display.</p>}
        {tickets.map(ticket => (
          <button type="button" key={ticket._id} className="flex w-full items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 text-left hover:bg-teal-50" onClick={() => openTicket(ticket._id)}>
            <span>{ticket.ticketNumber} · {ticket.title}</span><span className="text-sm text-slate-600">{ticket.status}</span>
          </button>
        ))}
        <div className="flex gap-4">
          <button type="button" disabled={page === 1} className="underline disabled:opacity-30" onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page}</span>
          <button type="button" disabled={!hasMore} className="underline disabled:opacity-30" onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </section>
    </main>
  );
}
