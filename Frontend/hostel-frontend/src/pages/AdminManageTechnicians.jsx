import { useEffect, useState, useMemo } from "react";
import api from "../services/api";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  UserPlus,
  Plus,
  Search,
  X,
  Users,
  CheckCircle2,
  Mail,
  ShieldCheck,
  ShieldAlert,
  Wrench,
  Loader2,
  Trash2,
} from "lucide-react";

const DEPARTMENTS = [
  "cleaning",
  "electrical",
  "plumbing",
  "furniture",
  "water",
  "others"
];

const getDeptStyles = (dept) => {
  switch (dept?.toLowerCase()) {
    case "electrical":
      return "bg-amber-100 text-amber-700 border-amber-200";

    case "plumbing":
      return "bg-blue-100 text-blue-700 border-blue-200";

    case "cleaning":
      return "bg-emerald-100 text-emerald-700 border-emerald-200";

    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
};

const CARD = "rounded-[22px] bg-white shadow-[0_10px_26px_-16px_rgba(13,148,136,0.45)]";

function AdminManageTechnicians() {
  const [techs, setTechs] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendingId, setResendingId] = useState(null);
  const [adminAccess, setAdminAccess] = useState(null);
  const isInitialAdmin = adminAccess?.isInitialAdmin === true;
  const canManageTechnicians = isInitialAdmin || adminAccess?.permissions?.includes("technicians.manage") === true;

useEffect(() => {
  api.get("/admin/my-access")
    .then((res) => {
      setAdminAccess(res.data?.admin);
    })
    .catch(() => {});
}, []);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    id: null,
    action: null
  });

  const [form, setForm] = useState({
    techId: "",
    name: "",
    email: "",
    phone: "",
    department: ""
  });

  const navigate = useNavigate();
  const role = sessionStorage.getItem("role")?.toLowerCase();

  /* Presentation only: light color-scheme + page font. Restored on unmount. */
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

  /* ================= AUTH ================= */

  useEffect(() => {
    if (role !== "admin") {
      navigate("/", { replace: true });
    }
  }, [navigate, role]);

  /* ================= CACHE & FETCH ================= */

  useEffect(() => {
    const cached = sessionStorage.getItem(
      "admin_technicians_cache"
    );

    if (cached) {
      try {
        setTechs(JSON.parse(cached));
        setLoading(false);
      } catch {
        sessionStorage.removeItem(
          "admin_technicians_cache"
        );
      }
    }

    fetchTechs();
  }, []);

  const fetchTechs = async () => {
    try {
      const res = await api.get("/admin/technicians");

      const data = Array.isArray(res.data)
        ? res.data
        : [];

      setTechs(data);

      sessionStorage.setItem(
        "admin_technicians_cache",
        JSON.stringify(data)
      );
    } catch {
      showToast(
        "error",
        "Failed to load technician registry"
      );
    } finally {
      setLoading(false);
    }
  };

  const showToast = (type, message) => {
    setToast({ type, message });

    setTimeout(() => {
      setToast("");
    }, 3000);
  };

  /* ================= FORM ================= */

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  /* ================= ADD TECHNICIAN ================= */

  const addTechnician = async (e) => {
    e.preventDefault();

    if (!form.techId.trim()) {
      showToast(
        "error",
        "Please enter a Tech ID"
      );
      return;
    }

    if (!form.name.trim()) {
      showToast(
        "error",
        "Please enter the technician name"
      );
      return;
    }

    if (!form.email.trim()) {
      showToast(
        "error",
        "Please enter an email address"
      );
      return;
    }

    if (!form.phone.trim()) {
      showToast(
        "error",
        "Please enter a phone number"
      );
      return;
    }

    if (!form.department) {
      showToast(
        "error",
        "Please select a department"
      );
      return;
    }

    setIsSubmitting(true);

    try {
      await api.post(
        "/admin/technicians",
        {
          techId: form.techId.trim(),
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          department: form.department
        }
      );

      setForm({
        techId: "",
        name: "",
        email: "",
        phone: "",
        department: ""
      });

      showToast(
        "success",
        "Technician created. Activation email sent."
      );

      await fetchTechs();

      setShowForm(false);
    } catch (err) {
      showToast(
        "error",
        err.response?.data?.message ||
          "Failed to add technician"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ================= RESEND ACTIVATION ================= */

  const resendActivation = async (id) => {
    if (!id || resendingId) return;

    setResendingId(id);

    try {
      await api.post(
        `/admin/technicians/${id}/resend-activation`
      );

      showToast(
        "success",
        "Activation email sent successfully"
      );

      await fetchTechs();
    } catch (err) {
      showToast(
        "error",
        err.response?.data?.message ||
          "Failed to resend activation email"
      );
    } finally {
      setResendingId(null);
    }
  };

  /* ================= STATUS ACTIONS ================= */

  const handleStatusChange = async () => {
    const { id, action } = confirmModal;

    setConfirmModal({
      isOpen: false,
      id: null,
      action: null
    });

    try {
      if (action === "deactivate") {
        await api.patch(
          `/admin/technicians/${id}/deactivate`
        );

        showToast(
          "success",
          "Technician access revoked"
        );
      }

      if (action === "reactivate") {
        await api.patch(
          `/admin/technicians/${id}/reactivate`
        );

        showToast(
          "success",
          "Technician access restored"
        );
      }

      if (action === "delete") {
        await api.delete(
          `/admin/technicians/${id}`
        );

        showToast(
          "success",
          "Technician permanently removed"
        );
      }
if (action === "permanent-delete") {
  await api.delete(
    `/admin/technicians/${id}/permanent-delete`
  );

  showToast("success", "Technician permanently deleted");
}
      await fetchTechs();
    } catch (err) {
      console.error("TECHNICIAN STATUS ACTION ERROR:", err);

      showToast(
        "error",
        err.response?.data?.message ||
          err.message ||
          "Action failed. Please try again."
      );
    }
  };

  /* ================= STATS ================= */

  const getStats = (tech) => ({
    total: tech.totalJobs || 0,
    resolved: tech.resolvedJobs || 0,
    pending: tech.activeJobCount || 0,
  });

  const filtered = useMemo(() => {
    const query = search
      .toLowerCase()
      .trim();

    return techs.filter((t) =>
      (
        (t.name || "") +
        (t.techId || "") +
        (t.email || "") +
        (t.department || "")
      )
        .toLowerCase()
        .includes(query)
    );
  }, [techs, search]);

  const inputStyles =
    "h-12 w-full rounded-2xl bg-[#eaf7f6] px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-teal-500/40";

  const labelStyles =
    "mb-1.5 ml-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-teal-700/70";

  const kpis = [
    {
      label: "Total technicians",
      value: techs.length,
      detail: "Registered accounts",
      icon: Users,
      tint: "bg-sky-50",
      iconWrap: "bg-sky-500 text-white",
    },
    {
      label: "Access active",
      value: techs.filter((t) => t.accountActivated === true && t.isActive !== false).length,
      detail: "Ready for assignments",
      icon: CheckCircle2,
      tint: "bg-emerald-50",
      iconWrap: "bg-emerald-500 text-white",
    },
    {
      label: "Activation pending",
      value: techs.filter((t) => t.accountActivated !== true).length,
      detail: "Awaiting first sign-in",
      icon: Mail,
      tint: "bg-amber-50",
      iconWrap: "bg-amber-500 text-white",
    },
    {
      label: "Access revoked",
      value: techs.filter((t) => t.accountActivated === true && t.isActive === false).length,
      detail: "Currently inactive",
      icon: ShieldAlert,
      tint: "bg-rose-50",
      iconWrap: "bg-rose-500 text-white",
    },
  ];

  const statusBtn = "inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[11px] font-bold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div
      className="relative min-h-dvh overflow-x-hidden bg-[#e6f7f5] pb-24 text-[#0f2f3a] antialiased selection:bg-teal-500 selection:text-white sm:pb-12"
      style={{
        colorScheme: "light",
        fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <style>{`
        @keyframes admFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
        @keyframes admToast{from{opacity:0;transform:translate(-50%,-10px)}to{opacity:1;transform:translate(-50%,0)}}
        .adm-float{animation:admFloat 9s ease-in-out infinite}
        .adm-toast{animation:admToast .26s cubic-bezier(.22,1,.36,1) both}
        @media (prefers-reduced-motion:reduce){.adm-float,.adm-toast{animation:none!important}}
      `}</style>

      {/* ================= TOAST ================= */}

      {toast && (
        <div className="adm-toast pointer-events-none fixed left-1/2 top-4 z-[100] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2">
          <div
            className={`flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-[13px] font-semibold shadow-xl ring-1 ${
              toast.type === "success"
                ? "text-emerald-800 ring-emerald-200"
                : "text-red-800 ring-red-200"
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                toast.type === "success"
                  ? "bg-emerald-100 text-emerald-600"
                  : "bg-red-100 text-red-600"
              }`}
            >
              {toast.type === "success" ? "✔" : "✖"}
            </span>
            <span className="min-w-0 flex-1">{toast.message}</span>
          </div>
        </div>
      )}

      {/* ================= HERO ================= */}

      <header className="relative overflow-hidden bg-gradient-to-br from-[#0ea5a4] via-[#0d9488] to-[#2563eb] pb-14 pt-[calc(0.75rem+env(safe-area-inset-top))] text-white lg:pb-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="adm-float absolute -right-10 top-2 h-44 w-44 rounded-full bg-teal-300/30" />
          <div className="absolute right-16 top-16 h-28 w-12 rotate-[20deg] rounded-full bg-sky-300/60" />
          <div className="adm-float absolute right-1/3 top-8 h-8 w-8 rounded-full bg-amber-200/90" />
          <div className="absolute -left-12 bottom-0 h-36 w-36 rounded-full bg-emerald-200/20" />
          <div className="absolute left-1/3 -top-10 h-28 w-28 rounded-full bg-cyan-200/20" />
        </div>

        <div className="relative mx-auto flex w-full max-w-[1440px] items-center gap-2.5 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate("/admin")}
            aria-label="Back to Command Center"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/20 ring-1 ring-white/30 backdrop-blur transition hover:bg-white/30 active:scale-95"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="min-w-0 flex-1 leading-tight">
            <h1 className="truncate text-lg font-extrabold tracking-tight sm:text-2xl">
              Technician Registry
            </h1>
            <p className="truncate text-[11px] text-white/75 sm:text-xs">
              Manage technicians, monitor performance, and control access.
            </p>
          </div>

          {canManageTechnicians && <button
            type="button"
            onClick={() => setShowForm(true)}
            className="hidden h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white px-4 text-[11px] font-extrabold text-teal-700 shadow-lg shadow-black/10 transition active:scale-95 sm:flex"
          >
            <UserPlus size={15} />
            Add Technician
          </button>}
        </div>
      </header>

      <main className="relative z-10 mx-auto -mt-8 w-full max-w-[1440px] space-y-3.5 px-4 sm:px-6 lg:px-8">
        {/* ================= REGISTRY OVERVIEW ================= */}

        <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
          {kpis.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className={`${CARD} ${item.tint} min-w-0 p-3.5 transition hover:-translate-y-0.5`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[11.5px] font-semibold text-slate-600">
                    {item.label}
                  </p>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${item.iconWrap}`}
                  >
                    <Icon size={14} />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold leading-none tabular-nums text-[#0f2f3a]">
                  {item.value}
                </p>
                <p className="mt-1.5 truncate text-[11px] text-slate-500">{item.detail}</p>
              </div>
            );
          })}
        </div>

        {/* ================= DATA GRID ================= */}

        <section className={`${CARD} overflow-hidden`}>
          <div className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:px-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                <Wrench size={15} />
              </span>
              <h2 className="text-[15px] font-extrabold text-[#0f2f3a]">
                Active Technicians
              </h2>
              <span className="rounded-full bg-teal-600 px-2 py-[1px] text-[10.5px] font-bold text-white">
                {filtered.length}
              </span>
            </div>

            <div className="relative w-full sm:w-80">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                placeholder="Search by name, ID, or dept..."
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
                className="h-11 w-full rounded-2xl bg-[#eaf7f6] pl-10 pr-4 text-xs font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-teal-500/40"
              />
            </div>
          </div>

          {loading ? (
            <div className="animate-pulse space-y-3 p-5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-16 w-full rounded-2xl bg-[#eaf7f6]"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-400">
                <Users size={26} />
              </div>

              <p className="text-sm font-bold text-slate-700">
                No technicians found in system.
              </p>
            </div>
          ) : (
            <>
              {/* ================= DESKTOP TABLE ================= */}

              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="bg-[#eaf7f6] text-[10px] font-extrabold uppercase tracking-wider text-teal-700/70">
                      <th className="px-6 py-3.5">Technician Details</th>
                      <th className="px-6 py-3.5">Department</th>
                      <th className="px-6 py-3.5">Performance</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-teal-50">
                    {filtered.map((t) => {
                      const stats = getStats(t);

                      const isActivated =
                        t.accountActivated === true;

                      const isActive =
                        t.isActive !== false;

                      return (
                        <tr
                          key={t._id}
                          className="group transition-colors hover:bg-teal-50/60"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-blue-600 text-sm font-bold text-white">
                                {(t.name || "T")
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>

                              <div>
                                <p className="font-extrabold text-[#0f2f3a]">
                                  {t.name}
                                </p>

                                <p className="font-mono text-xs uppercase tracking-tighter text-slate-500">
                                  ID: {t.techId}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-6 py-4">
                            <span
                              className={`rounded-full border px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider ${getDeptStyles(
                                t.department
                              )}`}
                            >
                              {t.department}
                            </span>
                          </td>

                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-1.5">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-extrabold text-slate-700">
                                  {stats.resolved}
                                </span>

                                <span className="text-xs text-slate-400">
                                  Resolved
                                </span>
                              </div>

                              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-teal-50">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-teal-500 to-blue-600"
                                  style={{
                                    width: stats.total
                                      ? `${(stats.resolved / stats.total) * 100}%`
                                      : "0%"
                                  }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="px-6 py-4">
                            {!isActivated ? (
                              <div className="flex flex-col items-start gap-1.5">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-amber-700">
                                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                  Activation Pending
                                </span>

                                {canManageTechnicians && <button
                                  onClick={() =>
                                    resendActivation(t._id)
                                  }
                                  disabled={
                                    resendingId === t._id
                                  }
                                  className="cursor-pointer rounded-full px-2.5 py-1.5 text-xs font-bold text-teal-700 transition-colors hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {resendingId === t._id
                                    ? "Sending..."
                                    : "Resend Activation"}
                                </button>}
                              </div>
                            ) : !canManageTechnicians ? null : isActive ? (
                              <button
                                onClick={() =>
                                  setConfirmModal({
                                    isOpen: true,
                                    id: t._id,
                                    action: "deactivate"
                                  })
                                }
                                className="cursor-pointer rounded-full px-3.5 py-2 text-xs font-bold text-red-700 ring-1 ring-red-200 transition-colors hover:bg-red-50"
                              >
                                Deactivate
                              </button>
                            ) : (
                              <div className="flex gap-2">
                                <button
                                  onClick={() =>
                                    setConfirmModal({
                                      isOpen: true,
                                      id: t._id,
                                      action: "reactivate"
                                    })
                                  }
                                  className="cursor-pointer rounded-full px-3.5 py-2 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 transition-colors hover:bg-emerald-50"
                                >
                                  Reactivate
                                </button>

                                <button
                                  onClick={() =>
                                    setConfirmModal({
                                      isOpen: true,
                                      id: t._id,
                                      action: "delete"
                                    })
                                  }
                                  className="cursor-pointer rounded-full px-3.5 py-2 text-xs font-bold text-red-700 ring-1 ring-red-200 transition-colors hover:bg-red-50"
                                >
                                  Delete
                                </button>
                              </div>
                            )}

                            {isInitialAdmin && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmModal({
                                    isOpen: true,
                                    id: t._id,
                                    action: "permanent-delete",
                                  })
                                }
                                className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-red-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-800"
                              >
                                <Trash2 size={14} />
                                Permanent Delete
                              </button>
                            )}
                          </td>

                          <td className="px-6 py-4 text-right">
                            {isActivated && isActive ? (
                              <span className="text-xs font-bold text-emerald-600">
                                Access Active
                              </span>
                            ) : !isActivated ? (
                              <span className="text-xs text-slate-400">
                                Awaiting activation
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-red-700">
                                Access Revoked
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* ================= MOBILE CARD VIEW ================= */}

              <div className="grid gap-2.5 px-3 pb-3 sm:grid-cols-2 sm:px-4 sm:pb-4 lg:hidden">
                {filtered.map((t) => {
                  const stats = getStats(t);

                  const isActivated =
                    t.accountActivated === true;

                  const isActive =
                    t.isActive !== false;

                  return (
                    <div
                      key={t._id}
                      className="flex flex-col rounded-[20px] bg-[#f4fbfa] p-4 ring-1 ring-teal-100"
                    >
                      <div className="mb-3.5 flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-blue-600 text-lg font-bold text-white">
                            {(t.name || "T")
                              .charAt(0)
                              .toUpperCase()}
                          </div>

                          <div className="min-w-0">
                            <p className="truncate font-extrabold leading-tight text-[#0f2f3a]">
                              {t.name}
                            </p>

                            <p className="mt-0.5 font-mono text-xs text-slate-500">
                              {t.techId}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${getDeptStyles(
                            t.department
                          )}`}
                        >
                          {t.department}
                        </span>
                      </div>

                      <div className="mb-3.5 grid grid-cols-2 gap-2.5">
                        <div className="rounded-2xl bg-white p-3">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700/60">
                            Resolved
                          </p>

                          <p className="text-lg font-black text-[#0f2f3a]">
                            {stats.resolved}
                          </p>
                        </div>

                        <div className="rounded-2xl bg-white p-3">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700/60">
                            Status
                          </p>

                          <p
                            className={`mt-1 text-sm font-bold ${
                              !isActivated
                                ? "text-amber-600"
                                : isActive
                                ? "text-emerald-600"
                                : "text-red-700"
                            }`}
                          >
                            {!isActivated
                              ? "Activation Pending"
                              : isActive
                              ? "Access Active"
                              : "Access Revoked"}
                          </p>
                        </div>
                      </div>

                      {canManageTechnicians && <div className="mt-auto">
                        {!isActivated ? (
                          <button
                            disabled={
                              resendingId === t._id
                            }
                            className={`${statusBtn} w-full bg-amber-50 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100`}
                            onClick={() =>
                              resendActivation(t._id)
                            }
                          >
                            {resendingId === t._id
                              ? "Sending Activation..."
                              : "Resend Activation Email"}
                          </button>
                        ) : isActive ? (
                          <button
                            className={`${statusBtn} w-full bg-white text-red-700 ring-1 ring-red-200 hover:bg-red-50`}
                            onClick={() =>
                              setConfirmModal({
                                isOpen: true,
                                id: t._id,
                                action: "deactivate"
                              })
                            }
                          >
                            Deactivate Account
                          </button>
                        ) : (
                          <div className="flex gap-2.5">
                            <button
                              className={`${statusBtn} flex-1 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100`}
                              onClick={() =>
                                setConfirmModal({
                                  isOpen: true,
                                  id: t._id,
                                  action: "reactivate"
                                })
                              }
                            >
                              Reactivate
                            </button>

                            <button
                              className={`${statusBtn} flex-1 bg-white text-red-700 ring-1 ring-red-200 hover:bg-red-50`}
                              onClick={() =>
                                setConfirmModal({
                                  isOpen: true,
                                  id: t._id,
                                  action: "delete"
                                })
                              }
                            >
                              Delete
                            </button>
                          </div>
                        )}

                        {isInitialAdmin && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmModal({
                                isOpen: true,
                                id: t._id,
                                action: "permanent-delete",
                              })
                            }
                            className={`${statusBtn} mt-2 w-full bg-red-700 text-white hover:bg-red-800`}
                          >
                            <Trash2 size={14} />
                            Permanent Delete
                          </button>
                        )}
                      </div>}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </main>

      {/* ================= MOBILE FAB ================= */}

      {canManageTechnicians && <button
        onClick={() =>
          setShowForm(true)
        }
        aria-label="Add technician"
        className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-5 z-40 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#0f766e] text-white shadow-xl shadow-teal-800/40 ring-[5px] ring-white transition active:scale-95 sm:hidden"
      >
        <Plus size={24} />
      </button>}

      {/* ================= ADD TECHNICIAN MODAL ================= */}

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
          onClick={() =>
            setShowForm(false)
          }
        >
          <div
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]"
            onClick={(e) =>
              e.stopPropagation()
            }
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-white px-5 pb-3 pt-5 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
                  <UserPlus size={18} />
                </div>

                <h2 className="text-lg font-extrabold text-[#0f2f3a]">
                  Add Technician
                </h2>
              </div>

              <button
                onClick={() =>
                  setShowForm(false)
                }
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#eaf7f6] text-slate-500 transition-colors hover:bg-teal-100 hover:text-slate-900"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 pt-2 sm:p-6 sm:pt-2">
              <form
                onSubmit={addTechnician}
                className="space-y-4"
              >
                {/* TECH ID */}

                <div>
                  <label className={labelStyles}>Tech ID</label>

                  <input
                    name="techId"
                    value={form.techId}
                    onChange={handleChange}
                    required
                    className={inputStyles}
                    placeholder="e.g. TECH-001"
                  />
                </div>

                {/* NAME */}

                <div>
                  <label className={labelStyles}>Full Name</label>

                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    required
                    className={inputStyles}
                    placeholder="Alex Smith"
                  />
                </div>

                {/* EMAIL */}

                <div>
                  <label className={labelStyles}>Email</label>

                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    required
                    className={inputStyles}
                    placeholder="alex@example.com"
                  />
                </div>

                {/* PHONE */}

                <div>
                  <label className={labelStyles}>Phone Number</label>

                  <input
                    type="tel"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    required
                    pattern="[0-9]{10}"
                    maxLength={10}
                    className={inputStyles}
                    placeholder="10 digit number"
                  />
                </div>

                {/* DEPARTMENT */}

                <div>
                  <label className={labelStyles}>Department</label>

                  <select
                    name="department"
                    value={form.department}
                    onChange={handleChange}
                    required
                    className={
                      inputStyles +
                      " cursor-pointer appearance-none"
                    }
                  >
                    <option value="">
                      Select Department
                    </option>

                    {DEPARTMENTS.map(
                      (department) => (
                        <option
                          key={department}
                          value={department}
                        >
                          {department.toUpperCase()}
                        </option>
                      )
                    )}
                  </select>
                </div>

                {/* ACTIVATION INFORMATION */}

                <div className="flex items-start gap-3 rounded-2xl bg-teal-50 p-4">
                  <ShieldCheck
                    size={18}
                    className="mt-0.5 shrink-0 text-teal-600"
                  />

                  <div>
                    <p className="text-[13px] font-bold text-teal-900">
                      Password setup by technician
                    </p>

                    <p className="mt-1 text-xs leading-relaxed text-teal-800/80">
                      An activation email will be sent to the
                      technician. They will create their own
                      password using the secure activation link.
                    </p>
                  </div>
                </div>

                {/* SUBMIT */}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#0f766e] text-sm font-bold text-white shadow-md shadow-teal-700/25 transition hover:bg-[#115e59] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmitting && (
                      <Loader2 size={16} className="animate-spin" />
                    )}
                    {isSubmitting
                      ? "Creating Account..."
                      : "Create Technician Account"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ================= CONFIRM MODAL ================= */}

      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
          <div className="w-full max-w-sm rounded-t-[28px] bg-white p-6 text-center shadow-2xl sm:rounded-[28px]">
            <div
              className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full ${
                confirmModal.action ===
                "deactivate"
                  ? "bg-red-100 text-red-600"
                  : confirmModal.action ===
                    "delete"
                  ? "bg-red-100 text-red-700"
                  : "bg-emerald-100 text-emerald-600"
              }`}
            >
              <ShieldCheck size={30} />
            </div>

            <h3 className="mb-2 text-xl font-extrabold text-[#0f2f3a]">
              {confirmModal.action ===
                "deactivate" &&
                "Revoke Access?"}

              {confirmModal.action ===
                "reactivate" &&
                "Restore Access?"}

              {confirmModal.action ===
                "delete" &&
                "Permanently Delete?"}
                {confirmModal.action === "permanent-delete" &&
  "Permanently Delete Technician?"}
            </h3>

            <p className="mb-6 text-[13px] leading-relaxed text-slate-500">
              {confirmModal.action ===
                "deactivate" &&
                "The technician will no longer be able to access the dashboard."}

              {confirmModal.action ===
                "reactivate" &&
                "The technician will regain full operational access."}

              {confirmModal.action ===
                "delete" &&
                "This action is permanent. The technician record will be completely removed from the system."}
                {confirmModal.action === "permanent-delete" &&
  "This cannot be undone. The account will be removed permanently, while existing complaint records remain. Technicians with active tickets cannot be deleted."}
            </p>

            <div className="flex gap-2.5">
              <button
                className="h-11 flex-1 cursor-pointer rounded-2xl bg-[#eaf7f6] text-xs font-bold text-slate-600 transition hover:bg-teal-100"
                onClick={() =>
                  setConfirmModal({
                    isOpen: false,
                    id: null,
                    action: null
                  })
                }
              >
                Cancel
              </button>

              <button
                className={`h-11 flex-1 cursor-pointer rounded-2xl text-xs font-bold text-white transition ${
confirmModal.action === "deactivate"
  ? "bg-red-600 hover:bg-red-700"
  : confirmModal.action === "delete" ||
    confirmModal.action === "permanent-delete"
  ? "bg-red-700 hover:bg-red-800"
  : "bg-emerald-600 hover:bg-emerald-700"
                }`}
                onClick={
                  handleStatusChange
                }
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminManageTechnicians;
