import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Search,
  RefreshCw,
  UserRound,
  UserPlus,
  ShieldCheck,
  Mail,
  Phone,
  AlertCircle,
  LoaderCircle,
  LockKeyhole,
  Power,
  CheckCircle2,
  Trash2,
  X,
} from "lucide-react";
import api from "../services/api";

/* Shared look (same as the Admin dashboard) */
const CARD =
  "rounded-[22px] border border-teal-100/70 bg-white shadow-[0_10px_26px_-14px_rgba(13,148,136,0.45)]";

const FIELD =
  "h-11 w-full rounded-2xl border border-teal-100 bg-[#eaf7f6] px-3.5 text-sm font-medium text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-teal-300 focus:bg-white focus:ring-2 focus:ring-teal-500/30";

export default function AdminAdministratorRegistry() {
  const [administrators, setAdministrators] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [isInitialAdmin, setIsInitialAdmin] = useState(false);
  const [currentPermissions, setCurrentPermissions] = useState([]);

  const canViewAdmins =
    isInitialAdmin || currentPermissions.includes("admins.view");

  const canCreateAdmins =
    isInitialAdmin || currentPermissions.includes("admins.create");

  const canDeactivateAdmins =
    isInitialAdmin || currentPermissions.includes("admins.deactivate");
  const [accessChecked, setAccessChecked] = useState(false);
  const [actionId, setActionId] = useState("");

  /* In-page message and confirmation popup (replace the browser alert/confirm) */
  const [notice, setNotice] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);

  /* Same page background and font as the Admin dashboard. Restored on leave. */
  useEffect(() => {
    const root = document.documentElement;
    const prevScheme = root.style.colorScheme;
    const prevBg = root.style.backgroundColor;
    root.style.colorScheme = "light";
    root.style.backgroundColor = "#e6f7f5";

    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href =
      "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(font);

    return () => {
      root.style.colorScheme = prevScheme;
      root.style.backgroundColor = prevBg;
      font.remove();
    };
  }, []);

  /* Escape closes the confirmation popup */
  useEffect(() => {
    if (!confirmAction) return undefined;

    const onKey = (event) => {
      if (event.key === "Escape") setConfirmAction(null);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmAction]);

  const loadAdministrators = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      // The administrators endpoint checks its own permissions.
      const [accessResult, listResult] = await Promise.allSettled([
        api.get("/admin/my-access"),
        api.get("/admin/administrators"),
      ]);
      if (accessResult.status === "rejected") throw accessResult.reason;
      const accessResponse = accessResult.value;
      const admin = accessResponse.data?.admin;

      if (!admin || !Array.isArray(admin.permissions)) {
        throw new Error("Unable to verify administrator permissions.");
      }

      setIsInitialAdmin(admin.isInitialAdmin === true);
      setCurrentPermissions(admin.permissions);
      setAccessChecked(true);

      const hasRegistryAccess =
        admin.isInitialAdmin === true ||
        admin.permissions.includes("admins.view");

      if (!hasRegistryAccess) {
        setAdministrators([]);
        return;
      }

      if (listResult.status === "rejected") throw listResult.reason;
      const response = listResult.value;
      const accounts = response.data?.administrators;

      if (!Array.isArray(accounts)) {
        throw new Error("The server returned an invalid administrator list.");
      }

      setAdministrators(accounts);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load administrator accounts."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  /* Step 1: the buttons only open the confirmation popup */
  const handleAdministratorStatus = (admin) => {
    setConfirmAction({ kind: "status", admin });
  };

  const handlePermanentDeleteAdministrator = (admin) => {
    setConfirmAction({ kind: "delete", admin });
  };

  /* Step 2: the popup's confirm button runs the same requests as before */
  const runStatusChange = async (admin) => {
    const shouldDeactivate = admin.isActive === true;
    const action = shouldDeactivate ? "deactivate" : "reactivate";

    setActionId(admin._id);
    setError("");
    setNotice(null);

    try {
      const response = await api.patch(
        `/admin/administrators/${admin._id}/${action}`
      );

      await loadAdministrators(true);

      setNotice({
        type: "success",
        message:
          response.data?.message ||
          `Administrator ${shouldDeactivate ? "deactivated" : "reactivated"} successfully.`,
      });
    } catch (err) {
      setError(
        err.response?.data?.message || `Failed to ${action} administrator.`
      );
    } finally {
      setActionId("");
    }
  };

  const runPermanentDelete = async (admin) => {
    setActionId(admin._id);
    setError("");
    setNotice(null);

    try {
      const response = await api.delete(`/admin/administrators/${admin._id}`);

      await loadAdministrators(true);

      setNotice({
        type: "success",
        message:
          response.data?.message ||
          "Administrator account permanently deleted.",
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to permanently delete administrator."
      );
    } finally {
      setActionId("");
    }
  };

  const confirmAndRun = () => {
    if (!confirmAction) return;

    const { kind, admin } = confirmAction;
    setConfirmAction(null);

    if (kind === "delete") runPermanentDelete(admin);
    else runStatusChange(admin);
  };

  useEffect(() => {
    loadAdministrators();
  }, [loadAdministrators]);

  const filteredAdministrators = useMemo(() => {
    const term = search.trim().toLowerCase();

    return administrators.filter((admin) => {
      const designation =
        admin.designation === "Management Representative"
          ? admin.customDesignation || "Management Representative"
          : admin.designation || admin.adminLevel || "Administrator";

      const matchesSearch =
        !term ||
        [
          admin.name,
          admin.email,
          admin.phone,
          designation,
          admin.permissionProfile,
        ].some((value) => String(value || "").toLowerCase().includes(term));

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && admin.isActive === true) ||
        (statusFilter === "inactive" && admin.isActive !== true) ||
        (statusFilter === "pending" && admin.accountActivated !== true);

      return matchesSearch && matchesStatus;
    });
  }, [administrators, search, statusFilter]);

  const activeCount = administrators.filter(
    (admin) => admin.isActive === true
  ).length;

  const pendingCount = administrators.filter(
    (admin) => admin.accountActivated !== true
  ).length;

  const pageStyle = {
    colorScheme: "light",
    fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
  };

  if (!loading && accessChecked && !canViewAdmins) {
    return (
      <main
        className="min-h-dvh bg-[#e6f7f5] p-4 sm:p-8"
        style={pageStyle}
      >
        <div className={`${CARD} mx-auto max-w-2xl p-8 text-center`}>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <LockKeyhole size={26} />
          </div>
          <h1 className="mt-4 text-lg font-extrabold text-[#0f2f3a]">
            Restricted access
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Only administrators with registry access can view administrator
            accounts.
          </p>
          <Link
            to="/admin"
            className="mt-5 inline-flex h-10 items-center rounded-full bg-teal-600 px-5 text-xs font-bold text-white transition hover:bg-teal-700"
          >
            Back to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main
      className="min-h-dvh bg-[#e6f7f5] px-4 pb-10 pt-4 text-[#0f2f3a] antialiased sm:px-6 sm:pt-6"
      style={pageStyle}
    >
      <div className="mx-auto w-full max-w-[1280px]">
        {/* HERO */}
        <header className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#0ea5a4] via-[#0d9488] to-[#2563eb] p-4 text-white shadow-[0_10px_26px_-14px_rgba(13,148,136,0.45)] sm:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-teal-300/30" />
            <div className="absolute -bottom-12 -left-10 h-32 w-32 rounded-full bg-emerald-200/20" />
          </div>

          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <Link
                to="/admin"
                className="inline-flex h-9 items-center gap-2 rounded-full bg-white/15 px-3.5 text-xs font-bold backdrop-blur transition hover:bg-white/25 active:scale-95"
              >
                <ArrowLeft size={15} />
                Dashboard
              </Link>

              {canCreateAdmins && (
                <Link
                  to="/admin/administrators/new"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-bold text-teal-800 shadow-md shadow-black/10 transition hover:bg-teal-50 active:scale-95"
                >
                  <UserPlus size={15} />
                  <span className="hidden sm:inline">Add Administrator</span>
                  <span className="sm:hidden">Add</span>
                </Link>
              )}
            </div>

            <div className="mt-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/75">
                KAIZEN · Administration
              </p>
              <h1 className="mt-1 text-xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                Administrator Management
              </h1>
              <p className="mt-2 max-w-2xl text-[13px] leading-6 text-white/85">
                Manage administrator accounts, review access profiles, and keep
                track of account activation.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-1.5">
              {[
                { label: "Total", value: administrators.length },
                { label: "Active", value: activeCount },
                { label: "Pending", value: pendingCount },
              ].map((chip) => (
                <span
                  key={chip.label}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[11px] font-semibold backdrop-blur"
                >
                  <b className="text-[12.5px] font-extrabold tabular-nums">
                    {loading ? "–" : chip.value}
                  </b>
                  {chip.label}
                </span>
              ))}
            </div>
          </div>
        </header>

        {/* MESSAGE BANNER */}
        <AnimatePresence>
          {notice && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              role="status"
              className="mt-4 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900 shadow-sm"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white">
                <CheckCircle2 size={17} />
              </span>
              <p className="min-w-0 flex-1 break-words pt-1 text-[13px] font-semibold">
                {notice.message}
              </p>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss message"
                className="cursor-pointer rounded-lg p-1.5 transition hover:bg-black/5"
              >
                <X size={16} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <section className={`${CARD} mt-4 overflow-hidden`}>
          {/* TOOLBAR */}
          <div className="space-y-3 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[15px] font-extrabold">Administrator Registry</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Search accounts and review their current access.
                </p>
              </div>

              <button
                type="button"
                disabled={loading || refreshing}
                onClick={() => loadAdministrators(true)}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-100 bg-white px-4 text-xs font-bold text-teal-800 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
                Refresh
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_200px]">
              <label className="relative block">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name, email, designation..."
                  className={`${FIELD} pl-10`}
                />
              </label>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter by status"
                className={`${FIELD} cursor-pointer font-bold text-slate-700`}
              >
                <option value="all">All accounts</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="pending">Pending activation</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="mx-3.5 mb-3.5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-rose-900 sm:mx-4">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-rose-600" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">Could not complete the request</p>
                <p className="mt-0.5 break-words text-[13px]">{error}</p>
                <button
                  type="button"
                  onClick={() => loadAdministrators()}
                  className="mt-1.5 cursor-pointer text-xs font-bold underline"
                >
                  Try again
                </button>
              </div>
              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
                className="cursor-pointer rounded-lg p-1.5 transition hover:bg-black/5"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* LIST — tinted panel so each white bordered card reads as its own item */}
          <div className="border-t border-teal-100/70 bg-[#f4fbfa] p-3 sm:p-4">
            {loading ? (
              <div className="flex items-center justify-center gap-3 py-12 text-sm text-slate-500">
                <LoaderCircle className="animate-spin" size={20} />
                Loading administrator accounts...
              </div>
            ) : !error && filteredAdministrators.length === 0 ? (
              <div className="py-12 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-500">
                  <UserRound size={22} />
                </div>
                <h3 className="mt-3 text-sm font-bold">No matching accounts</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Try a different search or status filter.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
                {filteredAdministrators.map((admin) => {
                  const isSystem = admin.isInitialAdmin === true;
                  const designation =
                    admin.designation === "Management Representative"
                      ? admin.customDesignation || "Management Representative"
                      : admin.designation || admin.adminLevel || "Administrator";

                  return (
                    <article
                      key={admin._id}
                      className="min-w-0 rounded-[18px] border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-teal-300 hover:shadow-[0_14px_30px_-14px_rgba(13,148,136,0.5)] sm:p-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-blue-600 text-white shadow-md">
                          {isSystem ? (
                            <ShieldCheck size={21} />
                          ) : (
                            <UserRound size={21} />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <h3 className="break-words text-[14px] font-extrabold">
                            {admin.name || "Unnamed administrator"}
                          </h3>
                          <p className="mt-0.5 flex items-start gap-1.5 break-all text-xs text-slate-500">
                            <Mail size={13} className="mt-0.5 shrink-0" />
                            {admin.email}
                          </p>
                          <p className="mt-0.5 break-words text-[11px] font-bold text-teal-700">
                            {designation}
                          </p>
                        </div>

                        {isSystem && (
                          <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-emerald-700">
                            System Authority
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[10.5px] font-bold text-teal-800">
                          {isSystem
                            ? "System Authority"
                            : admin.permissionProfile === "Oversight"
                              ? admin.permissions?.some((permission) => ["approvals.review", "tickets.assign"].includes(permission))
                                ? "Oversight with legacy grants"
                                : "View only"
                              : admin.permissionProfile === "Full Access" ? "Full Access" : "Custom ticket access"}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${
                            admin.isActive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          {admin.isActive ? "Active" : "Inactive"}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${
                            admin.accountActivated
                              ? "border-sky-200 bg-sky-50 text-sky-700"
                              : "border-amber-200 bg-amber-50 text-amber-800"
                          }`}
                        >
                          {admin.accountActivated
                            ? "Activated"
                            : "Pending activation"}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                        <div className="space-y-1 text-xs text-slate-500">
                          <p className="flex items-center gap-1.5">
                            <ShieldCheck size={13} />
                            {Array.isArray(admin.permissions)
                              ? admin.permissions.length
                              : 0}{" "}
                            permissions
                          </p>
                          <p className="flex items-center gap-1.5">
                            <Phone size={13} />
                            {admin.phone || "No phone number"}
                          </p>
                        </div>

                        {isSystem ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                            <LockKeyhole size={14} />
                            Protected account
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {(isInitialAdmin || currentPermissions.includes("admins.edit")) && (
                              <Link className="inline-flex h-9 items-center rounded-full border border-teal-200 px-4 text-xs font-bold text-teal-800" to={"/admin/administrators/" + admin._id}>Edit</Link>
                            )}
                            {admin.isActive && !admin.accountActivated && (isInitialAdmin || currentPermissions.includes("admins.create")) && (
                              <button type="button" disabled={Boolean(actionId)} className="inline-flex h-9 items-center rounded-full border border-teal-200 px-4 text-xs font-bold text-teal-800" onClick={async () => {
                                try {
                                  setActionId(admin._id);
                                  setError("");
                                  await api.post("/admin/administrators/" + admin._id + "/resend-activation");
                                  setNotice({ type: "success", message: "Activation email sent." });
                                } catch (error) {
                                  setError(error.response?.data?.message || "Could not resend the activation email.");
                                } finally {
                                  setActionId(null);
                                }
                              }}>Resend invite</button>
                            )}
                            {canDeactivateAdmins && (
                              <button
                                type="button"
                                disabled={Boolean(actionId)}
                                onClick={() => handleAdministratorStatus(admin)}
                                className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                  admin.isActive
                                    ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                    : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                }`}
                              >
                                {actionId === admin._id ? (
                                  <LoaderCircle size={14} className="animate-spin" />
                                ) : admin.isActive ? (
                                  <Power size={14} />
                                ) : (
                                  <CheckCircle2 size={14} />
                                )}

                                {actionId === admin._id
                                  ? "Updating..."
                                  : admin.isActive
                                    ? "Deactivate"
                                    : "Reactivate"}
                              </button>
                            )}

                            {isInitialAdmin && (
                              <button
                                type="button"
                                disabled={Boolean(actionId)}
                                onClick={() =>
                                  handlePermanentDeleteAdministrator(admin)
                                }
                                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-red-200 bg-red-50 px-4 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {actionId === admin._id ? (
                                  <LoaderCircle size={14} className="animate-spin" />
                                ) : (
                                  <Trash2 size={14} />
                                )}
                                {actionId === admin._id
                                  ? "Processing..."
                                  : "Permanent Delete"}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {!loading && !error && (
            <div className="border-t border-teal-100/70 px-4 py-3 text-xs text-slate-500">
              Showing {filteredAdministrators.length} of {administrators.length}{" "}
              administrator accounts.
            </div>
          )}
        </section>

        <footer className="py-7 text-center text-xs text-slate-400">
          KAIZEN · IIET Maintenance System
        </footer>
      </div>

      {/* CONFIRMATION POPUP */}
      <AnimatePresence>
        {confirmAction && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:items-center sm:p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setConfirmAction(null);
            }}
          >
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="registry-confirm-title"
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[26px] bg-white p-5 shadow-2xl sm:p-6"
            >
              {(() => {
                const { kind, admin } = confirmAction;
                const isDelete = kind === "delete";
                const shouldDeactivate = admin.isActive === true;

                const title = isDelete
                  ? "Permanently delete account?"
                  : shouldDeactivate
                    ? "Deactivate account?"
                    : "Reactivate account?";

                const message = isDelete
                  ? `PERMANENTLY DELETE ${admin.name}'s administrator account? This action cannot be undone. The account will be removed permanently. Existing tickets and historical records must remain intact.`
                  : shouldDeactivate
                    ? `Deactivate ${admin.name}'s account? They will lose access to KAIZEN.`
                    : `Reactivate ${admin.name}'s account?`;

                const danger = isDelete || shouldDeactivate;

                return (
                  <>
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                        danger
                          ? "bg-rose-50 text-rose-600"
                          : "bg-emerald-50 text-emerald-600"
                      }`}
                    >
                      {isDelete ? (
                        <Trash2 size={21} />
                      ) : shouldDeactivate ? (
                        <Power size={21} />
                      ) : (
                        <CheckCircle2 size={21} />
                      )}
                    </div>

                    <h2
                      id="registry-confirm-title"
                      className="mt-4 text-lg font-extrabold text-slate-900"
                    >
                      {title}
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      {message}
                    </p>

                    <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="h-11 cursor-pointer rounded-full border border-slate-200 px-5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={confirmAndRun}
                        className={`h-11 cursor-pointer rounded-full px-6 text-xs font-bold text-white shadow-md transition active:scale-95 ${
                          danger
                            ? "bg-rose-600 shadow-rose-600/25 hover:bg-rose-700"
                            : "bg-emerald-600 shadow-emerald-600/25 hover:bg-emerald-700"
                        }`}
                      >
                        {isDelete
                          ? "Delete permanently"
                          : shouldDeactivate
                            ? "Deactivate"
                            : "Reactivate"}
                      </button>
                    </div>
                  </>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
