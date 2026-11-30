import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Bell, ChevronRight, CircleHelp, Info, LogOut, ShieldCheck, Smartphone, UserRound } from "lucide-react";
import { signOut } from "../services/sessionActions";
import KaizenLogo from "../components/KaizenLogo";
import { getInitials } from "../components/settings/settingsKit";
import AccountSettings from "../components/settings/AccountSettings";
import SecuritySettings from "../components/settings/SecuritySettings";
import NotificationSettings from "../components/settings/NotificationSettings";
import DeviceSettings from "../components/settings/DeviceSettings";
import HelpSupport from "../components/settings/HelpSupport";
import AboutKaizen from "../components/settings/AboutKaizen";
import "../styles/settings.css";

const sections = [
  { id: "account", label: "Account", description: "Profile and role details", icon: UserRound, Panel: AccountSettings },
  { id: "security", label: "Security", description: "Change your password", icon: ShieldCheck, Panel: SecuritySettings },
  { id: "notifications", label: "Notifications", description: "Manage ticket alerts", icon: Bell, Panel: NotificationSettings },
  { id: "device", label: "This device", description: "Saved sign-in email", icon: Smartphone, Panel: DeviceSettings },
  { id: "help", label: "Help & Support", description: "Ticket workflow and contact", icon: CircleHelp, Panel: HelpSupport },
  { id: "about", label: "About KAIZEN", description: "The platform and team", icon: Info, Panel: AboutKaizen },
];

// Indices refer to the ticket stages shown in Help & Support.
const roleInfo = {
  hod: {
    title: "Head of Department",
    stages: [0, 4],
    responsibilities: [
      ["Report an issue", "Create a ticket with the correct department and location."],
      ["Track repairs", "Follow status and technician updates for your department."],
      ["Review completed work", "Confirm the repair or send it back for more work."],
    ],
  },
  admin: {
    title: "Administrator",
    stages: [1, 2, 5],
    responsibilities: [
      ["Verify and assign", "Review reports and assign repairs within your permissions."],
      ["Monitor operations", "Track progress, pending actions and escalated tickets."],
      ["Manage closure", "Review work and close tickets when your permissions allow it."],
    ],
  },
  technician: {
    title: "Technician",
    stages: [2, 3, 4],
    responsibilities: [
      ["Accept assignments", "Review the tickets assigned to you."],
      ["Update work progress", "Start work and keep the repair status current."],
      ["Submit a repair", "Record completed work and evidence for review."],
    ],
  },
};

function readUserDetails() {
  let stored = {};
  try {
    stored = JSON.parse(sessionStorage.getItem("user") || "{}") || {};
  } catch {
    // Older saved sessions may have individual fields only.
  }
  const pick = (key) => sessionStorage.getItem(key) || stored[key] || "";
  return {
    name: pick("name") || "User",
    email: pick("email"),
    department: pick("department"),
    phone: pick("phone"),
    adminLevel: pick("adminLevel"),
    techId: pick("techId"),
    designation: pick("designation") || stored.customDesignation || "",
  };
}

export default function Settings({ role }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const selected = sections.find(({ id }) => id === params.get("section"));
  const active = selected?.id;
  const Panel = (selected || sections[0]).Panel;
  const currentRole = roleInfo[role] ? role : "admin";
  const details = roleInfo[currentRole];
  const dashboardPath = "/" + currentRole;
  const settingsPath = dashboardPath + "/settings";
  const [user] = useState(readUserDetails);
  const pageHeading = useRef(null);
  const content = useRef(null);
  const lastSection = useRef(active);
  const logoutDialog = useRef(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (lastSection.current === active) return;
    lastSection.current = active;
    window.scrollTo({ top: 0, behavior: "instant" });
    const heading = active ? content.current?.querySelector("h2") : pageHeading.current;
    heading?.focus({ preventScroll: true });
  }, [active]);

  const returnToMenu = () => {
    if (location.state?.fromSettingsMenu) navigate(-1);
    else navigate(settingsPath, { replace: true });
  };

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    if (await signOut()) navigate("/login", { replace: true });
    else setSigningOut(false);
  };

  return (
    <div className="kaizen-settings" data-role={currentRole} data-section-open={Boolean(active)}>
      <header className="ks-topbar">
        <div className="ks-topbar-inner">
          <KaizenLogo size={36} withText className="ks-brand" tone={currentRole === "technician" ? "light" : "dark"} />
          <Link to={dashboardPath} className="ks-back ks-back-dashboard" aria-label="Back to dashboard">
            <ArrowLeft size={17} aria-hidden="true" /> Dashboard
          </Link>
          {active && (
            <button type="button" onClick={returnToMenu} className="ks-back ks-back-menu">
              <ArrowLeft size={17} aria-hidden="true" /> All settings
            </button>
          )}
        </div>
      </header>

      <main className="ks-main">
        <h1 ref={pageHeading} tabIndex={-1} className="ks-title">Settings</h1>
        <div className="ks-layout">
          <aside className="ks-menu">
            <div className="ks-profile">
              <div className="ks-avatar" aria-hidden="true">{getInitials(user.name)}</div>
              <div className="min-w-0">
                <p className="ks-profile-name">{user.name}</p>
                <p className="ks-profile-role">{details.title}{user.department ? " · " + user.department : ""}</p>
              </div>
            </div>
            <nav aria-label="Settings sections" className="ks-menu-list">
              {sections.map(({ id, label, description, icon: Icon }) => (
                <Link
                  key={id}
                  to={settingsPath + "?section=" + id}
                  replace={Boolean(active)}
                  state={{ fromSettingsMenu: !active || Boolean(location.state?.fromSettingsMenu) }}
                  aria-current={active === id ? "page" : undefined}
                  className="ks-menu-link"
                >
                  <span className="ks-icon"><Icon size={20} aria-hidden="true" /></span>
                  <span className="ks-menu-copy">
                    <span className="ks-menu-label">{label}</span>
                    <span className="ks-menu-description">{description}</span>
                  </span>
                  <ChevronRight size={17} className="ks-chevron" aria-hidden="true" />
                </Link>
              ))}
            </nav>
            <button type="button" className="ks-button ks-signout" onClick={() => logoutDialog.current?.showModal()}>
              <LogOut size={17} aria-hidden="true" /> Sign out
            </button>
          </aside>

          <section className="ks-content" ref={content} aria-labelledby="settings-section-title">
            <Panel key={active || "account"} user={user} details={details} role={currentRole} />
          </section>
        </div>
      </main>

      <dialog
        ref={logoutDialog}
        className="ks-dialog"
        aria-labelledby="ks-logout-title"
        onCancel={(event) => { if (signingOut) event.preventDefault(); }}
      >
        <h2 id="ks-logout-title">Sign out of KAIZEN?</h2>
        <p>You’ll need to sign in again to open your dashboard.</p>
        <div className="ks-actions">
          <button type="button" autoFocus className="ks-button" disabled={signingOut} onClick={() => logoutDialog.current?.close()}>
            Stay signed in
          </button>
          <button type="button" className="ks-button ks-danger" disabled={signingOut} onClick={handleLogout}>
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
