import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, Lock, ShieldCheck, Loader2 } from "lucide-react";
import api from "../services/api";

const TechnicianActivateAccount = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const token = searchParams.get("token");

  const [technician, setTechnician] = useState(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  /* =========================================================
     VERIFY ACTIVATION TOKEN
  ========================================================= */

  useEffect(() => {
    const verifyToken = async () => {
      if (!token) {
        setError("Invalid activation link. Activation token is missing.");
        setLoading(false);
        return;
      }

      try {
        const response = await api.get(
          `/auth/verify-technician-activation?token=${encodeURIComponent(
            token
          )}`
        );

        if (response.data?.valid) {
          setTechnician(response.data.technician);
        } else {
          setError("This activation link is invalid or expired.");
        }
      } catch (err) {
        console.error("Technician activation verification error:", err);

        setError(
          err.response?.data?.message ||
            "This activation link is invalid or expired."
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

    setError("");
    setSuccess("");

    if (!newPassword || !confirmPassword) {
      setError("Please enter and confirm your password.");
      return;
    }

    if (newPassword.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!token) {
      setError("Invalid activation token.");
      return;
    }

    try {
      setActivating(true);

      const response = await api.post("/auth/activate-technician", {
        token,
        newPassword,
        confirmPassword,
      });

      setSuccess(
        response.data?.message ||
          "Technician account activated successfully."
      );

      setNewPassword("");
      setConfirmPassword("");

      /*
       * Give the user a moment to see the success message
       * before taking them to login.
       */
      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1800);
    } catch (err) {
      console.error("Technician activation error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to activate technician account."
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
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl text-center">
          <div className="flex justify-center mb-5">
            <div className="w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center">
              <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
            </div>
          </div>

          <h2 className="text-xl font-semibold text-slate-900">
            Verifying Activation Link
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Please wait while we verify your technician account.
          </p>
        </div>
      </div>
    );
  }

  /* =========================================================
     INVALID / EXPIRED TOKEN
  ========================================================= */

  if (error && !technician) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl text-center">
          <div className="flex justify-center mb-5">
            <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center">
              <ShieldCheck className="w-7 h-7 text-red-600" />
            </div>
          </div>

          <h2 className="text-xl font-semibold text-slate-900">
            Activation Link Invalid
          </h2>

          <p className="mt-3 text-sm text-red-600">
            {error}
          </p>

          <button
            type="button"
            onClick={() => navigate("/login")}
            className="mt-6 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  /* =========================================================
     ACTIVATION PAGE
  ========================================================= */

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="rounded-2xl bg-white shadow-2xl overflow-hidden">

          {/* HEADER */}

          <div className="bg-slate-900 px-7 py-8 text-center">
            <div className="mx-auto mb-4 w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center">
              <ShieldCheck className="w-7 h-7 text-white" />
            </div>

            <h1 className="text-2xl font-bold text-white">
              Activate Technician Account
            </h1>

            <p className="mt-2 text-sm text-slate-300">
              Create your password to activate your IIET technician account.
            </p>
          </div>

          {/* CONTENT */}

          <div className="p-7">

            {/* TECHNICIAN DETAILS */}

            {technician && (
              <div className="mb-6 rounded-xl bg-slate-50 border border-slate-200 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Technician Account
                </p>

                <p className="mt-1 text-base font-semibold text-slate-900">
                  {technician.name}
                </p>

                <div className="mt-3 space-y-1 text-sm text-slate-600">
                  <p>
                    <span className="font-medium">Technician ID:</span>{" "}
                    {technician.techId || "—"}
                  </p>

                  <p>
                    <span className="font-medium">Email:</span>{" "}
                    {technician.email}
                  </p>

                  {technician.department && (
                    <p>
                      <span className="font-medium">Department:</span>{" "}
                      {technician.department.toUpperCase()}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* ERROR */}

            {error && (
              <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* SUCCESS */}

            {success && (
              <div className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
                {success}
                <div className="mt-1 text-xs text-green-600">
                  Redirecting you to login...
                </div>
              </div>
            )}

            <form onSubmit={handleActivate} className="space-y-5">

              {/* NEW PASSWORD */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Create Password
                </label>

                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />

                  <input
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter your password"
                    disabled={activating}
                    className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-11 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword((prev) => !prev)
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>

                <p className="mt-1.5 text-xs text-slate-500">
                  Password must contain at least 12 characters.
                </p>
              </div>

              {/* CONFIRM PASSWORD */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Confirm Password
                </label>

                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />

                  <input
                    type={
                      showConfirmPassword ? "text" : "password"
                    }
                    value={confirmPassword}
                    onChange={(e) =>
                      setConfirmPassword(e.target.value)
                    }
                    placeholder="Confirm your password"
                    disabled={activating}
                    className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-11 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword((prev) => !prev)
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              {/* SUBMIT */}

              <button
                type="submit"
                disabled={activating || !!success}
                className="w-full rounded-xl bg-slate-900 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {activating ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Activating Account...
                  </span>
                ) : (
                  "Activate Account"
                )}
              </button>
            </form>

            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="text-sm font-medium text-slate-500 hover:text-slate-900 transition"
              >
                Already activated? Go to Login
              </button>
            </div>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">
          IIET Maintenance Management System
        </p>
      </div>
    </div>
  );
};

export default TechnicianActivateAccount;
