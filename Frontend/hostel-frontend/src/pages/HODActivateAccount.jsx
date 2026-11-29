import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Building2,
  ArrowRight,
} from "lucide-react";
import api from "../services/api";

function HODActivateAccount() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const token = searchParams.get("token");

  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);

  const [hod, setHod] = useState(null);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  /* =========================================================
     VERIFY ACTIVATION TOKEN
  ========================================================= */

  useEffect(() => {
    const verifyToken = async () => {
      if (!token) {
        setError("This activation link is invalid or missing.");
        setLoading(false);
        return;
      }

      try {
        const response = await api.get(
          `/auth/verify-hod-activation?token=${encodeURIComponent(token)}`
        );

        setHod(response.data?.hod || response.data?.user || null);
      } catch (err) {
        console.error("Activation token verification error:", err);

        setError(
          err.response?.data?.message ||
            "This activation link is invalid or has expired."
        );
      } finally {
        setLoading(false);
      }
    };

    verifyToken();
  }, [token]);

  /* =========================================================
     ACTIVATE ACCOUNT
  ========================================================= */

  const handleActivate = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    if (!password || !confirmPassword) {
      setError("Please enter and confirm your password.");
      return;
    }

    if (password.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setActivating(true);

    try {
      await api.post("/auth/activate-hod", {
        token,
        newPassword: password,
        confirmPassword,
      });

      setMessage(
        "Your account has been activated successfully. Redirecting to login..."
      );

      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1800);
    } catch (err) {
      console.error("HOD activation error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to activate your account. Please try again."
      );
    } finally {
      setActivating(false);
    }
  };

  /* =========================================================
     LOADING
  ========================================================= */

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#F6F8FA] flex items-center justify-center p-5">
        <div className="flex flex-col items-center gap-4">
          <Loader2
            size={34}
            className="animate-spin text-[#17212B]"
          />

          <p className="text-sm font-medium text-[#66717C]">
            Verifying your activation link...
          </p>
        </div>
      </div>
    );
  }

  /* =========================================================
     INVALID / EXPIRED TOKEN
  ========================================================= */

  if (error && !hod) {
    return (
      <div className="min-h-[100dvh] bg-[#F6F8FA] flex items-center justify-center p-5">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-[480px] bg-white rounded-[28px] p-8 sm:p-10 shadow-[0_24px_70px_-25px_rgba(23,33,43,0.25)] border border-white"
        >
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-[#fff1f1] flex items-center justify-center">
              <AlertCircle
                size={30}
                className="text-[#a33b3b]"
              />
            </div>
          </div>

          <h1 className="text-2xl font-semibold text-[#17212B] text-center">
            Activation Link Invalid
          </h1>

          <p className="mt-3 text-sm leading-6 text-[#66717C] text-center">
            {error}
          </p>

          <button
            onClick={() => navigate("/login")}
            className="w-full h-14 mt-7 rounded-xl bg-[#17212B] text-white font-semibold flex items-center justify-center gap-2 hover:bg-[#0D151C] transition-all"
          >
            Go to Login
            <ArrowRight size={18} />
          </button>
        </motion.div>
      </div>
    );
  }

  /* =========================================================
     ACTIVATION FORM
  ========================================================= */

  return (
    <div className="min-h-[100dvh] bg-[#F6F8FA] flex items-center justify-center p-5 relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <motion.div
          animate={{
            scale: [1, 1.15, 1],
            x: [0, 35, 0],
            y: [0, 25, 0],
          }}
          transition={{
            duration: 18,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute -top-32 -left-32 w-[500px] h-[500px] rounded-full bg-[#dce8f5]/60 blur-[100px]"
        />

        <motion.div
          animate={{
            scale: [1, 1.2, 1],
            x: [0, -30, 0],
            y: [0, -25, 0],
          }}
          transition={{
            duration: 20,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute -bottom-40 -right-40 w-[500px] h-[500px] rounded-full bg-[#e4ece5]/70 blur-[110px]"
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-[500px]"
      >
        {/* Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#17212B] shadow-xl mb-5">
            <Building2
              size={29}
              className="text-white"
              strokeWidth={1.7}
            />
          </div>

          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#17212B]">
            Activate Your Account
          </h1>

          <p className="mt-2 text-sm font-medium text-[#66717C] tracking-wide">
            IIET Complaint Management System
          </p>
        </div>

        <div className="bg-white/90 backdrop-blur-xl rounded-[28px] p-7 sm:p-9 border border-white shadow-[0_24px_70px_-25px_rgba(23,33,43,0.25)]">
          {/* HOD information */}

          <div className="rounded-2xl bg-[#F6F8FA] border border-[#E8ECEF] p-5 mb-7">
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#89939D] mb-3">
              Account Created For
            </p>

            <h2 className="text-lg font-semibold text-[#17212B]">
              {hod?.name || "HOD"}
            </h2>

            {hod?.email && (
              <p className="mt-1 text-sm text-[#66717C]">
                {hod.email}
              </p>
            )}

            {hod?.department && (
              <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-[#56616B]">
                {String(hod.department).toUpperCase()} Department
              </p>
            )}
          </div>

          {/* Messages */}

          {error && (
            <div className="mb-6 rounded-2xl px-4 py-3.5 flex items-start gap-3 text-sm font-medium bg-[#fff1f1] text-[#a33b3b]">
              <AlertCircle
                size={19}
                className="mt-0.5 shrink-0"
              />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="mb-6 rounded-2xl px-4 py-3.5 flex items-start gap-3 text-sm font-medium bg-[#edf8f1] text-[#21613a]">
              <CheckCircle2
                size={19}
                className="mt-0.5 shrink-0"
              />
              <span>{message}</span>
            </div>
          )}

          <form
            onSubmit={handleActivate}
            className="space-y-5"
          >
            {/* Password */}

            <div className="space-y-2">
              <label className="block ml-1 text-xs font-bold text-[#34404B] uppercase tracking-[0.12em]">
                Create Password
              </label>

              <div className="relative">
                <Lock
                  size={19}
                  strokeWidth={1.8}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#89939D]"
                />

                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create your password"
                  className="w-full h-14 rounded-xl border border-[#E1E6EA] bg-[#F9FAFB] pl-12 pr-12 text-[#17212B] placeholder-[#9AA3AC] outline-none transition-all focus:border-[#17212B] focus:bg-white focus:ring-4 focus:ring-[#17212B]/5"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword((prev) => !prev)
                  }
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#89939D] hover:text-[#17212B]"
                >
                  {showPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            {/* Confirm Password */}

            <div className="space-y-2">
              <label className="block ml-1 text-xs font-bold text-[#34404B] uppercase tracking-[0.12em]">
                Confirm Password
              </label>

              <div className="relative">
                <Lock
                  size={19}
                  strokeWidth={1.8}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#89939D]"
                />

                <input
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) =>
                    setConfirmPassword(e.target.value)
                  }
                  placeholder="Confirm your password"
                  className="w-full h-14 rounded-xl border border-[#E1E6EA] bg-[#F9FAFB] pl-12 pr-12 text-[#17212B] placeholder-[#9AA3AC] outline-none transition-all focus:border-[#17212B] focus:bg-white focus:ring-4 focus:ring-[#17212B]/5"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword((prev) => !prev)
                  }
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#89939D] hover:text-[#17212B]"
                >
                  {showConfirmPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            {/* Password requirement */}

            <p className="text-xs text-[#89939D]">
              Password must contain at least 12 characters.
            </p>

            {/* Activate */}

            <motion.button
              type="submit"
              whileTap={{ scale: 0.985 }}
              disabled={activating || !!message}
              className="w-full h-14 mt-2 rounded-xl bg-[#17212B] text-white font-semibold tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-[#17212B]/15 hover:bg-[#0D151C] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {activating ? (
                <>
                  <Loader2
                    size={20}
                    className="animate-spin"
                  />
                  <span>Activating...</span>
                </>
              ) : (
                <>
                  <span>Activate Account</span>
                  <ArrowRight size={19} />
                </>
              )}
            </motion.button>
          </form>
        </div>

        <div className="mt-6 text-center">
          <p className="text-[11px] text-[#98A1AA] tracking-wide">
            IIET • Complaint Management
          </p>
        </div>
      </motion.div>
    </div>
  );
}

export default HODActivateAccount;
