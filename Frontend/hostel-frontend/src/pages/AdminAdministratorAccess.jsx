import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck, LockKeyhole } from "lucide-react";

const profiles = [
  {
    name: "Oversight",
    description: "Read-oriented access for institutional oversight.",
    permissions: [
      "dashboard.view", "tickets.view", "technicians.view",
      "hods.view", "oversight.view", "oversight.reports",
    ],
  },
  {
    name: "Full Access",
    description: "All permissions configured for administrator accounts.",
    permissions: [
      "dashboard.view", "tickets.view", "tickets.assign", "tickets.update",
      "tickets.close", "tickets.escalate", "technicians.view",
      "technicians.manage", "hods.view", "hods.manage", "admins.view",
      "admins.create", "admins.edit", "admins.deactivate",
      "permissions.view", "permissions.assign", "oversight.view",
      "oversight.reports", "approvals.review", "approvals.approve",
      "approvals.reject",
    ],
  },
];

const card =
  "rounded-[22px] border border-[#d7e8e5] bg-white shadow-[0_10px_26px_-18px_rgba(13,148,136,0.35)]";

export default function AdminAdministratorAccess() {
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
            Review the predefined profiles used by administrator accounts.
          </p>
        </header>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {profiles.map((profile) => (
            <section key={profile.name} className={`${card} min-w-0 p-5 sm:p-6`}>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef8f7] text-[#0f766e]">
                <ShieldCheck size={26} />
              </div>
              <h2 className="mt-4 text-xl font-bold">{profile.name}</h2>
              <p className="mt-2 text-sm leading-6 text-[#58727a]">
                {profile.description}
              </p>
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#e8f2f0] pt-4">
                <span className="text-sm font-semibold text-[#35545c]">
                  Configured permissions
                </span>
                <span className="rounded-full bg-[#eef8f7] px-3 py-1 text-sm font-extrabold text-[#0f766e]">
                  {profile.permissions.length}
                </span>
              </div>
              <ul className="mt-3 space-y-2">
                {profile.permissions.map((permission) => (
                  <li
                    key={permission}
                    className="break-all rounded-xl border border-[#e8f2f0] bg-[#f6fbfa] px-3 py-2 font-mono text-xs text-[#35545c]"
                  >
                    {permission}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="mt-5 flex items-start gap-3 rounded-[18px] border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          <LockKeyhole size={19} className="mt-0.5 shrink-0" />
          <p>
            This page documents the existing profiles; it does not change
            server permissions. The backend remains responsible for validating
            all permission assignments.
          </p>
        </div>

        <footer className="py-7 text-center text-xs text-[#82999e]">
          KAIZEN · IIET Maintenance System
        </footer>
      </div>
    </main>
  );
}
