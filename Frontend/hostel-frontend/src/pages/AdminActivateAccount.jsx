import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ShieldCheck,
  LockKeyhole,
  UserRound,
  LoaderCircle,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { toast } from "react-toastify";
import api from "../services/api";

export default function AdminActivateAccount() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get("token");

  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);
  const [validToken, setValidToken] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const verifyToken = async () => {
      if (!token) {
        setValidToken(false);
        setLoading(false);
        return;
      }

      try {
        const response = await api.get(
          `/auth/verify-admin-activation?token=${encodeURIComponent(token)}`
        );

        if (cancelled) return;

        if (response.data?.valid && response.data?.admin) {
          setAdmin(response.data.admin);
          setValidToken(true);
        } else {
          setValidToken(false);
        }
      } catch (error) {
        if (cancelled) return;

        setValidToken(false);
        toast.error(
          error.response?.data?.message ||
            "This activation link is invalid or has expired."
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    verifyToken();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleActivate = async (event) => {
    event.preventDefault();

    if (!password || !confirmPassword) {
      toast.error("Please enter and confirm your password.");
      return;
    }

    if (password.length < 12) {
      toast.error("Password must contain at least 12 characters.");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    try {
      setActivating(true);

      const response = await api.post("/auth/activate-admin", {
        token,
        newPassword: password,
        confirmPassword,
      });

      toast.success(
        response.data?.message ||
          "Administrator account activated successfully."
      );

      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Unable to activate your account. Please try again."
      );
    } finally {
      setActivating(false);
    }
  };

  const designation =
    admin?.designation === "Management Representative"
      ? admin?.customDesignation
        ? `Management Representative · ${admin.customDesignation}`
        : "Management Representative"
      : admin?.designation === "AO"
        ? "Administrative Officer (AO)"
        : admin?.designation || "Administrator";

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="text-center">
          <LoaderCircle className="w-10 h-10 animate-spin mx-auto mb-4 text-emerald-400" />
          <p className="text-slate-300">Verifying your activation link...</p>
        </div>
      </main>
    );
  }

  if (!validToken || !admin) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <section className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-8 text-center shadow-2xl">
          <AlertCircle className="mx-auto mb-4 h-14 w-14 text-red-400" />

          <h1 className="text-2xl font-bold">
            Activation Link Unavailable
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-400">
            This link may have expired, already been used, or may be invalid.
            Please contact the administrator who created your account.
          </p>

          <button
            type="button"
            onClick={() => navigate("/login", { replace: true })}
            className="mt-6 w-full rounded-xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Return to Login
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-white flex items-center justify-center">
      <section className="w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-slate-900 shadow-2xl">
        <header className="bg-gradient-to-br from-emerald-500/20 via-slate-900 to-slate-900 px-7 pb-6 pt-8">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10">
            <ShieldCheck className="h-8 w-8 text-emerald-400" />
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400">
            KAIZEN · Administration
          </p>

          <h1 className="mt-3 text-3xl font-bold tracking-tight">
            Activate your account
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-400">
            Set a secure password to access your administrative account.
          </p>
        </header>

        <div className="px-7 pb-8">
          <div className="mb-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-start gap-3">
              <UserRound className="mt-1 h-5 w-5 shrink-0 text-emerald-400" />

              <div className="min-w-0">
                <p className="font-semibold">{admin.name}</p>
                <p className="mt-1 break-all text-sm text-slate-400">
                  {admin.email}
                </p>
                <p className="mt-2 text-xs font-medium text-emerald-300">
                  {designation}
                </p>
              </div>
            </div>
          </div>

          <div className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-400/15 bg-emerald-400/5 p-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <p className="text-xs leading-5 text-slate-300">
              Your activation link is valid. Create a password to finish
              setting up your account.
            </p>
          </div>

          <form onSubmit={handleActivate} className="space-y-5">
            <div>
              <label
                htmlFor="admin-password"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                New password
              </label>

              <div className="relative">
                <LockKeyhole className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />

                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  disabled={activating}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 py-3 pl-11 pr-12 text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-400"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>

              <p className="mt-2 text-xs text-slate-500">
                Use at least 12 characters.
              </p>
            </div>

            <div>
              <label
                htmlFor="admin-confirm-password"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Confirm password
              </label>

              <div className="relative">
                <LockKeyhole className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />

                <input
                  id="admin-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(event) =>
                    setConfirmPassword(event.target.value)
                  }
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  disabled={activating}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 py-3 pl-11 pr-12 text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-400"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword((value) => !value)
                  }
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={activating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3.5 font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {activating ? (
                <>
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                  Activating account...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-5 w-5" />
                  Activate account
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs leading-5 text-slate-500">
            After activation, you can sign in using your registered email
            and password.
          </p>
        </div>
      </section>
    </main>
  );
}
