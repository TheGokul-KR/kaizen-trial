import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ChevronRight,
  ClipboardList,
  ShieldCheck,
  UserCheck,
  Wrench,
  Building2,
  Lock,
  Settings,
  Zap,
  Bell,
  Radar,
} from "lucide-react";
import BrandBar from "../components/BrandBar";

const FONT = "'DM Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

const css = `
@keyframes wcShift{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
@keyframes wcFloat{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(20px,-15px,0)}}
@keyframes wcSpin{to{transform:rotate(360deg)}}
@keyframes wcShimmer{0%{transform:translateX(-130%) skewX(-12deg)}100%{transform:translateX(420%) skewX(-12deg)}}
@keyframes wcTwinkle{0%,100%{opacity:.15;transform:scale(.8)}50%{opacity:.85;transform:scale(1.2)}}
@keyframes wcPing{0%{transform:scale(1);opacity:.7}100%{transform:scale(1.9);opacity:0}}
.wc-bg{background-size:220% 220%;animation:wcShift 18s ease-in-out infinite}
.wc-float{animation:wcFloat 20s ease-in-out infinite}
.wc-spin{animation:wcSpin 32s linear infinite}
.wc-shimmer{animation:wcShimmer 11s ease-in-out infinite}
.wc-twinkle{animation:wcTwinkle 4s ease-in-out infinite}
.wc-ping{animation:wcPing 1.8s ease-out infinite}
.wc-page{-webkit-text-size-adjust:100%;text-size-adjust:100%}
@media (max-width:640px){.wc-bg{background-size:160% 160%}.wc-float{animation-duration:28s}}
@media (prefers-reduced-motion:reduce){.wc-bg,.wc-float,.wc-spin,.wc-shimmer,.wc-twinkle,.wc-ping{animation:none!important}}
`;

const STEPS = [
  { label: "Report", role: "HOD", Icon: ClipboardList },
  { label: "Verify", role: "Admin", Icon: ShieldCheck },
  { label: "Assign", role: "Admin", Icon: UserCheck },
  { label: "Resolve", role: "Technician", Icon: Wrench },
];

const PORTALS = [
  { icon: Building2, label: "HOD / Authority", sub: "Create and forward tickets" },
  { icon: Wrench, label: "Technician", sub: "Assigned work and resolution" },
  { icon: Lock, label: "Administration", sub: "Control, assignment and verification" },
];

const FEATURES = [
  { icon: Radar, label: "Live ticket tracking" },
  { icon: Bell, label: "Instant alerts" },
  { icon: Zap, label: "Faster repairs" },
];

const DEVS = [
  { name: "Gokul Krishna K.R" },
  { name: "Nikhil Krishnan B" },
  { name: "Nidha T.N" },
  { name: "Muhammed Faris E.M" },
];

function Track({ reduce }) {
  const [step, setStep] = useState(reduce ? STEPS.length - 1 : 0);

  useEffect(() => {
    if (reduce) return undefined;

    const id = setInterval(
      () => setStep((current) => (current + 1) % STEPS.length),
      1500
    );

    return () => clearInterval(id);
  }, [reduce]);

  const pct = (step / (STEPS.length - 1)) * 100;

  return (
    <div
      className="mx-auto mt-5 w-full max-w-[540px] max-lg:[@media(max-height:780px)]:hidden rounded-3xl bg-white/10 px-3 pb-3 pt-5 ring-1 ring-white/20 backdrop-blur-sm sm:mt-8 sm:px-5 sm:pt-6 lg:mx-0"
      role="img"
      aria-label="Report, Verify, Assign, Resolve"
    >
      <div className="relative mx-5 h-[84px] sm:mx-7 sm:h-[92px]">
        <div className="absolute left-0 right-0 top-[19px] h-[3px] rounded-full bg-white/25 sm:top-[22px]" />
        <div
          className="absolute left-0 top-[19px] h-[3px] rounded-full bg-[#ffd166] sm:top-[22px]"
          style={{ width: `${pct}%`, transition: "width .8s ease" }}
        />

        {STEPS.map(({ label, role, Icon }, index) => (
          <div
            key={label}
            className="absolute top-0 -translate-x-1/2 text-center"
            style={{ left: `${(index / (STEPS.length - 1)) * 100}%` }}
          >
            <span className="relative mx-auto flex h-10 w-10 items-center justify-center sm:h-12 sm:w-12">
              {index === step && !reduce && (
                <span className="wc-ping absolute inset-0 rounded-full border-2 border-[#ffd166]" />
              )}
              <span
                className={`relative flex h-full w-full items-center justify-center rounded-full border-2 transition-all duration-500 ${
                  index <= step
                    ? "border-[#ffd166] bg-[#ffd166] text-[#2b2000]"
                    : "border-white/40 bg-[#0b6b78] text-white/80"
                } ${index === step ? "scale-110" : ""}`}
              >
                <Icon size={18} />
              </span>
            </span>

            <span
              className={`mt-2 block whitespace-nowrap text-xs font-bold transition-colors duration-500 sm:text-sm ${
                index <= step ? "text-white" : "text-white/60"
              }`}
            >
              {label}
            </span>
            <span className="block text-[11px] font-medium text-white/60">{role}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function WelcomePage() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  /* DM Sans on this public page too */
  useEffect(() => {
    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href =
      "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(font);
    return () => font.remove();
  }, []);

  const container = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: reduce ? 0 : 0.1,
        delayChildren: reduce ? 0 : 0.05,
      },
    },
  };

  const rise = {
    hidden: reduce ? { opacity: 1 } : { opacity: 0, y: 18 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] },
    },
  };

  return (
    <div
      className="wc-page wc-bg relative isolate flex min-h-[100dvh] flex-col overflow-x-clip bg-gradient-to-br from-[#0a5f6b] via-[#0b7f8c] to-[#17a9b8] text-white"
      style={{ fontFamily: FONT }}
    >
      <style>{css}</style>

      {/* Background decorations */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="wc-shimmer absolute inset-y-0 left-0 w-1/5 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        <div className="wc-float absolute -right-24 -top-24 h-[280px] w-[280px] rounded-full bg-white/10 blur-[80px] sm:h-[420px] sm:w-[420px]" />
        <div className="wc-float absolute -bottom-24 -left-24 h-[260px] w-[260px] rounded-full bg-[#1fbfc4]/25 blur-[80px] sm:h-[380px] sm:w-[380px]" style={{ animationDelay: "-9s" }} />
        <Settings className="wc-spin absolute -bottom-12 right-[-45px] text-white/[0.06] sm:right-[8%]" size={200} strokeWidth={1} />
        <Settings className="wc-spin absolute left-[4%] top-[34%] hidden text-white/[0.06] md:block" size={140} strokeWidth={1} style={{ animationDirection: "reverse" }} />
        {[["8%", "14%", "0s"], ["52%", "10%", "1.3s"], ["90%", "46%", "2.2s"], ["22%", "82%", "3s"]].map(([l, t, d]) => (
          <span key={d} className="wc-twinkle absolute h-1.5 w-1.5 rounded-full bg-white" style={{ left: l, top: t, animationDelay: d }} />
        ))}
      </div>

      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="mx-auto flex min-h-[100dvh] w-full max-w-6xl flex-1 flex-col px-4 pb-4 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:px-8 sm:pb-6 sm:pt-5"
      >
        {/* Header: one logo size per screen so the tagline always fits on one line */}
        <motion.header variants={rise} className="w-full py-1 sm:py-3">
          <BrandBar tone="dark" size="sm" className="min-[420px]:hidden" />
          <BrandBar tone="dark" size="md" className="hidden min-[420px]:inline-flex sm:hidden" />
          <BrandBar tone="dark" size="lg" className="hidden sm:inline-flex lg:hidden" />
          <BrandBar tone="dark" size="xl" className="hidden lg:inline-flex" />
        </motion.header>

        {/* Main content */}
        <main className="grid flex-1 grid-cols-1 content-center items-center gap-6 py-5 sm:gap-8 sm:py-8 lg:grid-cols-[1.1fr_minmax(0,440px)] lg:gap-14">
          {/* Hero section */}
          <motion.section variants={rise} className="min-w-0 text-center lg:text-left">
            <h1 className="text-[clamp(1.75rem,1.1rem+3.2vw,3.5rem)] font-extrabold leading-[1.1] tracking-tight">
              Campus repairs,
              <br />
              <span className="bg-gradient-to-r from-white via-[#d9fbfd] to-[#ffd166] bg-clip-text text-transparent">
                simplified.
              </span>
            </h1>

            <p className="mx-auto mt-3 hidden max-w-[460px] text-[15px] leading-7 text-white/80 sm:block sm:text-base lg:mx-0">
              Report, verify, assign and resolve every maintenance request in one place.
            </p>

            <Track reduce={reduce} />

            <ul className="mt-5 hidden flex-wrap justify-center gap-2 sm:flex lg:justify-start">
              {FEATURES.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-xs font-semibold text-white/90 ring-1 ring-white/15 backdrop-blur-sm sm:text-[13px]"
                >
                  <Icon size={14} className="text-[#ffd166]" />
                  {label}
                </li>
              ))}
            </ul>
          </motion.section>

          {/* Sign-in card */}
          <motion.section
            variants={rise}
            className="mx-auto w-full min-w-0 max-w-[460px] rounded-[28px] bg-white p-4 text-[#14212B] shadow-[0_30px_70px_-30px_rgba(4,34,42,.8)] sm:p-8 lg:justify-self-end"
          >
            <h2 className="text-[clamp(1.375rem,1.2rem+0.8vw,1.75rem)] font-extrabold tracking-tight">
              Sign in
            </h2>
            <p className="mt-1 text-sm text-[#5B6B76]">Choose your role to continue.</p>

            <div className="mt-5 space-y-2.5 sm:mt-6 sm:space-y-3">
              {PORTALS.map(({ icon: Icon, label, sub }, i) => (
                <motion.button
                  key={label}
                  type="button"
                  onClick={() => navigate("/login")}
                  initial={reduce ? false : { opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: reduce ? 0 : 0.5 + i * 0.1, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="group flex min-h-[68px] w-full min-w-0 cursor-pointer items-center gap-3 rounded-2xl border-2 border-transparent bg-[#f1f6f7] p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-[#1fbfc4] hover:bg-white hover:shadow-lg hover:shadow-teal-900/10 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1fbfc4]/30 sm:min-h-[88px] sm:gap-4 sm:p-4"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1fbfc4] to-[#0e8f9a] text-white shadow-md shadow-[#0e8f9a]/25 transition group-hover:scale-105 group-hover:rotate-[-4deg]">
                    <Icon size={22} strokeWidth={1.8} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold leading-5">{label}</span>
                    <span className="mt-0.5 block text-xs leading-4 text-[#5B6B76]">{sub}</span>
                  </span>

                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#0e8f9a] transition group-hover:translate-x-0.5 group-hover:bg-[#0e8f9a] group-hover:text-white">
                    <ChevronRight size={17} />
                  </span>
                </motion.button>
              ))}
            </div>

            <p className="mt-4 flex items-center justify-center gap-2 text-xs text-[#5B6B76] sm:mt-5">
              <ShieldCheck size={14} className="shrink-0 text-emerald-500" />
              Authorized access only
            </p>
          </motion.section>
        </main>

        {/* Developer credits */}
        <motion.footer variants={rise} className="mt-2 w-full border-t border-white/15 py-4 sm:mt-4 sm:py-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide text-white/60">Developed by</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium leading-5 text-white/85 sm:text-sm">
                {DEVS.map(({ name }) => (
                  <span key={name} className="whitespace-nowrap">
                    {name}
                  </span>
                ))}
              </div>
            </div>

            <div className="border-t border-white/10 pt-3 sm:border-0 sm:pt-0 sm:text-right">
              <p className="text-xs font-medium leading-5 text-white/75">
                Department of Computer Science &amp; Engineering
              </p>
              <p className="mt-0.5 text-xs text-white/55">IIET · Batch 2023–2027</p>
            </div>
          </div>
        </motion.footer>
      </motion.div>
    </div>
  );
}