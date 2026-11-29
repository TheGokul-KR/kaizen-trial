import { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  ShieldCheck,
  UserCheck,
  Wrench,
} from "lucide-react";
import BrandBar from "./BrandBar";
import { KaizenMarkSvg } from "./KaizenLogo";
import { isAndroidApp } from "../utils/androidApp";

/* =========================================================
   SHARED AUTH SHELL  (Login, Forgot password, Reset password)
   Same font, sizes and motion on phone, tablet and desktop.
========================================================= */

const FONT = "'DM Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

/* 16px+ inputs so mobile browsers never zoom; 48px on phones, 56px on larger screens; focus ring in teal */
export const fieldClass =
  "block w-full h-12 sm:h-14 rounded-xl border border-[#d6e0d1] bg-[#f1f5eb] text-base font-medium text-[#132e24] placeholder:font-normal placeholder:text-[#687a6c] outline-none transition-colors duration-200 hover:bg-[#eaf1e5] focus:border-[#207250] focus:bg-white";

export const primaryBtnClass =
  "flex h-12 sm:h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#092f25] text-base font-bold text-[#fafbf5] transition-colors hover:bg-[#16513b] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#207250]/40 disabled:cursor-not-allowed disabled:opacity-60";

export const labelClass = "ml-1 block text-sm font-semibold text-[#34404B]";

/* Motion helpers that honour prefers-reduced-motion */
export function useAuthMotion() {
  const reduce = useReducedMotion();
  return {
    reduce,
    container: {
      hidden: {},
      show: { transition: { staggerChildren: reduce ? 0 : 0.045 } },
    },
    item: {
      hidden: reduce ? { opacity: 1 } : { opacity: 0, y: 14 },
      show: { opacity: 1, y: 0, transition: { duration: reduce ? 0 : 0.28, ease: [0.16, 1, 0.3, 1] } },
    },
  };
}

export function BackLink({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group mb-1 sm:mb-5 -ml-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-[#207250] transition-colors hover:text-[#092f25] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#207250]"
    >
      <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" />
      {children}
    </button>
  );
}

/* Animated success / error message (shakes on error) */
export function Notice({ type, children }) {
  const reduce = useReducedMotion();
  const ok = type === "success";
  return (
    <motion.div
      role="alert"
      initial={reduce ? false : { opacity: 0, y: -6, scale: 0.98 }}
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
        x: !ok && !reduce ? [0, -8, 8, -5, 5, 0] : 0,
      }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={{ duration: reduce ? 0 : 0.3 }}
      className={`mt-3 sm:mt-5 flex items-start gap-3 rounded-2xl px-4 py-3 sm:py-3.5 text-sm font-medium ${
        ok ? "bg-[#E8F7EF] text-[#1C5E39]" : "bg-[#FFF0F0] text-[#A33B3B]"
      }`}
    >
      {ok ? (
        <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
      ) : (
        <AlertCircle size={19} className="mt-0.5 shrink-0" />
      )}
      <span className="min-w-0 break-words">{children}</span>
    </motion.div>
  );
}

/* ---------- lifecycle diagram (decorative) ---------- */

const STEPS = [
  { label: "Report", role: "HOD", Icon: ClipboardList },
  { label: "Verify", role: "Admin", Icon: ShieldCheck },
  { label: "Assign", role: "Admin", Icon: UserCheck },
  { label: "Resolve", role: "Technician", Icon: Wrench },
];
const X = [45, 135, 225, 315];
const PATH = "M45 45 C75 15 105 75 135 45 C165 15 195 75 225 45 C255 15 285 75 315 45";

const css = `
.kz-auth{-webkit-text-size-adjust:100%;text-size-adjust:100%}
`;

function LifecycleDiagram() {
  return (
    <div
      className="rounded-3xl bg-white/15 p-3 ring-1 ring-white/25 backdrop-blur-sm sm:p-5"
      role="img"
      aria-label="Maintenance request lifecycle: Report by HOD, Verify by Admin, Assign by Admin, Resolve by Technician"
    >
      <svg viewBox="0 0 360 125" className="h-auto w-full" aria-hidden="true">
        <path d={PATH} fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" strokeDasharray="4 6" strokeLinecap="round" />
        {STEPS.map(({ label, role, Icon }, i) => (
          <g key={label}>
            <circle cx={X[i]} cy="45" r="21" fill="#fff" />
            <Icon x={X[i] - 10} y={35} size={20} strokeWidth={1.9} color="#092f25" />
            <text x={X[i]} y="86" textAnchor="middle" fill="#fff" fontSize="11.5" fontWeight="700">{label}</text>
            <text x={X[i]} y="100" textAnchor="middle" fill="#fff" fillOpacity="0.8" fontSize="9.5">{role}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ---------- shell ---------- */

export default function AuthShell({ headline, sub, children }) {
  const { reduce, container, item } = useAuthMotion();

  /* make sure DM Sans is loaded on these public pages too */
  useEffect(() => {
    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href =
      "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(font);
    return () => font.remove();
  }, []);

  return (
    <div
      className="kz-auth relative isolate flex min-h-[100dvh] flex-col overflow-x-clip bg-[#092f25] lg:flex-row"
      style={{ fontFamily: FONT }}
    >
      <style>{css}</style>

      {/* HERO */}
      <section className="relative overflow-hidden rounded-b-[32px] bg-[radial-gradient(ellipse_at_right,#225e45,#092f25_67%)] px-4 pb-10 pt-[calc(0.75rem+env(safe-area-inset-top))] text-white sm:px-8 sm:pb-14 lg:flex lg:w-1/2 lg:flex-col lg:justify-center lg:rounded-none lg:px-14 lg:py-14 xl:px-20">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 top-1/2 -translate-y-1/2 opacity-[0.17] lg:-right-4">
          <KaizenMarkSvg size={250} variant="plain" className="rotate-[-12deg]" decorative />
        </div>

        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="relative z-10 mx-auto w-full max-w-[480px] lg:mx-0 lg:max-w-[540px]"
        >
          {/* one logo per screen size so the tagline always fits on one line */}
          <motion.div variants={item}>
            <BrandBar tone="dark" size="sm" className="sm:hidden" />
            <BrandBar tone="dark" size="md" className="hidden sm:inline-flex lg:hidden" />
            <BrandBar tone="dark" size="lg" className="hidden lg:inline-flex" />
          </motion.div>

          <motion.h1
            variants={item}
            className="mt-3 text-[1.375rem] font-extrabold leading-[1.15] tracking-tight sm:mt-8 sm:text-[clamp(1.75rem,1.2rem+2.2vw,3rem)] sm:leading-[1.12]"
          >
            {headline}
          </motion.h1>

          {sub && (
            <motion.p variants={item} className="mt-3 hidden max-w-[420px] text-base leading-7 text-white/85 sm:block">
              {sub}
            </motion.p>
          )}

          {!isAndroidApp && (
            <motion.div variants={item} className="mt-3 sm:mt-8">
              <LifecycleDiagram />
            </motion.div>
          )}
        </motion.div>
      </section>

      {/* FORM SHEET */}
      <section className="relative z-10 -mt-6 flex-1 rounded-t-[32px] bg-[#fafbf5] px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-8 sm:pt-7 lg:mt-0 lg:flex lg:w-1/2 lg:flex-none lg:items-center lg:justify-center lg:rounded-none lg:bg-[#edf2e8] lg:px-10 lg:py-12">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto w-full max-w-[440px] lg:rounded-2xl lg:border lg:border-[#d6e0d1] lg:bg-[#fafbf5] lg:p-10"
        >
          {children}

        </motion.div>
      </section>
    </div>
  );
}
