import { ArrowUpRight, Building2, Lock, Wrench } from "lucide-react";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import BrandBar from "../components/BrandBar";
import { KaizenMarkSvg } from "../components/KaizenLogo";
import ProjectCredits from "../components/ProjectCredits";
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
    <div className="min-h-dvh bg-[#edf2e8] px-4 py-4 font-sans text-[#132e24] sm:px-7 sm:py-5 lg:px-12">
      <div className="mx-auto flex w-full max-w-lg flex-col sm:max-w-2xl lg:min-h-[calc(100dvh-2.5rem)] lg:max-w-6xl">
        <header className="pb-4 pt-[env(safe-area-inset-top)] lg:pb-5">
          <BrandBar tone="light" size="sm" className="lg:hidden" />
          <BrandBar tone="light" size="md" className="hidden lg:inline-flex" />
        </header>

        <main className="grid gap-4 lg:flex-1 lg:content-center lg:grid-cols-[1.25fr_1fr]">
          <section className="relative isolate flex min-w-0 flex-col overflow-hidden rounded-[22px] bg-[radial-gradient(ellipse_at_right,#225e45,#092f25_67%)] px-5 pb-5 pt-6 text-[#fafbf5] sm:px-7 sm:pb-6 sm:pt-8 lg:min-h-[460px] lg:justify-between lg:rounded-3xl lg:p-12">
            <div className="pointer-events-none absolute -right-12 -top-9 -z-10 grid aspect-square w-44 -rotate-6 place-items-center rounded-full border border-[#9bd9ac]/20 text-white opacity-35 lg:-right-5 lg:top-1/2 lg:w-[64%] lg:max-w-[360px] lg:-translate-y-1/2 lg:rotate-0 lg:opacity-50" aria-hidden="true">
              <span className="absolute inset-5 rounded-full border border-[#9bd9ac]/20" />
              <KaizenMarkSvg size={240} variant="plain" className="h-[78%] w-[78%] rotate-[-12deg] opacity-60" decorative />
            </div>
            <div className="lg:my-auto lg:py-4">
              <h1 className="max-w-[16ch] text-[clamp(1.75rem,6.6vw,2.45rem)] font-extrabold leading-[1.08] tracking-tight lg:max-w-[13ch] lg:text-[clamp(2.1rem,5.5vw,4.15rem)] lg:leading-[1.02]">
                A campus we look after<span className="text-[#d9f876]">.</span>
              </h1>
              <p className="mt-2.5 max-w-[33ch] text-sm leading-relaxed text-[#d9ede0] lg:mt-4 lg:max-w-[31ch] lg:text-base">
                Report a maintenance issue and follow it through to repair.
              </p>
              <button type="button" onClick={signIn} className="mt-4 inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-xl bg-[#d9f876] px-4 text-sm font-bold text-[#092f25] transition-colors hover:bg-[#e7ffa1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d9f876] sm:w-auto lg:mt-6">
                Continue to sign-in <ArrowUpRight size={17} aria-hidden="true" />
              </button>
            </div>
            <p className="mt-3 text-xs leading-5 text-[#d9ede0] lg:hidden">For HODs, technicians, and administrators.</p>
            <p className="hidden text-xs font-semibold text-[#d9ede0] lg:block">Report <span className="px-1 text-[#d9f876]">→</span> Assign <span className="px-1 text-[#d9f876]">→</span> Resolve</p>
          </section>

          <section className="hidden flex-col justify-center rounded-3xl border border-[#d6e0d1] bg-[#fafbf5] p-9 lg:flex">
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

        <footer className="mt-3 pb-[env(safe-area-inset-bottom)] lg:mt-5">
          <ProjectCredits variant="welcome" />
        </footer>
      </div>
    </div>
  );
}
