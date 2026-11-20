import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

import { Lock, User, ArrowRight, Loader2, Eye, EyeOff } from "lucide-react";
import api from "../services/api";

import AuthShell, {
  BackLink,
  Notice,
  fieldClass,
  labelClass,
  primaryBtnClass,
  useAuthMotion,
} from "../components/AuthShell";

function Login() {
  const [identifier, setIdentifier] = useState(() => localStorage.getItem("iiet_remember_me") === "true"
    ? localStorage.getItem("iiet_remembered_identifier") || ""
    : "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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

    setMessage("");
    setStatus("");
    setLoading(true);

    try {
      const res = await api.post("/auth/login", {
        identifier: identifier.trim(),
        password,
      });

      if (!res.data?.token || !res.data?.user) {
        throw new Error("Authentication failed");
      }

      const { token, user } = res.data;

      const role = String(user.role || "").trim().toLowerCase();

      /* SAVE ONLY V2 USER INFORMATION */

      // The existing V2 authentication uses a 7-day JWT.
      sessionStorage.setItem("token", token);

      if (rememberMe) {
        localStorage.setItem("iiet_remember_me", "true");
        localStorage.setItem("iiet_remembered_identifier", identifier.trim());
      } else {
        localStorage.removeItem("iiet_remember_me");
        localStorage.removeItem("iiet_remembered_identifier");
      }

      sessionStorage.setItem("userId", user.id || user._id || "");
      sessionStorage.setItem("role", user.role || "");
      sessionStorage.setItem("name", user.name || "");
      sessionStorage.setItem("email", user.email || "");
      sessionStorage.setItem("department", user.department || "");
      sessionStorage.setItem("adminLevel", user.adminLevel || "");
      sessionStorage.setItem("techId", user.techId || "");
      sessionStorage.setItem("phone", user.phone || "");

      /* Remove old V1 values if they still exist from previous testing. */
      localStorage.removeItem("regNo");
      localStorage.removeItem("roomNumber");
      sessionStorage.removeItem("techMasterId");

      /* ROLE-BASED REDIRECTION */

      if (role === "hod") {
        navigate("/hod", { replace: true });
      } else if (role === "managementadmin") {
        navigate("/management", { replace: true });
      } else if (role === "admin") {
        navigate("/admin", { replace: true });
      } else if (role === "technician") {
        navigate("/technician", { replace: true });
      } else {
        throw new Error("Unknown user role");
      }
    } catch (err) {
      console.error("Login error:", err);

      setStatus("error");

      const backendMessage =
        err.response?.data?.message ||
        err.message ||
        "Unable to sign in. Please check your credentials.";

      setMessage(backendMessage);
    } finally {
      setLoading(false);
    }
  };

  /* =========================================================
     UI
  ========================================================= */

  return (
    <AuthShell
      headline={
        <>
          Report it. Track it.
          <br />
          Get it fixed on campus.
        </>
      }
      sub="One place for departments, administration and technicians to handle every maintenance request."
    >
      <BackLink onClick={() => navigate("/")}>Back</BackLink>

      <h2 className="text-[clamp(1.375rem,1.2rem+0.8vw,1.75rem)] font-extrabold tracking-tight text-[#14212B]">
        Sign in
      </h2>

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
        initial="hidden"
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
              className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#8A96A1] transition-colors hover:bg-[#EAF4F5] hover:text-[#0B7F8C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1FBFC4]"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
        </motion.div>

        <motion.div
          variants={item}
          className="flex items-center justify-between gap-3"
        >
          <label className="flex min-h-[40px] cursor-pointer select-none items-center gap-2">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-[18px] w-[18px] rounded border-[#C9D1D8] accent-[#0E8F9A]"
            />
            <span className="text-[13px] text-[#66717C]">Remember login name</span>
          </label>

          <button
            type="button"
            onClick={() => navigate("/forgot-password")}
            className="min-h-[40px] cursor-pointer whitespace-nowrap rounded-full px-1 text-[13px] font-bold text-[#0E8F9A] transition-colors hover:text-[#0B7F8C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1FBFC4]"
          >
            Forgot password?
          </button>
        </motion.div>

        <motion.div variants={item}>
          <button type="submit" disabled={loading} className={primaryBtnClass}>
            {loading ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                <span>Signing in...</span>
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
