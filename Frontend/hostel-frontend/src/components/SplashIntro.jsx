import { useEffect, useState } from "react";

/*
  Kaizen opening intro (about 2.5 seconds).
  Place at: src/components/SplashIntro.jsx
  Renders a full-screen overlay once per browser session, then removes itself.
  Tap or click anywhere to skip.
*/

const css = `
.kz-root{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:linear-gradient(160deg,#1FBFC4,#0B7F8C);transition:opacity .45s ease;cursor:pointer}
.kz-root.kz-out{opacity:0;pointer-events:none}
.kz-wrap{display:flex;flex-direction:column;align-items:center;gap:18px}
.kz-mark{width:132px;height:132px;overflow:visible}
.kz-tile{transform-box:fill-box;transform-origin:center;animation:kz-pop .5s cubic-bezier(.2,1.2,.4,1) both}
.kz-s{stroke-dasharray:1;stroke-dashoffset:1;animation:kz-draw .35s ease-out forwards}
.kz-s1{animation-delay:.25s}.kz-s2{animation-delay:.5s}.kz-s4{animation-delay:.6s}.kz-s3{animation-delay:.75s}
.kz-dot{transform-box:fill-box;transform-origin:center;opacity:0;animation:kz-pop .4s ease-out .95s both}
.kz-ring{transform-box:fill-box;transform-origin:center;opacity:0;animation:kz-ping .9s ease-out 1s 2}
.kz-word{width:176px;height:auto;animation:kz-up .5s ease-out 1.1s both}
.kz-tag{width:150px;height:auto;animation:kz-up .5s ease-out 1.3s both}
.kz-tg{font:600 17px/1 system-ui,-apple-system,Segoe UI,sans-serif;color:rgba(255,255,255,.92);animation:kz-up .5s ease-out 1.3s both}.kz-tg b{background:#ffd166;color:#2b2000;font-weight:800;padding:3px 8px;border-radius:7px}
.kz-org{margin-top:4px;font:600 14px/1 system-ui,-apple-system,Segoe UI,sans-serif;letter-spacing:.04em;color:rgba(255,255,255,.88);animation:kz-up .5s ease-out 1.55s both}
@keyframes kz-draw{to{stroke-dashoffset:0}}
@keyframes kz-pop{0%{opacity:0;transform:scale(.4)}70%{opacity:1;transform:scale(1.1)}100%{opacity:1;transform:scale(1)}}
@keyframes kz-up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes kz-ping{0%{opacity:.7;transform:scale(1)}100%{opacity:0;transform:scale(3)}}
@media (prefers-reduced-motion:reduce){
  .kz-root *{animation:none !important}
  .kz-s{stroke-dashoffset:0}.kz-dot,.kz-word,.kz-tg,.kz-org,.kz-tile{opacity:1}
}
`;

function seenAlready() {
  try {
    return sessionStorage.getItem("kaizen_intro_seen") === "1";
  } catch {
    return false;
  }
}

export default function SplashIntro() {
  const [phase, setPhase] = useState(() => (seenAlready() ? "gone" : "show"));

  useEffect(() => {
    if (phase !== "show") return undefined;

    try {
      sessionStorage.setItem("kaizen_intro_seen", "1");
    } catch {
      /* ignore */
    }

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const t = setTimeout(() => setPhase("out"), reduced ? 900 : 2700);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase !== "out") return undefined;
    const t = setTimeout(() => setPhase("gone"), 500);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === "gone") return null;

  return (
    <div
      className={`kz-root${phase === "out" ? " kz-out" : ""}`}
      role="status"
      aria-label="Loading Kaizen"
      onClick={() => setPhase("out")}
    >
      <style>{css}</style>
      <div className="kz-wrap">
<svg className="kz-mark" viewBox="0 0 64 64" aria-hidden="true">
<defs><linearGradient id="kz-k" x1="14" y1="12" x2="50" y2="54" gradientUnits="userSpaceOnUse"><stop stopColor="#1FBFC4"/><stop offset="1" stopColor="#0B7F8C"/></linearGradient></defs>
<rect className="kz-tile" width="64" height="64" rx="18" fill="#fff"/>
<path className="kz-s kz-s1" pathLength="1" d="M19 15V49" stroke="url(#kz-k)" strokeWidth="7" strokeLinecap="round" fill="none"/>
<path className="kz-s kz-s2" pathLength="1" d="M21 33L40 17" stroke="url(#kz-k)" strokeWidth="7" strokeLinecap="round" fill="none"/>
<path className="kz-s kz-s3" pathLength="1" d="M31 16H41V26" stroke="url(#kz-k)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
<path className="kz-s kz-s4" pathLength="1" d="M21 33L38 46" stroke="url(#kz-k)" strokeWidth="7" strokeLinecap="round" fill="none"/>
<circle className="kz-ring" cx="44.5" cy="50.5" r="4.6" fill="none" stroke="#22C58B" strokeWidth="1.5"/>
<circle className="kz-dot" cx="44.5" cy="50.5" r="4.6" fill="#22C58B"/>
</svg>
<svg className="kz-word" viewBox="-2 -40 164 44" aria-hidden="true"><path d="M21.6 0 10.7 -14.3V0H2.9V-32.3H10.7V-18.1L21.5 -32.3H30.7L18.2 -16.5L31.2 0Z M44.2 -26Q46.9 -26 48.9 -24.9Q51 -23.8 52.1 -22V-25.7H59.9V0H52.1V-3.6Q50.9 -1.8 48.9 -0.7Q46.8 0.4 44.1 0.4Q41 0.4 38.4 -1.3Q35.8 -2.9 34.3 -5.9Q32.8 -8.9 32.8 -12.9Q32.8 -16.8 34.3 -19.8Q35.8 -22.8 38.4 -24.4Q41 -26 44.2 -26ZM46.5 -19.2Q44.1 -19.2 42.5 -17.5Q40.9 -15.8 40.9 -12.9Q40.9 -9.9 42.5 -8.2Q44.1 -6.5 46.5 -6.5Q48.8 -6.5 50.4 -8.2Q52.1 -9.9 52.1 -12.8Q52.1 -15.8 50.4 -17.5Q48.8 -19.2 46.5 -19.2Z M73.6 -25.7V0H65.7V-25.7Z M86.8 -6.5H97.9V0H78V-6.3L88.7 -19.2H78.1V-25.7H97.7V-19.4Z M125.8 -10.9H108Q108.2 -8.6 109.5 -7.3Q110.9 -6 112.9 -6Q115.8 -6 117 -8.5H125.3Q124.7 -6 123 -4Q121.3 -1.9 118.8 -0.8Q116.3 0.4 113.1 0.4Q109.4 0.4 106.4 -1.2Q103.5 -2.9 101.8 -5.8Q100.2 -8.8 100.2 -12.8Q100.2 -16.8 101.8 -19.8Q103.4 -22.8 106.4 -24.4Q109.3 -26 113.1 -26Q116.9 -26 119.8 -24.5Q122.7 -22.9 124.3 -20Q125.9 -17.1 125.9 -13.2Q125.9 -12.1 125.8 -10.9ZM117.9 -15.3Q117.9 -17.3 116.5 -18.5Q115.1 -19.7 113 -19.7Q111.1 -19.7 109.7 -18.6Q108.4 -17.4 108 -15.3Z M155.1 -15V0H147.3V-13.9Q147.3 -16.5 145.9 -17.9Q144.6 -19.4 142.4 -19.4Q140.1 -19.4 138.8 -17.9Q137.4 -16.5 137.4 -13.9V0H129.6V-25.7H137.4V-22.3Q138.6 -24 140.7 -25Q142.7 -25.9 145.2 -25.9Q149.7 -25.9 152.4 -23Q155.1 -20.1 155.1 -15Z" fill="#fff"/><circle cx="69.7" cy="-32.1" r="4.7" fill="#5BE3A1"/></svg>
<p className="kz-tg">
          Small fixes. <b>Better campus.</b>
        </p>
        <p className="kz-org">IIET Maintenance System</p>
</div>
    </div>
  );
}
