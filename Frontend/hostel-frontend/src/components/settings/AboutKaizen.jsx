import { Bell, Building2, ClipboardList, Info, ShieldCheck, Wrench } from "lucide-react";
import BrandBar from "../BrandBar";
import { SectionHeader, getInitials } from "./settingsKit";

const features = [
  {
    icon: ClipboardList,
    title: "Maintenance tracking",
    description: "Follow each ticket from the first report to final closure.",
  },
  {
    icon: Wrench,
    title: "Work coordination",
    description: "HODs, administrators and technicians work from one shared workflow.",
  },
  {
    icon: Bell,
    title: "Status updates",
    description: "Ticket progress is surfaced through notifications and status changes.",
  },
  {
    icon: ShieldCheck,
    title: "Role-based access",
    description: "Dashboard actions follow your role and assigned permissions.",
  },
];

const DEVELOPERS = [
  "Gokul Krishna K.R",
  "Nikhil Krishnan B",
  "Nidha T.N",
  "Muhammed Faris E.M",
];

export default function AboutKaizen({ theme }) {
  return (
    <div>
      <SectionHeader
        icon={Info}
        title="About KAIZEN"
        description="The maintenance platform for IIET."
        theme={theme}
      />

      <div
        className="rounded-2xl border border-[#d6e0d1] bg-gradient-to-br from-[#fafbf5] to-[#e6f0df] p-6 sm:p-8"
      >
        <div>
          <BrandBar tone="light" size="md" tagline />
          <p className="mt-5 max-w-xl text-sm leading-7 text-slate-700">
            KAIZEN is IIET’s campus maintenance system. Department heads report issues,
            administrators assign the work, and technicians submit repairs for review.
            Each ticket shows what has happened and what comes next.
          </p>
          <span
            className={`mt-5 inline-flex max-w-full items-center gap-2 rounded-full border bg-white/80 px-3 py-1.5 text-xs font-semibold ${theme.pill}`}
          >
            <Building2 size={14} className="shrink-0" />
            Indira Gandhi Institute of Engineering and Technology
          </span>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {features.map(({ icon: Icon, title, description }) => (
          <div
            key={title}
            className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4"
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${theme.iconBox}`}
            >
              <Icon size={18} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
              <p className="mt-0.5 text-sm leading-5 text-slate-500">
                {description}
              </p>
            </div>
          </div>
        ))}
      </div>

      <h3 className="mb-3 mt-8 text-sm font-bold text-slate-900">
        Built by
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {DEVELOPERS.map((name) => (
          <div
            key={name}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3"
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white ${theme.avatar}`}
            >
              {getInitials(name)}
            </span>
            <p className="min-w-0 break-words text-sm font-bold text-slate-900">
              {name}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
