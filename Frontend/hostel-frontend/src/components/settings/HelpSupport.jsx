import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronDown, CircleHelp, Copy, Mail } from "lucide-react";
import { SectionHeader } from "./settingsKit";

const STAGES = [
  "Reported",
  "Verified",
  "Assigned",
  "In progress",
  "Resolved",
  "Closed",
];

const FAQ = [
  {
    q: "How do I change my password?",
    a: "Open Settings, choose Security, and enter your current password followed by the new one.",
  },
  {
    q: "A ticket looks stuck. What should I do?",
    a: "Check the current stage above to see who it is waiting on, then contact your IIET administrator and include the ticket reference.",
  },
  {
    q: "My name, department or phone is wrong.",
    a: "Profile details are managed by administrators. Contact them with the correction you need.",
  },
  {
    q: "I am not receiving alerts.",
    a: "Open Settings, choose Notifications, and check that browser notifications are allowed for this site.",
  },
];

const SUPPORT_EMAIL = "thegokul.pc@gmail.com";

export default function HelpSupport({ details, theme }) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(0);
  const [copied, setCopied] = useState(false);

  const owned = details?.stages || [];
  const responsibilities = details?.responsibilities || [];

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div>
      <SectionHeader
        icon={CircleHelp}
        title="Help & Support"
        description={`How tickets move, and where you fit as ${
          details?.title ? `a ${details.title}` : "a user"
        }.`}
        theme={theme}
      />

      {/* Ticket lifecycle: the one orchestrated moment on this page */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {STAGES.map((stage, index) => {
          const mine = owned.includes(index);
          return (
            <motion.div
              key={stage}
              initial={reduce ? false : { opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: reduce ? 0 : index * 0.07, duration: 0.3 }}
              className={`relative rounded-xl border p-3 ${
                mine ? theme.softBox : "border-slate-200 bg-white"
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                  mine ? `${theme.avatar} text-white` : "bg-slate-100 text-slate-500"
                }`}
              >
                {index + 1}
              </span>
              <p
                className={`mt-2 text-sm font-bold ${
                  mine ? "text-slate-900" : "text-slate-600"
                }`}
              >
                {stage}
              </p>
              <p className={`text-xs ${mine ? theme.strong : "text-transparent"}`}>
                Your step
              </p>
            </motion.div>
          );
        })}
      </div>

      <h3 className="mb-3 mt-8 text-sm font-bold text-slate-900">
        What you do in KAIZEN
      </h3>
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {responsibilities.map(([title, description]) => (
          <li key={title} className="flex items-start gap-3 p-3.5">
            <Check size={17} className={`mt-0.5 shrink-0 ${theme.icon}`} />
            <p className="text-sm leading-6 text-slate-500">
              <span className="font-bold text-slate-900">{title}. </span>
              {description}
            </p>
          </li>
        ))}
      </ul>

      <h3 className="mb-3 mt-8 text-sm font-bold text-slate-900">
        Common questions
      </h3>
      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {FAQ.map(({ q, a }, index) => {
          const isOpen = open === index;
          return (
            <div key={q}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : index)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-sm font-semibold text-slate-900 transition hover:bg-slate-50"
              >
                {q}
                <motion.span
                  animate={{ rotate: isOpen ? 180 : 0 }}
                  transition={{ duration: 0.2 }}
                  className="shrink-0 text-slate-400"
                >
                  <ChevronDown size={17} />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: reduce ? 0 : 0.22 }}
                    className="overflow-hidden"
                  >
                    <p className="px-4 pb-4 text-sm leading-6 text-slate-500">
                      {a}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      <div
        className={`mt-8 flex flex-wrap items-center gap-3 rounded-xl border p-4 ${theme.softBox}`}
      >
        <Mail size={20} className={`shrink-0 ${theme.icon}`} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900">Still need help?</p>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className={`break-all text-sm font-semibold underline underline-offset-4 ${theme.strong}`}
          >
            {SUPPORT_EMAIL}
          </a>
        </div>
        <button
          type="button"
          onClick={copyEmail}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
        >
          {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
          {copied ? "Copied" : "Copy email"}
        </button>
      </div>
    </div>
  );
}