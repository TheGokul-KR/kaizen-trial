import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import api from "../services/api";

const card =
  "rounded-[22px] border border-[#d7e8e5] bg-white shadow-[0_10px_26px_-18px_rgba(13,148,136,0.35)]";

export default function AdminAdministratorAccess() {
  const [catalogue, setCatalogue] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const request = new AbortController();
    api.get("/admin/my-access", { signal: request.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.permissionProfiles?.Oversight) ||
            !Array.isArray(data?.permissionProfiles?.["Full Access"]) ||
            !data.customTicketActions) {
          throw new Error("The administrator access profiles are incomplete.");
        }
        if (!request.signal.aborted) setCatalogue(data);
      })
      .catch(() => {
        if (!request.signal.aborted) setError("Couldn’t load the administrator access profiles.");
      });
    return () => request.abort();
  }, []);

  const profiles = catalogue ? [
    ["View only", "Read tickets, technician and HOD records, and reports.", catalogue.permissionProfiles.Oversight],
    ["Custom ticket access", "Includes View only. Choose which of these ticket actions to allow.", Object.values(catalogue.customTicketActions)],
    ["Full Access", "Includes account management. Only the initial administrator can grant this profile.", catalogue.permissionProfiles["Full Access"]],
  ] : [];
  return (
    <main
      className="min-h-screen bg-[#e6f7f5] px-4 py-7 text-[#0f2f3a] antialiased sm:px-8"
      style={{
        fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <div className="mx-auto max-w-5xl">
        <Link
          to="/admin/administrators"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#47636a] transition hover:text-[#0f766e]"
        >
          <ArrowLeft size={17} /> Back to Registry
        </Link>

        <header className="overflow-hidden rounded-[22px] bg-gradient-to-br from-[#0f766e] via-[#115e59] to-[#2563a6] p-6 text-white shadow-[0_10px_26px_-14px_rgba(13,148,136,0.45)] sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b9e7df]">
            KAIZEN · Access Control
          </p>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Access Profiles &amp; Permissions
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#e0f5f1]">
            Compare the access options for administrator accounts.
          </p>
        </header>

        {!catalogue && <p className="mt-6 text-sm" role="status">{error || "Loading access profiles…"}</p>}
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {profiles.map(([name, description, permissions]) => (
            <section key={name} className={`${card} min-w-0 p-5 sm:p-6`}>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef8f7] text-[#0f766e]">
                <ShieldCheck size={26} />
              </div>
              <h2 className="mt-4 text-xl font-bold">{name}</h2>
              <p className="mt-2 text-sm leading-6 text-[#58727a]">
                {description}
              </p>
              <ul className="mt-3 space-y-2">
                {permissions.map((permission) => (
                  <li
                    key={permission}
                    className="break-words rounded-xl border border-[#e8f2f0] bg-[#f6fbfa] px-3 py-2 text-xs text-[#35545c]"
                  >
                    {permission}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <footer className="py-7 text-center text-xs text-[#82999e]">
          KAIZEN · IIET Maintenance System
        </footer>
      </div>
    </main>
  );
}
