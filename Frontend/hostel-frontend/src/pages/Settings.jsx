import { signOut } from "../services/sessionActions";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  CircleHelp,
  Info,
  LogOut,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import api from "../services/api";
import BrandBar from "../components/BrandBar";
import { getSettingsTheme } from "../components/settings/settingsThemes";
import { getInitials } from "../components/settings/settingsKit";
import AccountSettings from "../components/settings/AccountSettings";
import SecuritySettings from "../components/settings/SecuritySettings";
import NotificationSettings from "../components/settings/NotificationSettings";
import HelpSupport from "../components/settings/HelpSupport";
import AboutKaizen from "../components/settings/AboutKaizen";

const sections = [
  { id: "account", label: "Account", description: "Your profile", icon: UserRound },
  { id: "security", label: "Security", description: "Password and access", icon: ShieldCheck },
  { id: "notifications", label: "Notifications", description: "Browser alerts", icon: Bell },
  { id: "help", label: "Help & Support", description: "How KAIZEN works", icon: CircleHelp },
  { id: "about", label: "About KAIZEN", description: "The platform and team", icon: Info },
];

// `stages` = ticket lifecycle steps this role owns (0 Reported ... 5 Closed)
const roleInfo = {
  hod: {
    title: "Head of Department",
    short: "HOD",
    stages: [0, 4],
    responsibilities: [
      ["Create maintenance tickets", "Report issues with the correct department and location."],
      ["Track progress", "Monitor ticket status, technician updates and pending work."],
      ["Confirm resolutions", "Review completed work and confirm the issue is fixed."],
    ],
  },
  admin: {
    title: "Administrator",
    short: "Admin",
    stages: [1, 2, 5],
    responsibilities: [
      ["Verify and assign", "Review tickets and assign work within your permissions."],
      ["Monitor operations", "Track progress, pending actions and escalated tickets."],
      ["Manage closure", "Review completed tickets and close them through the workflow."],
    ],
  },
  technician: {
    title: "Technician",
    short: "Technician",
    stages: [2, 3, 4],
    responsibilities: [
      ["Accept assignments", "Review the tickets assigned to you."],
      ["Update work progress", "Start work and keep progress current."],
      ["Submit resolution", "Record the completed work for HOD review."],
    ],
  },
};

const emptyFeedback = { type: "", message: "" };
const emptyForm = { currentPassword: "", newPassword: "", confirmPassword: "" };

function readUserDetails() {
  let stored = {};
  try {
    stored = JSON.parse(sessionStorage.getItem("user") || "{}");
  } catch {
    stored = {};
  }
  const pick = (key) => sessionStorage.getItem(key) || stored[key] || "";

  return {
    name: pick("name") || "User",
    email: pick("email"),
    department: pick("department"),
    phone: pick("phone"),
    adminLevel: pick("adminLevel"),
    techId: pick("techId"),
    designation:
      sessionStorage.getItem("designation") ||
      stored.designation ||
      stored.customDesignation ||
      "",
  };
}

export default function Settings({ role }) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  const storedRole = String(role || sessionStorage.getItem("role") || "").toLowerCase();
  const currentRole = storedRole.includes("hod")
    ? "hod"
    : storedRole.includes("technician")
      ? "technician"
      : "admin";

  const details = roleInfo[currentRole];
  const dashboardPath = `/${currentRole}`;
  const user = useMemo(readUserDetails, []);
  const theme = getSettingsTheme(currentRole);

  // Desktop opens on Account (two-pane); mobile starts on the menu list.
  const [active, setActive] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(min-width: 1024px)").matches
      ? "account"
      : null
  );
  const current = active || "account";

  const [form, setForm] = useState(emptyForm);
  const [visible, setVisible] = useState({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(emptyFeedback);
  const [showLogout, setShowLogout] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [active]);

  useEffect(() => {
    if (!showLogout) return;
    const onKey = (e) => e.key === "Escape" && setShowLogout(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showLogout]);

  const openSection = (id) => {
    setActive(id);
    setFeedback(emptyFeedback);
  };

  const changeField = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
    setFeedback(emptyFeedback);
  };

  const fail = (message) => setFeedback({ type: "error", message });

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    setFeedback(emptyFeedback);

    if (!form.currentPassword || !form.newPassword || !form.confirmPassword)
      return fail("Complete all password fields.");
    if (form.newPassword.length < 6)
      return fail("Your new password must contain at least 6 characters.");
    if (form.newPassword !== form.confirmPassword)
      return fail("The new passwords do not match.");
    if (form.currentPassword === form.newPassword)
      return fail("Your new password must be different from your current password.");

    const token = sessionStorage.getItem("token");
    if (!token) return fail("Your session is missing. Please sign in again.");

    setSaving(true);
    try {
      const response = await api.post("/auth/change-password", form, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setFeedback({
        type: "success",
        message: response.data?.message || "Password changed successfully.",
      });
      setForm(emptyForm);
      await signOut();
      navigate("/login", { replace: true });
    } catch (error) {
      fail(
        error.response?.data?.message ||
          "Unable to change your password. Check your current password and try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  const panels = {
    account: <AccountSettings user={user} details={details} currentRole={currentRole} theme={theme} />,
    security: (
      <SecuritySettings
        form={form}
        changeField={changeField}
        visible={visible}
        setVisible={setVisible}
        saving={saving}
        feedback={feedback}
        onSubmit={handlePasswordChange}
        theme={theme}
      />
    ),
    notifications: (
      <NotificationSettings navigate={navigate} dashboardPath={dashboardPath} theme={theme} />
    ),
    help: <HelpSupport details={details} theme={theme} />,
    about: <AboutKaizen theme={theme} />,
  };

  return (
    <div className={`min-h-screen ${theme.page}`}>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-3 sm:px-6 lg:px-8">
          <div className="min-w-0 shrink">
            <div className="hidden sm:block">
              <BrandBar tone="light" size="sm" org="right" />
            </div>
            <div className="sm:hidden">
              <BrandBar tone="light" size="sm" org="none" />
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate(dashboardPath)}
            aria-label="Back to dashboard"
            className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-600 transition sm:px-3.5 ${theme.headerBtn}`}
          >
            <ArrowLeft size={16} />
            <span className="hidden sm:inline">Back to dashboard</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <h1 className="mb-5 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
          Settings
        </h1>

        <div className="grid gap-5 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start">
          {/* Sidebar (mobile: menu list) */}
          <aside
            className={`space-y-3 lg:sticky lg:top-20 ${
              active ? "hidden lg:block" : "block"
            }`}
          >
            <div
              className={`relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br p-4 ${theme.heroBg}`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white ${theme.avatar}`}
                >
                  {getInitials(user.name)}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">{user.name}</p>
                  <p className="truncate text-sm text-slate-600">{details.title}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-600">
                <span className="relative flex h-2 w-2 shrink-0">
                  {!reduce && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                  )}
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                <span>Signed in</span>
                {user.department && (
                  <span className="ml-auto max-w-[60%] truncate rounded-full border border-slate-200 bg-white/70 px-2 py-0.5 text-slate-500">
                    {user.department}
                  </span>
                )}
              </div>
            </div>

            <nav className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
              {sections.map(({ id, label, description, icon: Icon }) => {
                const isActive = id === active;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => openSection(id)}
                    aria-current={isActive ? "page" : undefined}
                    className="group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left"
                  >
                    {isActive && (
                      <motion.span
                        layoutId="settings-nav-active"
                        className={`absolute inset-0 rounded-xl border ${theme.softBox}`}
                        transition={{ type: "spring", stiffness: 420, damping: 36 }}
                      />
                    )}
                    <span
                      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        isActive ? `${theme.avatar} text-white` : theme.iconBox
                      }`}
                    >
                      <Icon size={19} />
                    </span>
                    <span className="relative min-w-0 flex-1">
                      <span className="block text-sm font-bold text-slate-900">{label}</span>
                      <span className="block truncate text-xs text-slate-500">{description}</span>
                    </span>
                    <ChevronRight
                      size={17}
                      className="relative shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5"
                    />
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setShowLogout(true)}
                className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-rose-700 transition hover:bg-rose-50"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-50">
                  <LogOut size={19} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">Sign out</span>
                  <span className="block text-xs text-rose-500">End your session</span>
                </span>
              </button>
            </nav>
          </aside>

          {/* Content panel */}
          <section className={`min-w-0 ${active ? "block" : "hidden lg:block"}`}>
            <button
              type="button"
              onClick={() => openSection(null)}
              className={`mb-4 inline-flex items-center gap-2 text-sm font-semibold lg:hidden ${theme.link}`}
            >
              <ArrowLeft size={16} />
              Settings
            </button>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={current}
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  {panels[current]}
                </motion.div>
              </AnimatePresence>
            </div>
          </section>
        </div>

        <footer className="mt-8 flex flex-col gap-1 text-xs text-slate-400 sm:flex-row sm:justify-between">
          <span>KAIZEN: Small Fixes, Better Campus.</span>
          <span>IIET Maintenance System</span>
        </footer>
      </main>

      <AnimatePresence>
        {showLogout && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => e.target === e.currentTarget && setShowLogout(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="logout-title"
              initial={reduce ? false : { opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                <LogOut size={21} />
              </div>
              <h2 id="logout-title" className="mt-4 text-lg font-extrabold">
                Sign out of KAIZEN?
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-slate-500">
                You will need to sign in again to reach your dashboard.
              </p>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  autoFocus
                  onClick={() => setShowLogout(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50"
                >
                  Stay signed in
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-700"
                >
                  Sign out
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}