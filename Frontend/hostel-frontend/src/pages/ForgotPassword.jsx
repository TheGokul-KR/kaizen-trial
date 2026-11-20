import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Mail, ArrowRight } from "lucide-react";

import api from "../services/api";
import AuthShell, {
  BackLink,
  Notice,
  fieldClass,
  labelClass,
  primaryBtnClass,
  useAuthMotion,
} from "../components/AuthShell";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const { container, item } = useAuthMotion();

  /* =========================================================
     SEND OTP  (logic unchanged)
  ========================================================= */

  const handleSendOTP = async (e) => {
    e.preventDefault();
    setMsg("");
    setStatus("");

    if (!email) {
      setMsg("Institutional email is required.");
      setStatus("error");
      return;
    }

    try {
      setLoading(true);
      const cleanEmail = email.trim().toLowerCase();

      const res = await api.post("/auth/forgot-password", {
        identifier: cleanEmail,
      });

      setMsg(res.data.message || "Authorization code dispatched.");
      setStatus("success");

      setTimeout(() => {
        navigate("/reset-password", {
          state: { identifier: cleanEmail },
        });
      }, 1200);
    } catch (err) {
      setMsg(err.response?.data?.message || "Recovery transmission failed.");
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
          Locked out?
          <br />
          We'll get you back in.
        </>
      }
      sub="Verify your email and set a new password in two quick steps."
    >
      <BackLink onClick={() => navigate("/login")}>Back to sign in</BackLink>

      <h2 className="text-[clamp(1.5rem,1.2rem+1vw,1.875rem)] font-extrabold tracking-tight text-[#14212B]">
        Forgot password
      </h2>
      <p className="mt-1 text-sm leading-6 text-[#7A8794]">
        Enter your registered email and we'll send you a 6-digit code.
      </p>

      <AnimatePresence mode="wait">
        {msg && (
          <Notice key={`${status}-${msg}`} type={status}>
            {msg}
          </Notice>
        )}
      </AnimatePresence>

      <motion.form
        onSubmit={handleSendOTP}
        variants={container}
        initial="hidden"
        animate="show"
        className="mt-6 space-y-4"
      >
        <motion.div variants={item} className="space-y-1.5">
          <label htmlFor="email" className={labelClass}>
            Registered email
          </label>
          <div className="relative">
            <Mail
              size={19}
              strokeWidth={1.8}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8A96A1]"
            />
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              className={`${fieldClass} pl-12 pr-4`}
              placeholder="Enter your registered email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </motion.div>

        <motion.div variants={item}>
          <button type="submit" disabled={loading} className={primaryBtnClass}>
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={20} />
                <span>Sending code...</span>
              </>
            ) : (
              <>
                <span>Send verification code</span>
                <ArrowRight size={19} strokeWidth={2} />
              </>
            )}
          </button>
        </motion.div>
      </motion.form>

      <p className="mt-6 text-center text-xs leading-5 text-[#7A8794]">
        Didn't get the code? Check your spam folder.
      </p>
    </AuthShell>
  );
}

export default ForgotPassword;