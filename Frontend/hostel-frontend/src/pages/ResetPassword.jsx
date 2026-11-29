import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Eye, EyeOff, Lock, ArrowRight } from "lucide-react";

import api from "../services/api";
import AuthShell, {
  BackLink,
  Notice,
  fieldClass,
  labelClass,
  primaryBtnClass,
  useAuthMotion,
} from "../components/AuthShell";

function ResetPassword() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { container, item } = useAuthMotion();

  const identifier = state?.identifier || sessionStorage.getItem("reset_identifier");

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [msg, setMsg] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetToken, setResetToken] = useState(null);
  const otpVerified = Boolean(resetToken);
  const inputsRef = useRef([]);

  useEffect(() => {
    if (!identifier) navigate("/forgot-password");
  }, [identifier, navigate]);

  const handleOTPChange = (value, index) => {
    if (!/^\d?$/.test(value)) return;
    const updated = [...otp];
    updated[index] = value;
    setOtp(updated);
    if (value && index < 5) {
      inputsRef.current[index + 1].focus();
    }
  };

  /* convenience only: Backspace moves back, pasting 6 digits fills every box */
  const handleOTPKeyDown = (event, index) => {
    if (event.key === "Backspace" && !otp[index] && index > 0) {
      inputsRef.current[index - 1].focus();
    }
  };

  const handleOTPPaste = (event) => {
    const digits = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!digits) return;
    event.preventDefault();
    const updated = ["", "", "", "", "", ""];
    digits.split("").forEach((digit, i) => {
      updated[i] = digit;
    });
    setOtp(updated);
    inputsRef.current[Math.min(digits.length, 5)]?.focus();
  };

  /* =========================================================
     VERIFY OTP / RESET PASSWORD  (logic unchanged)
  ========================================================= */

  const handleReset = async (e) => {
    e.preventDefault();
    setMsg("");
    setStatus("");
    const otpValue = otp.join("");

    if (!otpVerified) {
      if (otpValue.length !== 6) {
        setMsg("Enter valid 6-digit OTP.");
        setStatus("error");
        return;
      }
      try {
        setLoading(true);
        const { data } = await api.post("/auth/verify-forgot-otp", {
          identifier: identifier.trim(),
          otp: otpValue,
        });
        setResetToken(data.resetToken);
        setMsg("Identity verified. Enter your new password.");
        setStatus("success");
      } catch (err) {
        setMsg(err.response?.data?.message || "Invalid or expired OTP.");
        setStatus("error");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 12 || new TextEncoder().encode(password).length > 72) {
      setMsg("Use at least 12 characters and at most 72 bytes for your new password.");
      setStatus("error");
      return;
    }

    try {
      setLoading(true);
      await api.post("/auth/reset-password", {
        identifier: identifier.trim(),
        newPassword: password,
        resetToken,
      });
      sessionStorage.removeItem("reset_identifier");
      setMsg("Password updated. Taking you back...");
      setStatus("success");
      setTimeout(() => navigate("/"), 1500);
    } catch (err) {
      if (err.response?.status === 410) setResetToken(null);
      setMsg(err.response?.data?.message || "Reset failed.");
      setStatus("error");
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
          One last step to
          <br />
          secure your account.
        </>
      }
      sub="Confirm the code we emailed you, then choose a new password."
    >
      <BackLink onClick={() => navigate("/login")}>Cancel and go back</BackLink>

      {/* animated step indicator */}
      <div className="mb-4 flex items-center gap-2" aria-hidden="true">
        <span className="h-1.5 flex-1 rounded-full bg-[#1FBFC4]" />
        <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-[#E3E8EC]">
          <motion.span
            className="absolute inset-0 rounded-full bg-gradient-to-r from-[#1FBFC4] to-[#ffd166]"
            initial={false}
            animate={{ scaleX: otpVerified ? 1 : 0 }}
            style={{ originX: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          />
        </span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={otpVerified ? "password" : "code"}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
        >
          <h2 className="text-[clamp(1.5rem,1.2rem+1vw,1.875rem)] font-extrabold tracking-tight text-[#14212B]">
            {otpVerified ? "Set a new password" : "Enter your code"}
          </h2>
          <p className="mt-1 text-sm leading-6 text-[#7A8794]">
            {otpVerified
              ? "Choose a password you haven't used before."
              : "Type the 6-digit code sent to your email."}
          </p>
        </motion.div>
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {msg && (
          <Notice key={`${status}-${msg}`} type={status}>
            {msg}
          </Notice>
        )}
      </AnimatePresence>

      <form onSubmit={handleReset} className="mt-5 space-y-4 sm:mt-6 sm:space-y-5">
        {/* OTP */}
        {!otpVerified && (
          <motion.div
            variants={container}
            initial="hidden"
            animate="show"
            className="grid grid-cols-6 gap-2 sm:gap-3"
          >
            {otp.map((digit, index) => (
              <motion.input
                key={index}
                variants={item}
                ref={(el) => (inputsRef.current[index] = el)}
                value={digit}
                onChange={(e) => handleOTPChange(e.target.value, index)}
                onKeyDown={(e) => handleOTPKeyDown(e, index)}
                onPaste={handleOTPPaste}
                maxLength={1}
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                aria-label={`Digit ${index + 1}`}
                className={`${fieldClass} px-0 text-center !text-xl font-bold ${
                  digit ? "border-[#1FBFC4] bg-white" : ""
                }`}
              />
            ))}
          </motion.div>
        )}

        {/* New password */}
        {otpVerified && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-1.5"
          >
            <label htmlFor="new-password" className={labelClass}>
              New password
            </label>

            <div className="relative">
              <Lock
                size={19}
                strokeWidth={1.8}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8A96A1]"
              />

              <input
                id="new-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="new-password"
                className={`${fieldClass} pl-12 pr-14`}
                placeholder="Enter new password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#8A96A1] transition-colors hover:bg-[#EAF4F5] hover:text-[#0B7F8C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1FBFC4]"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </motion.div>
        )}

        <button type="submit" disabled={loading} className={primaryBtnClass}>
          {loading ? (
            <>
              <Loader2 className="animate-spin" size={20} />
              <span>Please wait...</span>
            </>
          ) : (
            <>
              <span>{otpVerified ? "Update password" : "Verify code"}</span>
              <ArrowRight size={19} strokeWidth={2} />
            </>
          )}
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-[#7A8794] sm:mt-6">
        Remembered it?{" "}
        <button
          type="button"
          onClick={() => navigate("/login")}
          className="min-h-[44px] cursor-pointer rounded-full px-1 font-bold text-[#0E8F9A] hover:text-[#0B7F8C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1FBFC4]"
        >
          Back to sign in
        </button>
      </p>
    </AuthShell>
  );
}

export default ResetPassword;
