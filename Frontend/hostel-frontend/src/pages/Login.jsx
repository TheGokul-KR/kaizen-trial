import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

import { Lock, User, ArrowRight, Eye, EyeOff } from "lucide-react";
import BrandLoader from "../components/BrandLoader";
import api from "../services/api";
import { storeSessionProfile } from "../utils/clearSession";
import { syncAndroidPush } from "../services/androidPush";
import { isAndroidApp } from "../utils/androidApp";

import AuthShell, {
  BackLink,
  Notice,
  fieldClass,
  labelClass,
  primaryBtnClass,
  useAuthMotion,
} from "../components/AuthShell";

function Login() {
  const canKeepSignedIn = isAndroidApp && window.kaizenScreenLock === true;
  const [identifier, setIdentifier] = useState(() => localStorage.getItem("iiet_remember_me") === "true"
    ? localStorage.getItem("iiet_remembered_identifier") || ""
    : "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(canKeepSignedIn);
  const [rememberMe, setRememberMe] = useState(() => {
    return localStorage.getItem("iiet_remember_me") === "true";
  });
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const { container, item } = useAuthMotion();

  /* =========================================================
     LOGIN  (logic unchanged)
  ========================================================= */

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;

    setMessage("");
    setStatus("");
    setLoading(true);

    try {
      const res = await api.post("/auth/login", {
        identifier: identifier.trim(),
        password,
        keepSignedIn: canKeepSignedIn && keepSignedIn,
      });

      if (!res.data?.user?.id) {
        throw new Error("Authentication failed");
      }

      const { user } = res.data;

      const role = String(user.role || "").trim().toLowerCase();

      storeSessionProfile(user);
      void syncAndroidPush(String(user.id)).catch(() => {});

      if (rememberMe) {
        localStorage.setItem("iiet_remember_me", "true");
        localStorage.setItem("iiet_remembered_identifier", identifier.trim());
      } else {
        localStorage.removeItem("iiet_remember_me");
        localStorage.removeItem("iiet_remembered_identifier");
      }

      /* Remove old V1 values if they still exist from previous testing. */
      localStorage.removeItem("regNo");
      localStorage.removeItem("roomNumber");
      sessionStorage.removeItem("techMasterId");

      /* ROLE-BASED REDIRECTION */

      const dashboard = { hod: "/hod", managementadmin: "/management", admin: "/admin", technician: "/technician" }[role];
      if (!dashboard) throw new Error("Unknown user role");
      navigate(dashboard, { replace: true, state: { signedIn: true } });
    } catch (err) {
      setStatus("error");

      if (err.response?.status === 429) {
        const retryAfter = err.response.headers?.["retry-after"];
        const seconds = /^\d+$/.test(retryAfter || "")
          ? Number(retryAfter)
          : Math.ceil((Date.parse(retryAfter) - Date.now()) / 1000);
        const minutes = Math.ceil(seconds / 60);
        const wait = Number.isFinite(minutes) && minutes > 0
          ? `in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`
          : "in a moment";
        setMessage(`Sign-in is temporarily limited. Try again ${wait}.`);
      } else {
        setMessage(err.response?.data?.message || err.message || "Unable to sign in. Please check your credentials.");
      }
    } finally {
      setLoading(false);
    }
  };

  /* =========================================================
     UI
  ========================================================= */

  return (
    <AuthShell
      headline="A campus we look after."
      sub="One place for departments, administration and technicians to handle every maintenance request."
    >
      <BackLink onClick={() => navigate("/")}>Back</BackLink>

      <h2 className="text-[clamp(1.5rem,1.2rem+0.8vw,2rem)] font-extrabold tracking-tight text-[#132e24]">
        Welcome back
      </h2>
      <p className="mt-1 text-sm text-[#486357]">Sign in to manage campus repairs.</p>

      <AnimatePresence mode="wait">
        {message && (
          <Notice key={`${status}-${message}`} type={status}>
            {message}
          </Notice>
        )}
      </AnimatePresence>

      <motion.form
        onSubmit={handleLogin}
        variants={container}
        initial={false}
        animate="show"
        className="mt-4 space-y-3.5 sm:mt-5 sm:space-y-4"
      >
        <motion.div variants={item} className="space-y-1.5">
          <label htmlFor="identifier" className={labelClass}>
            Email
          </label>
          <div className="relative">
            <User
              size={19}
              strokeWidth={1.8}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8A96A1]"
            />
            <input
              id="identifier"
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Enter your email"
              className={`${fieldClass} pl-12 pr-4`}
            />
          </div>
        </motion.div>

        <motion.div variants={item} className="space-y-1.5">
          <label htmlFor="password" className={labelClass}>
            Password
          </label>
          <div className="relative">
            <Lock
              size={19}
              strokeWidth={1.8}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8A96A1]"
            />
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className={`${fieldClass} pl-12 pr-14`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#687a6c] transition-colors hover:bg-[#e6f0df] hover:text-[#092f25] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#207250]"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
        </motion.div>

        {isAndroidApp && (
          <motion.div variants={item} className="rounded-xl border border-[#d6e0d1] bg-[#f1f5eb] px-3 py-2.5">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input type="checkbox" checked={keepSignedIn} disabled={!canKeepSignedIn} onChange={(e) => setKeepSignedIn(e.target.checked)}
                aria-describedby="keep-signed-in-help" className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[#207250]" />
              <span>
                <span className="block text-sm font-bold text-[#132e24]">Keep me signed in for 30 days</span>
                <span id="keep-signed-in-help" className="block text-xs leading-5 text-[#486357]">
                  {canKeepSignedIn ? "Use this on your own phone. Turn it off on a shared device." : "This option needs the latest KAIZEN app and an Android screen lock."}
                </span>
              </span>
            </label>
          </motion.div>
        )}

        <motion.div
          variants={item}
          className="flex items-center justify-between gap-3"
        >
          <label className="flex min-h-[40px] cursor-pointer select-none items-center gap-2">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-[18px] w-[18px] rounded border-[#d6e0d1] accent-[#207250]"
            />
            <span className="text-[13px] text-[#66717C]">Remember login name</span>
          </label>

          <button
            type="button"
            onClick={() => navigate("/forgot-password")}
            className="min-h-[40px] cursor-pointer whitespace-nowrap rounded-full px-1 text-[13px] font-bold text-[#207250] transition-colors hover:text-[#092f25] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#207250]"
          >
            Forgot password?
          </button>
        </motion.div>

        <motion.div variants={item}>
          <button type="submit" disabled={loading} className={primaryBtnClass}>
            {loading ? (
              <>
                <BrandLoader compact />
                <span>Signing in…</span>
              </>
            ) : (
              <>
                <span>Sign in</span>
                <ArrowRight size={19} strokeWidth={2} />
              </>
            )}
          </button>
        </motion.div>
      </motion.form>
    </AuthShell>
  );
}

export default Login;
