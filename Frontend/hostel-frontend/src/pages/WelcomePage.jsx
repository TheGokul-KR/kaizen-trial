import { ArrowUpRight, CheckCircle2, ClipboardPlus, Wrench } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import BrandBar from "../components/BrandBar";
import ProjectCredits from "../components/ProjectCredits";
import { preloadDashboardPage } from "../services/dashboardPageLoaders";
import "./WelcomePage.css";

const workflow = [
  { label: "Report an issue", role: "Department", icon: ClipboardPlus },
  { label: "Assign the work", role: "Administration", icon: Wrench },
  { label: "Complete the repair", role: "Technician", icon: CheckCircle2 },
];

export default function WelcomePage() {
  useEffect(() => {
    if (!window.requestIdleCallback) return;
    const task = window.requestIdleCallback(() => preloadDashboardPage("/login"), { timeout: 1200 });
    return () => window.cancelIdleCallback(task);
  }, []);

  return (
    <div className="welcome-page">
      <div className="welcome-frame">
        <header className="welcome-header">
          <BrandBar tone="dark" size="sm" tagline={false} />
          <span className="welcome-product">Maintenance platform</span>
        </header>

        <main className="welcome-stage">
          <section className="welcome-sheet" aria-labelledby="welcome-heading">
            <h1 id="welcome-heading">
              Small fixes.<br />
              <span>Better campus.</span>
            </h1>
            <p>Report maintenance issues, track the work, and confirm the repair.</p>
            <Link
              className="welcome-signin"
              to="/login"
              onFocus={() => preloadDashboardPage("/login")}
              onPointerEnter={() => preloadDashboardPage("/login")}
            >
              Continue to sign-in
              <span className="welcome-signin-arrow"><ArrowUpRight size={19} aria-hidden="true" /></span>
            </Link>
          </section>

          <div className="welcome-art">
            <div className="welcome-orbit" aria-hidden="true" />
            <ol className="welcome-workflow" aria-label="Maintenance workflow">
              {workflow.map(({ label, role, icon: Icon }) => (
                <li className="welcome-step" key={label}>
                  <span className="welcome-step-icon"><Icon size={21} strokeWidth={1.8} aria-hidden="true" /></span>
                  <span className="welcome-step-copy">
                    <strong>{label}</strong>
                    <span>{role}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </main>

        <footer className="welcome-footer">
          <ProjectCredits variant="welcome" />
        </footer>
      </div>
    </div>
  );
}
