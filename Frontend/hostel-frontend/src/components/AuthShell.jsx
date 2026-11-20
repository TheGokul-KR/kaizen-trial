import { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Settings,
  ShieldCheck,
  UserCheck,
  Wrench,
} from "lucide-react";
import BrandBar from "./BrandBar";

/* =========================================================
   SHARED AUTH SHELL  (Login, Forgot password, Reset password)
   Same font, sizes and motion on phone, tablet and desktop.
========================================================= */

const FONT = "'DM Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

/* 16px+ inputs so mobile browsers never zoom; 48px on phones, 56px on larger screens; focus ring in teal */
export const fieldClass =
  "block w-full h-12 sm:h-14 rounded-2xl border-2 border-transparent bg-[#F3F5F7] text-base font-medium text-[#14212B] placeholder:font-normal placeholder:text-[#8A96A1] outline-none transition-colors duration-200 hover:bg-[#EDF1F4] focus:border-[#1FBFC4] focus:bg-white";

export const primaryBtnClass =
  "relative flex h-12 sm:h-14 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-[#1FBFC4] via-[#0E8F9A] to-[#0B7F8C] text-base font-bold text-white shadow-lg shadow-[#0E8F9A]/35 transition duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[#0E8F9A]/40 active:translate-y-0 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1FBFC4]/40 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 after:absolute after:inset-y-0 after:-left-full after:w-1/2 after:-skew-x-[20deg] after:bg-white/25 hover:after:[animation:kzSweep_.9s_ease]";

export const labelClass = "ml-1 block text-sm font-semibold text-[#34404B]";

/* Motion helpers that honour prefers-reduced-motion */
export function useAuthMotion() {
  const reduce = useReducedMotion();
  return {
    reduce,
    container: {
      hidden: {},
      show: { transition: { staggerChildren: reduce ? 0 : 0.07, delayChildren: reduce ? 0 : 0.25 } },
    },
    item: {
      hidden: reduce ? { opacity: 1 } : { opacity: 0, y: 14 },
      show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] } },
    },
  };
}

export function BackLink({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group mb-1 sm:mb-5 -ml-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-[#0E8F9A] transition-colors hover:text-[#0B7F8C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1FBFC4]"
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
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
        x: !ok && !reduce ? [0, -8, 8, -5, 5, 0] : 0,
      }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.4 }}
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
@keyframes iiet-ping{0%{transform:scale(1);opacity:.9}35%,100%{transform:scale(2);opacity:0}}
@keyframes iiet-flow{to{stroke-dashoffset:-20}}
@keyframes kzSweep{to{left:160%}}
@keyframes kzFloat{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(18px,-14px,0)}}
@keyframes kzSpin{to{transform:rotate(360deg)}}
@keyframes kzShimmer{0%{transform:translateX(-130%) skewX(-12deg)}100%{transform:translateX(330%) skewX(-12deg)}}
@keyframes kzTwinkle{0%,100%{opacity:.15;transform:scale(.8)}50%{opacity:.8;transform:scale(1.2)}}
.iiet-ring{transform-box:fill-box;transform-origin:center;opacity:0;animation:iiet-ping 6s ease-out infinite}
.iiet-flow{animation:iiet-flow 1.2s linear infinite}
.kz-float{animation:kzFloat 20s ease-in-out infinite}
.kz-gear{animation:kzSpin 40s linear infinite}
.kz-shimmer{animation:kzShimmer 10s ease-in-out infinite}
.kz-twinkle{animation:kzTwinkle 4s ease-in-out infinite}
.kz-auth{-webkit-text-size-adjust:100%;text-size-adjust:100%}
@media (prefers-reduced-motion:reduce){
  .iiet-ring,.iiet-flow,.kz-float,.kz-gear,.kz-shimmer,.kz-twinkle{animation:none!important}
  .iiet-pulse{display:none}
}
`;

function LifecycleDiagram() {
  return (
    <div
      className="rounded-3xl bg-white/15 p-3 ring-1 ring-white/25 backdrop-blur-sm sm:p-5"
      role="img"
      aria-label="Maintenance request lifecycle: Report by HOD, Verify by Admin, Assign by Admin, Resolve by Technician"
    >
      <svg viewBox="0 0 360 125" className="h-auto w-full" aria-hidden="true">
        <path d={PATH} className="iiet-flow" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" strokeDasharray="4 6" strokeLinecap="round" />
        <g className="iiet-pulse">
          <circle r="11" fill="#ffd166" fillOpacity="0.35">
            <animateMotion dur="6s" repeatCount="indefinite" path={PATH} />
            <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.04;0.96;1" dur="6s" repeatCount="indefinite" />
          </circle>
          <circle r="5" fill="#ffd166">
            <animateMotion dur="6s" repeatCount="indefinite" path={PATH} />
            <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.04;0.96;1" dur="6s" repeatCount="indefinite" />
          </circle>
        </g>
        {STEPS.map(({ label, role, Icon }, i) => (
          <g key={label}>
            <circle className="iiet-ring" cx={X[i]} cy="45" r="21" fill="none" stroke="#fff" strokeWidth="2" style={{ animationDelay: `${i * 2 - 0.3}s` }} />
            <circle cx={X[i]} cy="45" r="21" fill="#fff" />
            <Icon x={X[i] - 10} y={35} size={20} strokeWidth={1.9} color="#0B7F8C" />
            <text x={X[i]} y="86" textAnchor="middle" fill="#fff" fontSize="11.5" fontWeight="700">{label}</text>
            <text x={X[i]} y="100" textAnchor="middle" fill="#fff" fillOpacity="0.8" fontSize="9.5">{role}</text>
          </g>
        ))}
      </svg>
      <p className="mt-1 text-center text-xs font-medium text-white/90 sm:text-[13px]">
        Small fixes. <span className="font-bold text-[#ffd166]">Lasting change.</span>
      </p>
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
      className="kz-auth relative isolate flex min-h-[100dvh] flex-col overflow-x-clip bg-[#04222a] lg:flex-row"
      style={{ fontFamily: FONT }}
    >
      <style>{css}</style>

      {/* HERO */}
      <section className="relative overflow-hidden rounded-b-[32px] bg-gradient-to-br from-[#0a5f6b] via-[#0b7f8c] to-[#17a9b8] px-4 pb-10 pt-[calc(0.75rem+env(safe-area-inset-top))] text-white sm:px-8 sm:pb-14 lg:flex lg:w-1/2 lg:flex-col lg:justify-center lg:rounded-none lg:px-14 lg:py-14 xl:px-20">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-0 overflow-hidden">
          <div className="kz-shimmer absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
          <div className="kz-float absolute -right-20 -top-16 h-64 w-64 rounded-full bg-[#1FBFC4]/30 blur-2xl sm:blur-3xl" />
          <div className="kz-float absolute -bottom-20 -left-16 h-60 w-60 rounded-full bg-[#2BD9DE]/20 blur-2xl sm:blur-3xl" style={{ animationDelay: "-8s" }} />
          <Settings className="kz-gear absolute -right-8 bottom-4 text-white/[0.07]" size={170} strokeWidth={1.1} />
          <Settings className="kz-gear absolute left-[6%] top-[42%] hidden text-white/[0.06] lg:block" size={110} strokeWidth={1.1} style={{ animationDirection: "reverse" }} />
          {[["12%", "18%", "0s"], ["78%", "30%", "1.2s"], ["60%", "78%", "2.1s"], ["30%", "86%", "3s"]].map(([l, t, d]) => (
            <span key={d} className="kz-twinkle absolute h-1.5 w-1.5 rounded-full bg-white" style={{ left: l, top: t, animationDelay: d }} />
          ))}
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

          <motion.div variants={item} className="mt-3 sm:mt-8">
            <LifecycleDiagram />
          </motion.div>
        </motion.div>
      </section>

      {/* FORM SHEET */}
      <section className="relative z-10 -mt-6 flex-1 rounded-t-[32px] bg-white px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-8 sm:pt-7 lg:mt-0 lg:flex lg:w-1/2 lg:flex-none lg:items-center lg:justify-center lg:rounded-none lg:bg-[#EAF4F5] lg:px-10 lg:py-12">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
          className="mx-auto w-full max-w-[440px] lg:rounded-[28px] lg:bg-white lg:p-10 lg:shadow-[0_18px_40px_-24px_rgba(10,95,107,.55)]"
        >
          {children}

          <p className="mt-4 sm:mt-6 text-center text-xs font-medium leading-5 text-[#7A8794]">
            Kaizen · Small fixes. <span className="font-bold text-[#0E8F9A]">Lasting change.</span>
          </p>
        </motion.div>
      </section>
    </div>
  );
}