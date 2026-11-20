import { useState } from "react";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  Check,
  Copy,
  Info,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
  Wrench,
} from "lucide-react";
import { SectionHeader, getInitials } from "./settingsKit";

function CopyButton({ value, label }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label}`}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-400"
    >
      {copied ? (
        <Check size={15} className="text-emerald-600" />
      ) : (
        <Copy size={15} />
      )}
    </button>
  );
}

function DetailTile({ icon: Icon, label, value, copy, theme }) {
  const empty = value === undefined || value === null || value === "";

  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${theme.iconBox}`}
      >
        <Icon size={17} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-slate-500">{label}</p>
        <p
          className={`break-words text-sm font-semibold ${
            empty ? "font-normal italic text-slate-400" : "text-slate-900"
          }`}
        >
          {empty ? "Not provided" : String(value)}
        </p>
      </div>
      {copy && !empty && <CopyButton value={value} label={label} />}
    </div>
  );
}

export default function AccountSettings({ user, details, currentRole, theme }) {
  const designation = user?.designation || user?.customDesignation;

  const tiles = [
    { icon: Mail, label: "Email", value: user?.email, copy: true },
    { icon: Building2, label: "Department", value: user?.department },
    { icon: Phone, label: "Phone", value: user?.phone },
  ];

  if (currentRole === "admin") {
    tiles.push({
      icon: BadgeCheck,
      label: "Administrator level",
      value: user?.adminLevel,
    });
    if (designation)
      tiles.push({ icon: Briefcase, label: "Designation", value: designation });
  }

  if (currentRole === "technician") {
    tiles.push({
      icon: Wrench,
      label: "Technician ID",
      value: user?.techId,
      copy: true,
    });
  }

  return (
    <div>
      <SectionHeader
        icon={UserRound}
        title="Account"
        description="The profile linked to your signed-in session."
        theme={theme}
      />

      <div
        className={`mb-4 flex items-center gap-4 rounded-2xl border border-slate-200 bg-gradient-to-br p-4 sm:p-5 ${theme.heroBg}`}
      >
        <div
          className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-xl font-extrabold text-white shadow-sm ${theme.avatar}`}
        >
          {getInitials(user?.name)}
        </div>
        <div className="min-w-0">
          <h3 className="break-words text-lg font-extrabold text-slate-900">
            {user?.name || "User"}
          </h3>
          <span
            className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full border bg-white/80 px-2.5 py-1 text-xs font-semibold ${theme.pill}`}
          >
            <ShieldCheck size={13} />
            {details?.title || "Account"}
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {tiles.map((tile) => (
          <DetailTile key={tile.label} theme={theme} {...tile} />
        ))}
      </div>

      <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-500">
        <Info size={14} className="mt-0.5 shrink-0" />
        Details come from your current session. To correct anything missing or
        wrong, contact your IIET administrator.
      </p>
    </div>
  );
}