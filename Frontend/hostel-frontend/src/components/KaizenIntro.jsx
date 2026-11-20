import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Wrench, Hammer, Settings, Pencil } from "lucide-react";

const SEEN_KEY = "kaizen_intro_seen";
const FONT = '"DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif';

const HEX = "M32 4L56.2 18V46L32 60L7.8 46V18Z";
const HEX_INNER = "M32 9.5L51.4 20.7V43.3L32 54.5L12.6 43.3V20.7Z";
const K_STROKES = ["M23 19V45", "M25 33L46 16", "M30 32L44 47"];
const LETTERS = "KAIZEN".split("");
const TOOLS = [Wrench, Hammer, Settings, Pencil];
const BG_TOOLS = [
  { Icon: Wrench, pos: "left-[7%] top-[11%]", dur: 56, dir: 1 },
  { Icon: Hammer, pos: "right-[8%] top-[16%]", dur: 48, dir: -1 },
  { Icon: Settings, pos: "left-[12%] bottom-[12%]", dur: 62, dir: -1 },
  { Icon: Pencil, pos: "right-[10%] bottom-[10%]", dur: 52, dir: 1 },
];
const SPARK_ANGLES = [-150, -120, -90, -60, -30, 0];
const PARTICLES = Array.from({ length: 6 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  top: (i * 53 + 7) % 100,
  size: 2 + (i % 3),
  dur: 4 + (i % 4),
  delay: i * 0.3,
}));

// Spiral path for an orbiting tool: orbit first, then spiral inward and shrink.
const N = 12;
function spiral(startDeg) {
  const x = [], y = [], s = [], o = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const k = Math.max(0, (t - 0.4) / 0.6);
    const r = 112 * Math.pow(1 - k, 1.6);
    const a = ((startDeg + t * 450) * Math.PI) / 180;
    x.push(Math.cos(a) * r);
    y.push(Math.sin(a) * r);
    s.push(1 - 0.8 * k);
    o.push(t < 0.08 ? t / 0.08 : t > 0.92 ? (1 - t) / 0.08 : 1);
  }
  return { x, y, s, o };
}
const PATHS = [0, 90, 180, 270].map(spiral);

function readSeen() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

export default function KaizenIntro({ onDone, once = true }) {
  const reduced = !!useReducedMotion();
  const [visible, setVisible] = useState(() => !(once && readSeen()));
  const [leaving, setLeaving] = useState(false);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);
  const skipRef = useRef(null);
  onDoneRef.current = onDone;

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (once) {
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* storage unavailable: ignore */
      }
    }
    setVisible(false);
    onDoneRef.current?.();
  }, [once]);

  const skip = useCallback(() => {
    setLeaving(true);
    setTimeout(finish, 450);
  }, [finish]);

  // Already seen this session: tell the parent straight away.
  useEffect(() => {
    if (!visible) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!visible) return undefined;
    const t1 = setTimeout(() => setLeaving(true), (reduced ? 0.9 : 4.4) * 1000);
    const t2 = setTimeout(finish, (reduced ? 1.4 : 4.95) * 1000);
    const onKey = (e) => e.key === "Escape" && skip();
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    skipRef.current?.focus({ preventScroll: true });
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [visible, reduced, finish, skip]);

  if (!visible) return null;

  // Helpers: when reduced, everything renders in its finished state at once.
  const init = (v) => (reduced ? false : v);
  const tr = (delay, duration = 0.5, ease = "easeOut") =>
    reduced ? { duration: 0 } : { delay, duration, ease };
  const draw = (delay, duration) => ({
    pathLength: tr(delay, duration, "easeInOut"),
    opacity: reduced ? { duration: 0 } : { delay, duration: 0.01 },
  });

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Kaizen intro"
      className="fixed inset-0 flex flex-col items-center justify-center overflow-hidden"
      style={{
        zIndex: 99999,
        fontFamily: FONT,
        background: "radial-gradient(ellipse at 50% 40%, #0b6f7c 0%, #0a4f5b 48%, #04222a 100%)",
        pointerEvents: leaving ? "none" : "auto",
      }}
      initial={{ opacity: 1, scale: 1 }}
      animate={leaving ? { opacity: 0, scale: 1.04 } : { opacity: 1, scale: 1 }}
transition={{ duration: 0.25, ease: "easeOut" }}
    >
      <span className="sr-only">Kaizen. Small fixes. Lasting change.</span>

      {/* ---------- background ---------- */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <motion.div
          className="absolute -left-[20%] -top-[20%] h-[60vmax] w-[60vmax] rounded-full"
          style={{ background: "radial-gradient(circle, rgba(31,191,196,.35) 0%, rgba(31,191,196,0) 65%)" }}
animate={undefined}
        />
        <motion.div
          className="absolute -bottom-[25%] -right-[20%] h-[55vmax] w-[55vmax] rounded-full"
          style={{ background: "radial-gradient(circle, rgba(11,127,140,.5) 0%, rgba(11,127,140,0) 65%)" }}
animate={undefined}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: "radial-gradient(rgba(255,255,255,.2) 1px, transparent 1.3px)",
            backgroundSize: "28px 28px",
            WebkitMaskImage: "radial-gradient(circle at 50% 45%, #000 0%, transparent 62%)",
            maskImage: "radial-gradient(circle at 50% 45%, #000 0%, transparent 62%)",
          }}
        />
        {PARTICLES.map((p, i) => (
          <motion.span
            key={i}
            className="absolute rounded-full bg-white"
            style={{ left: `${p.left}%`, top: `${p.top}%`, width: p.size, height: p.size, opacity: 0.25 }}
            animate={reduced ? undefined : { y: [0, -34, 0], opacity: [0, 0.6, 0] }}
            transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: "easeInOut" }}
          />
        ))}
        {BG_TOOLS.map(({ Icon, pos, dur, dir }, i) => (
          <motion.div
            key={i}
            className={`absolute text-white ${pos}`}
            style={{ opacity: 0.07 }}
            animate={reduced ? undefined : { rotate: dir * 360 }}
transition={{ duration: dur, repeat: 0, ease: "linear" }}
          >
            <Icon size={96} strokeWidth={1} />
          </motion.div>
        ))}
      </div>

      {/* ---------- skip ---------- */}
      <button
        ref={skipRef}
        type="button"
        onClick={skip}
        aria-label="Skip intro"
        className="absolute right-4 z-10 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd166]"
        style={{ top: "max(16px, env(safe-area-inset-top))" }}
      >
        Skip
      </button>

      {/* ---------- stage: orbit + logo ---------- */}
      <div className="relative z-[1] flex h-[260px] w-[260px] items-center justify-center" aria-hidden="true">
        {!reduced && (
          <>
            <motion.div
              className="absolute left-1/2 top-1/2 -ml-[112px] -mt-[112px] h-[224px] w-[224px] rounded-full"
              style={{ border: "1px dashed rgba(190,246,248,.45)" }}
              initial={{ opacity: 0, scale: 1, rotate: 0 }}
              animate={{ opacity: [0, 0.8, 0.8, 0], scale: [1, 1, 0.9, 0.2], rotate: 90 }}
              transition={{ duration: 1.6, delay: 0.1, ease: "linear", times: [0, 0.1, 0.75, 1] }}
            />
            {TOOLS.map((Icon, i) => (
              <motion.div
                key={i}
                className="absolute left-1/2 top-1/2 -ml-[14px] -mt-[14px] text-[#bff6f8]"
                initial={{ x: PATHS[i].x[0], y: PATHS[i].y[0], scale: 1, opacity: 0 }}
                animate={{ x: PATHS[i].x, y: PATHS[i].y, scale: PATHS[i].s, opacity: PATHS[i].o }}
                transition={{ duration: 1.6, delay: 0.1, ease: "linear" }}
              >
                <Icon size={28} strokeWidth={1.8} />
              </motion.div>
            ))}
          </>
        )}

        <motion.div className="relative h-[132px] w-[132px] sm:h-[148px] sm:w-[148px]">
          {/* ripples */}
          {!reduced &&
            [1.45, 1.65, 1.85].map((d) => (
              <motion.span
                key={d}
                className="absolute inset-0 rounded-full"
                style={{ border: "1px solid rgba(255,255,255,.4)" }}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: [0, 0.5, 0], scale: [0.6, 1.5, 2.6] }}
                transition={{ delay: d, duration: 1.3, ease: "easeOut" }}
              />
            ))}

          <svg viewBox="0 0 64 64" fill="none" className="relative h-full w-full" style={{ overflow: "visible" }}>
            <defs>
              <linearGradient id="kzi-hex" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#2BD9DE" />
                <stop offset="1" stopColor="#0B7F8C" />
              </linearGradient>
              <linearGradient id="kzi-k" gradientUnits="userSpaceOnUse" x1="20" y1="16" x2="46" y2="47">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset="1" stopColor="#bff6f8" />
              </linearGradient>
            </defs>

            {/* gradient fill fades in after the outline has drawn */}
            <motion.path
              d={HEX}
              fill="url(#kzi-hex)"
              initial={init({ opacity: 0 })}
              animate={{ opacity: 1 }}
              transition={tr(0.75, 0.3)}
            />
            {/* outline draws itself */}
            <motion.path
              d={HEX}
              stroke="url(#kzi-hex)"
              strokeWidth="5"
              strokeLinejoin="round"
              initial={init({ pathLength: 0, opacity: 0 })}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={draw(0.3, 0.55)}
            />
            {/* inner hairline */}
            <motion.path
              d={HEX_INNER}
              stroke="#fff"
              strokeOpacity=".3"
              strokeWidth="1.4"
              strokeLinejoin="round"
              initial={init({ pathLength: 0, opacity: 0 })}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={draw(0.9, 0.25)}
            />
            {/* K strokes, one after another */}
            {K_STROKES.map((d, i) => (
              <motion.path
                key={d}
                d={d}
                stroke="url(#kzi-k)"
                strokeWidth="6"
                strokeLinecap="round"
                initial={init({ pathLength: 0, opacity: 0 })}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={draw(0.95 + i * 0.11, 0.22)}
              />
            ))}

            {/* yellow point pops out of the top-right corner */}
            <g transform="translate(50 12)">
              {!reduced && (
                <>
                  <motion.circle
                    r="5.5"
                    stroke="#ffd166"
                    strokeWidth="1.5"
                    initial={{ opacity: 0, scale: 1 }}
                    animate={{ opacity: [0, 0.9, 0], scale: [1, 2.2, 4] }}
                    transition={{ delay: 1.45, duration: 0.7, ease: "easeOut" }}
                  />
                  {SPARK_ANGLES.map((deg) => {
                    const a = (deg * Math.PI) / 180;
                    return (
                      <motion.circle
                        key={deg}
                        r="1.2"
                        fill="#ffd166"
                        initial={{ opacity: 0, x: 0, y: 0 }}
                        animate={{ opacity: [0, 1, 0], x: Math.cos(a) * 17, y: Math.sin(a) * 17 }}
                        transition={{ delay: 1.45, duration: 0.7, ease: "easeOut" }}
                      />
                    );
                  })}
                </>
              )}
              <motion.circle
                r="5.5"
                fill="#ffd166"
                initial={init({ scale: 0 })}
                animate={{ scale: reduced ? 1 : [0, 1.4, 1] }}
                transition={tr(1.45, 0.45)}
              />
            </g>
          </svg>


        </motion.div>
      </div>

      {/* ---------- wordmark ---------- */}
      <motion.div
        role="img"
        aria-label="Kaizen"
        className="relative z-[1] mt-4 flex font-extrabold text-white"
        style={{ fontSize: "clamp(34px, 9vw, 56px)", lineHeight: 1 }}
        initial={init({ letterSpacing: "0.7em", paddingLeft: "0.7em" })}
        animate={{ letterSpacing: "0.32em", paddingLeft: "0.32em" }}
        transition={tr(1.9, 0.7)}
      >
        {LETTERS.map((ch, i) => (
          <span key={i} aria-hidden="true" className="inline-block overflow-hidden" style={{ paddingBottom: "0.1em" }}>
            <motion.span
              className="inline-block"
              initial={init({ y: "115%" })}
              animate={{ y: 0 }}
              transition={reduced ? { duration: 0 } : { delay: 1.9 + i * 0.08, duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
            >
              {ch}
            </motion.span>
          </span>
        ))}
      </motion.div>

      <motion.div
        aria-hidden="true"
        className="relative z-[1] mt-2 h-[2px] w-[min(70vw,300px)]"
        style={{ background: "linear-gradient(90deg, transparent, #ffd166, transparent)", originX: 0.5 }}
        initial={init({ scaleX: 0, opacity: 0 })}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={tr(2.45, 0.5)}
      />

      {/* ---------- tagline ---------- */}
      <p
        className="relative z-[1] mt-4 flex flex-wrap justify-center gap-x-2 px-6 text-center text-[15px] font-medium sm:text-[17px]"
        style={{ letterSpacing: "0.03em" }}
        aria-hidden="true"
      >
        <motion.span
          className="text-white/85"
          initial={init({ opacity: 0, y: 8 })}
          animate={{ opacity: 1, y: 0 }}
          transition={tr(2.8, 0.5)}
        >
          Small fixes.
        </motion.span>
        <motion.span
          style={{ color: "#ffd166" }}
          initial={init({ opacity: 0, y: 8 })}
          animate={{ opacity: 1, y: 0 }}
          transition={tr(3.15, 0.5)}
        >
          Lasting change.
        </motion.span>
      </p>

      {/* ---------- progress hairline ---------- */}
      {!reduced && (
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10" aria-hidden="true">
          <motion.div
            className="h-full w-full"
            style={{ originX: 0, background: "linear-gradient(90deg, #1FBFC4, #ffd166)" }}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 4.4, ease: "linear" }}
          />
        </div>
      )}
    </motion.div>
  );
}