import { ArrowUpRight, Building2, Lock, Wrench } from "lucide-react";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import BrandBar from "../components/BrandBar";
import { KaizenMarkSvg } from "../components/KaizenLogo";
import { preloadDashboardPage } from "../services/dashboardPageLoaders";

const portals = [
  { Icon: Building2, label: "HOD / Authority", description: "Report and review repairs" },
  { Icon: Wrench, label: "Technician", description: "Work on assigned tickets" },
  { Icon: Lock, label: "Administration", description: "Verify and assign work" },
];

export default function WelcomePage() {
  const navigate = useNavigate();
  const signIn = () => navigate("/login");

  useEffect(() => {
    if (!window.requestIdleCallback) return;
    const task = window.requestIdleCallback(() => preloadDashboardPage("/login"), { timeout: 1200 });
    return () => window.cancelIdleCallback(task);
  }, []);

  return (
    <div className="min-h-dvh bg-[#edf2e8] px-4 py-5 font-sans text-[#132e24] sm:px-7 lg:px-12">
      <div className="mx-auto flex min-h-[calc(100dvh-2.5rem)] w-full max-w-6xl flex-col">
        <header className="pb-5 pt-[env(safe-area-inset-top)]">
          <BrandBar tone="light" size="md" />
        </header>

        <main className="grid flex-1 content-center gap-4 lg:grid-cols-[1.25fr_1fr]">
          <section className="relative isolate flex min-h-[330px] flex-col justify-between overflow-hidden rounded-3xl bg-[radial-gradient(ellipse_at_right,#225e45,#092f25_67%)] p-6 text-[#fafbf5] sm:p-9 lg:min-h-[460px] lg:p-12">
            <div className="pointer-events-none absolute -right-12 top-1/2 -z-10 grid aspect-square w-[64%] max-w-[360px] -translate-y-1/2 place-items-center rounded-full border border-[#9bd9ac]/25 text-white opacity-50 sm:-right-5" aria-hidden="true">
              <span className="absolute inset-5 rounded-full border border-[#9bd9ac]/20" />
              <KaizenMarkSvg size={240} variant="plain" className="h-[78%] w-[78%] rotate-[-12deg] opacity-60" decorative />
            </div>
            <div className="my-auto py-4">
              <h1 className="max-w-[13ch] text-[clamp(2.1rem,5.5vw,4.15rem)] font-extrabold leading-[1.02] tracking-tight">
                A campus we look after<span className="text-[#d9f876]">.</span>
              </h1>
              <p className="mt-4 max-w-[31ch] text-sm leading-relaxed text-[#d9ede0] sm:text-base">
                Report a maintenance issue and follow it through to repair.
              </p>
              <button type="button" onClick={signIn} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#d9f876] px-4 text-sm font-bold text-[#092f25] transition-colors hover:bg-[#e7ffa1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d9f876]">
                Continue to sign-in <ArrowUpRight size={17} aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs font-semibold text-[#d9ede0]">Report <span className="px-1 text-[#d9f876]">→</span> Assign <span className="px-1 text-[#d9f876]">→</span> Resolve</p>
          </section>

          <section className="flex flex-col justify-center rounded-3xl border border-[#d6e0d1] bg-[#fafbf5] p-6 sm:p-9">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Sign in</h2>
            <p className="mt-2 text-sm text-[#486357]">Choose your role to continue.</p>
            <div className="mt-5 space-y-2">
              {portals.map(({ Icon, label, description }) => (
                <button key={label} type="button" onClick={signIn} className="group flex min-h-14 w-full items-center gap-3 rounded-xl border border-[#d6e0d1] bg-[#f1f5eb] p-3 text-left transition-colors hover:border-[#74a691] hover:bg-[#e8f1e4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#207250]">
                  <Icon size={19} className="shrink-0 text-[#207250]" aria-hidden="true" />
                  <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{label}</span><span className="block text-xs text-[#486357]">{description}</span></span>
                  <ArrowUpRight size={15} className="shrink-0 text-[#207250] transition-transform motion-safe:group-hover:-translate-y-0.5" aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>
        </main>

        <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#d6e0d1] py-3 text-xs leading-relaxed text-[#486357]">
          <span>IIET · Department of Computer Science &amp; Engineering</span>
          <span>Gokul Krishna K.R · Nikhil Krishnan B · Nidha T.N · Muhammed Faris E.M</span>
        </footer>
      </div>
    </div>
  );
}
