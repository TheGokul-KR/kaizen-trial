import { optionalStaffPhoneHint, optionalStaffPhonePattern } from "../utils/staffDetails";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Edit3,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
  AlertCircle,
  Clock3,
  UserCheck,
  UserX,
} from "lucide-react";

import api from "../services/api";

/* =========================================================
   CONSTANTS
========================================================= */

const DEPARTMENTS = [
  { value: "cse", label: "Computer Science & Engineering" },
  { value: "ece", label: "Electronics & Communication Engineering" },
  { value: "eee", label: "Electrical & Electronics Engineering" },
  { value: "civil", label: "Civil Engineering" },
];

/* =========================================================
   HELPERS
========================================================= */

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  department: "",
  facultyId: "",
  academicYear: "",
  photo: "",
};

const getHODArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.hods)) return data.hods;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const departmentLabel = (department) => {
  const value = String(department || "").toLowerCase();

  return (
    DEPARTMENTS.find((item) => item.value === value)?.label ||
    String(department || "—").toUpperCase()
  );
};

const departmentShort = (department) => {
  return String(department || "—").toUpperCase();
};

const getInitials = (name = "HOD") => {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "H"
  );
};

const formatDate = (date) => {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const CARD = "rounded-[22px] bg-white shadow-[0_10px_26px_-16px_rgba(13,148,136,0.45)]";

/* =========================================================
   STATUS BADGE
========================================================= */

function StatusBadge({ hod }) {
  if (hod?.isDeleted) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500">
        <UserX size={12} />
        Deleted
      </span>
    );
  }

  if (!hod?.isActive) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700">
        <UserX size={12} />
        Inactive
      </span>
    );
  }

  if (!hod?.accountActivated) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700">
        <Clock3 size={12} />
        Activation Pending
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
      <UserCheck size={12} />
      Active
    </span>
  );
}

/* =========================================================
   INPUT
========================================================= */

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
  disabled = false,
  maxLength,
  pattern,
  title,
}) {
  return (
    <div className="space-y-1.5">
      <label className="ml-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-teal-700/70">
        {label}
        {required && <span className="ml-1 text-rose-500">*</span>}
      </label>

      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        maxLength={maxLength}
        pattern={pattern}
        title={title}
        className="h-12 w-full rounded-2xl bg-[#eaf7f6] px-4 text-sm font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-teal-500/40 disabled:cursor-not-allowed disabled:opacity-60"
      />
    </div>
  );
}

const selectClass =
  "h-11 w-full cursor-pointer appearance-none rounded-2xl bg-[#eaf7f6] px-4 pr-10 text-xs font-bold text-slate-700 outline-none transition focus:bg-white focus:ring-2 focus:ring-teal-500/40";

/* =========================================================
   MAIN
========================================================= */

export default function AdminHODs() {
  const navigate = useNavigate();

  const [hods, setHODs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showForm, setShowForm] = useState(false);
  const [editingHOD, setEditingHOD] = useState(null);

  const [form, setForm] = useState(emptyForm);

  const [submitting, setSubmitting] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [confirmAction, setConfirmAction] = useState(null);
  const [isInitialAdmin, setIsInitialAdmin] = useState(false);
  const [canManageHODs, setCanManageHODs] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  /* Presentation only: light color scheme. Restored on unmount. */
  useEffect(() => {
    const root = document.documentElement;
    const prevScheme = root.style.colorScheme;
    const prevBg = root.style.backgroundColor;
    root.style.colorScheme = "light";
    root.style.backgroundColor = "#e6f7f5";

    return () => {
      root.style.colorScheme = prevScheme;
      root.style.backgroundColor = prevBg;
    };
  }, []);

  /* =========================================================
     FETCH HODS
  ========================================================= */

  const fetchHODs = async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await api.get("/admin/hods");

      setHODs(getHODArray(response.data));
    } catch (err) {
      console.error("HOD fetch error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load HOD accounts."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

useEffect(() => {
  fetchHODs();

  api.get("/admin/my-access")
    .then((response) => {
      setIsInitialAdmin(
        response.data?.admin?.isInitialAdmin === true
      );
      const admin = response.data?.admin;
      setCanManageHODs(admin?.isInitialAdmin === true || admin?.permissions?.includes("hods.manage") === true);
    })
    .catch(() => {
      setIsInitialAdmin(false);
      setCanManageHODs(false);
    });
}, []);

  /* =========================================================
     FILTER
  ========================================================= */

  const filteredHODs = useMemo(() => {
    const query = search.trim().toLowerCase();

    return hods.filter((hod) => {
      if (
        departmentFilter !== "All" &&
        String(hod.department || "").toLowerCase() !==
          departmentFilter.toLowerCase()
      ) {
        return false;
      }

      if (statusFilter === "Active") {
        if (!hod.isActive || !hod.accountActivated) return false;
      }

      if (statusFilter === "Pending") {
        if (!hod.isActive || hod.accountActivated) return false;
      }

      if (statusFilter === "Inactive") {
        if (hod.isActive) return false;
      }

      if (!query) return true;

      const searchable = [
        hod.name,
        hod.email,
        hod.phone,
        hod.facultyId,
        hod.department,
        hod.academicYear,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(query);
    });
  }, [hods, search, departmentFilter, statusFilter]);

  /* =========================================================
     COUNTS
  ========================================================= */

  const counts = useMemo(() => {
    return {
      total: hods.length,

      active: hods.filter(
        (hod) => hod.isActive && hod.accountActivated
      ).length,

      pending: hods.filter(
        (hod) => hod.isActive && !hod.accountActivated
      ).length,

      inactive: hods.filter(
        (hod) => !hod.isActive
      ).length,
    };
  }, [hods]);

  /* =========================================================
     FORM HELPERS
  ========================================================= */

  const updateForm = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const openCreateForm = (department = "") => {
    setEditingHOD(null);
    setForm({ ...emptyForm, department });
    setMessage("");
    setError("");
    setShowForm(true);
  };

  const openEditForm = (hod) => {
    setEditingHOD(hod);

    setForm({
      name: hod.name || "",
      email: hod.email || "",
      phone: hod.phone || "",
      department: hod.department || "",
      facultyId: hod.facultyId || "",
      academicYear: hod.academicYear || "",
      photo: hod.photo?.url || "",
    });

    setMessage("");
    setError("");
    setShowForm(true);
  };

  const closeForm = () => {
    if (submitting) return;

    setShowForm(false);
    setEditingHOD(null);
    setForm(emptyForm);
  };

  /* =========================================================
     CREATE / UPDATE
  ========================================================= */

  const handleSubmit = async (event) => {
    event.preventDefault();

    setMessage("");
    setError("");

    if (!form.name.trim()) {
      setError("Full name is required.");
      return;
    }

    if (!form.email.trim()) {
      setError("Official email is required.");
      return;
    }

    if (!form.department) {
      setError("Department is required.");
      return;
    }

    if (!form.facultyId.trim()) {
      setError("Faculty ID is required.");
      return;
    }

    setSubmitting(true);

    try {
      if (editingHOD) {
        await api.patch(`/admin/hods/${editingHOD._id}`, {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          department: form.department,
          facultyId: form.facultyId.trim(),
          academicYear: form.academicYear.trim(),
          photo: form.photo.trim()
            ? {
                url: form.photo.trim(),
              }
            : undefined,
        });

        setMessage("HOD details updated successfully.");
      } else {
        await api.post("/admin/hods", {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          department: form.department,
          facultyId: form.facultyId.trim(),
          academicYear: form.academicYear.trim(),
          photo: form.photo.trim()
            ? {
                url: form.photo.trim(),
              }
            : undefined,
        });

        setMessage(
          "HOD account created. The activation email has been sent."
        );
      }

      setShowForm(false);
      setEditingHOD(null);
      setForm(emptyForm);

      await fetchHODs(true);
    } catch (err) {
      console.error("HOD save error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to save HOD account."
      );
    } finally {
      setSubmitting(false);
    }
  };

  /* =========================================================
     RESEND ACTIVATION
  ========================================================= */

  const resendActivation = async (hod) => {
    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await api.post(
        `/admin/hods/${hod._id}/resend-activation`
      );

      setMessage(
        response.data?.message ||
          "Activation email sent successfully."
      );

      await fetchHODs(true);
    } catch (err) {
      console.error("Resend activation error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to resend activation email."
      );
    } finally {
      setActionLoading(false);
      setConfirmAction(null);
    }
  };

  /* =========================================================
     DEACTIVATE / REACTIVATE
  ========================================================= */

  const changeActivationState = async (hod) => {
    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      if (hod.isActive) {
        const response = await api.patch(
          `/admin/hods/${hod._id}/deactivate`
        );

        setMessage(
          response.data?.message ||
            "HOD account deactivated."
        );
      } else {
        const response = await api.patch(
          `/admin/hods/${hod._id}/reactivate`
        );

        setMessage(
          response.data?.message ||
            "HOD account reactivated."
        );
      }

      await fetchHODs(true);
    } catch (err) {
      console.error("HOD activation state error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to update HOD account status."
      );
    } finally {
      setActionLoading(false);
      setConfirmAction(null);
    }
  };

  /* =========================================================
     DELETE
  ========================================================= */

  const deleteHOD = async (hod) => {
    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await api.delete(
        `/admin/hods/${hod._id}`
      );

      setMessage(
        response.data?.message ||
          "HOD account removed successfully."
      );

      await fetchHODs(true);
    } catch (err) {
      console.error("Delete HOD error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to remove HOD account."
      );
    } finally {
      setActionLoading(false);
      setConfirmAction(null);
    }
  };

const permanentlyDeleteHOD = async (hod) => {
  setActionLoading(true);
  setError("");
  setMessage("");

  try {
    const response = await api.delete(
      `/admin/hods/${hod._id}/permanent-delete`
    );

    setMessage(
      response.data?.message ||
        "HOD account permanently deleted."
    );

    await fetchHODs(true);
  } catch (err) {
    setError(
      err.response?.data?.message ||
        "Unable to permanently delete HOD account."
    );
  } finally {
    setActionLoading(false);
    setConfirmAction(null);
  }
};

  /* =========================================================
     RENDER
  ========================================================= */

  const kpis = [
    { label: "Total HODs", value: counts.total, icon: Users, tint: "bg-sky-50", iconWrap: "bg-sky-500 text-white" },
    { label: "Active", value: counts.active, icon: UserCheck, tint: "bg-emerald-50", iconWrap: "bg-emerald-500 text-white" },
    { label: "Activation Pending", value: counts.pending, icon: Clock3, tint: "bg-amber-50", iconWrap: "bg-amber-500 text-white" },
    { label: "Inactive", value: counts.inactive, icon: UserX, tint: "bg-rose-50", iconWrap: "bg-rose-500 text-white" },
  ];

  return (
    <div
      className="relative min-h-dvh overflow-x-hidden bg-[#e6f7f5] text-[#0f2f3a] antialiased selection:bg-teal-500 selection:text-white"
      style={{
        colorScheme: "light",
        fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <style>{`
        @keyframes admFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
        .adm-float{animation:admFloat 9s ease-in-out infinite}
        @media (prefers-reduced-motion:reduce){.adm-float{animation:none!important}}
      `}</style>

      {/* =====================================================
          HERO
      ===================================================== */}

      <header className="relative overflow-hidden bg-gradient-to-br from-[#0ea5a4] via-[#0d9488] to-[#2563eb] pb-14 pt-[calc(0.75rem+env(safe-area-inset-top))] text-white lg:pb-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="adm-float absolute -right-10 top-2 h-44 w-44 rounded-full bg-teal-300/30" />
          <div className="absolute right-16 top-16 h-28 w-12 rotate-[20deg] rounded-full bg-sky-300/60" />
          <div className="adm-float absolute right-1/3 top-8 h-8 w-8 rounded-full bg-amber-200/90" />
          <div className="absolute -left-12 bottom-0 h-36 w-36 rounded-full bg-emerald-200/20" />
          <div className="absolute left-1/3 -top-10 h-28 w-28 rounded-full bg-cyan-200/20" />
        </div>

        <div className="relative mx-auto flex w-full max-w-[1500px] items-center gap-2.5 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate("/admin")}
            aria-label="Back to dashboard"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/20 ring-1 ring-white/30 backdrop-blur transition hover:bg-white/30 active:scale-95"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="min-w-0 flex-1 leading-tight">
            <h1 className="truncate text-lg font-extrabold tracking-tight sm:text-2xl">
              HOD Management
            </h1>
            <p className="truncate text-[11px] text-white/75 sm:text-xs">
              {canManageHODs
                ? "Replacing an HOD? Deactivate the outgoing HOD and invite the replacement for the same department."
                : "View department heads and account status."}
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => fetchHODs(true)}
              disabled={refreshing}
              aria-label="Refresh"
              className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white/15 px-0 text-[11px] font-bold backdrop-blur transition hover:bg-white/25 active:scale-95 disabled:opacity-50 max-sm:w-9 sm:px-3.5"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {canManageHODs && <button
              type="button"
              onClick={() => openCreateForm()}
              className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white px-3.5 text-[11px] font-extrabold text-teal-700 shadow-lg shadow-black/10 transition active:scale-95"
            >
              <Plus size={15} />
              <span>Add HOD</span>
            </button>}
          </div>
        </div>
      </header>

      {/* =====================================================
          CONTENT
      ===================================================== */}

      <main className="relative z-10 mx-auto -mt-8 max-w-[1500px] space-y-3.5 px-4 pb-16 sm:px-6 lg:px-8">
        {/* Messages */}

        <AnimatePresence>
          {message && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-[13px] font-semibold text-emerald-800 shadow-md ring-1 ring-emerald-200"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 size={15} />
              </span>
              <span className="min-w-0 flex-1">{message}</span>

              <button
                type="button"
                onClick={() => setMessage("")}
                aria-label="Dismiss"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-emerald-500 hover:bg-emerald-50 hover:text-emerald-800"
              >
                <X size={15} />
              </button>
            </motion.div>
          )}

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-start gap-3 rounded-2xl bg-white px-4 py-3 text-[13px] font-semibold text-red-800 shadow-md ring-1 ring-red-200"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <AlertCircle size={15} />
              </span>

              <span className="min-w-0 flex-1 pt-0.5">{error}</span>

              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-red-400 hover:bg-red-50 hover:text-red-700"
              >
                <X size={15} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* KPI */}

        <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {kpis.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className={`${CARD} ${item.tint} p-3.5 transition hover:-translate-y-0.5`}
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
                  {loading ? (
                    <span className="inline-block h-6 w-9 animate-pulse rounded bg-white/70" />
                  ) : (
                    item.value
                  )}
                </p>
              </div>
            );
          })}
        </section>

        {/* FILTER BAR */}

        <section className={`${CARD} p-3`}>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_220px_200px]">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search
                size={16}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name, email, faculty ID..."
                className="h-11 w-full rounded-2xl bg-[#eaf7f6] pl-11 pr-4 text-xs font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-teal-500/40"
              />
            </div>

            <div className="relative">
              <select
                value={departmentFilter}
                onChange={(event) =>
                  setDepartmentFilter(event.target.value)
                }
                className={selectClass}
              >
                <option value="All">All Departments</option>

                {DEPARTMENTS.map((department) => (
                  <option
                    key={department.value}
                    value={department.value}
                  >
                    {department.value.toUpperCase()}
                  </option>
                ))}
              </select>

              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
                className={selectClass}
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Pending">Activation Pending</option>
                <option value="Inactive">Inactive</option>
              </select>

              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>
        </section>

        {/* HOD LIST */}

        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[15px] font-extrabold text-[#0f2f3a]">
              Department HODs
            </h2>

            <span className="rounded-full bg-teal-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
              {filteredHODs.length} account
              {filteredHODs.length === 1 ? "" : "s"}
            </span>
          </div>

          {loading ? (
            <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-52 animate-pulse rounded-[22px] bg-white/70"
                />
              ))}
            </div>
          ) : filteredHODs.length === 0 ? (
            <div className={`${CARD} px-6 py-16 text-center`}>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-500">
                <Users size={26} />
              </div>

              <h3 className="mt-4 text-sm font-extrabold text-[#0f2f3a]">
                No HOD accounts found
              </h3>

              {canManageHODs && <>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">
                Create a department HOD account to begin the
                onboarding process.
              </p>

              <button
                type="button"
                onClick={() => openCreateForm()}
                className="mt-5 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#0f766e] px-5 text-xs font-bold text-white shadow-md shadow-teal-700/25 hover:bg-[#115e59]"
              >
                <UserPlus size={15} />
                Add HOD
              </button>
              </>}
            </div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
              {filteredHODs.map((hod) => (
                <motion.div
                  key={hod._id}
                  layout
                  className={`${CARD} flex flex-col gap-3.5 p-4 transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(13,148,136,0.6)]`}
                >
                  {/* Identity */}

                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-teal-500 to-blue-600 text-sm font-black text-white shadow-sm">
                      {hod.photo?.url ? (
                        <img
                          src={hod.photo.url}
                          alt={hod.name || "HOD"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(hod.name)
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-extrabold text-[#0f2f3a]">
                        {hod.name || "Unnamed HOD"}
                      </h3>

                      <div className="mt-1">
                        <StatusBadge hod={hod} />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 text-[11.5px] font-medium text-slate-500">
                    <p className="flex min-w-0 items-center gap-1.5">
                      <Mail size={13} className="shrink-0 text-teal-500" />
                      <span className="truncate">{hod.email || "—"}</span>
                    </p>

                    {hod.phone && (
                      <p className="flex items-center gap-1.5">
                        <Phone size={13} className="shrink-0 text-teal-500" />
                        {hod.phone}
                      </p>
                    )}
                  </div>

                  {/* Details */}

                  <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-[#f4fbfa] p-3">
                    <div className="min-w-0">
                      <p className="text-[9px] font-extrabold uppercase tracking-wider text-teal-700/60">
                        Department
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-xs font-bold text-slate-800">
                        <Building2 size={12} className="shrink-0 text-teal-500" />
                        {departmentShort(hod.department)}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] font-medium text-slate-400">
                        {departmentLabel(hod.department)}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <p className="text-[9px] font-extrabold uppercase tracking-wider text-teal-700/60">
                        Faculty ID
                      </p>
                      <p className="mt-1 truncate font-mono text-xs font-bold text-slate-800">
                        {hod.facultyId || "—"}
                      </p>
                      <p className="mt-0.5 text-[10px] font-medium text-slate-400">
                        Year: {hod.academicYear || "—"}
                      </p>
                    </div>
                  </div>

                  <p className="text-[10.5px] font-semibold text-slate-400">
                    Created {formatDate(hod.createdAt)}
                  </p>

                  {/* Actions */}

                  {canManageHODs && <div className="mt-auto flex flex-wrap items-center gap-2">
                    {canManageHODs && !hod.isActive && !hods.some(current => current.isActive && current.department === hod.department) && (
                      <button type="button" onClick={() => openCreateForm(hod.department)}
                        className="inline-flex h-10 items-center gap-2 rounded-full bg-teal-50 px-4 text-xs font-bold text-teal-700 hover:bg-teal-100">
                        Invite replacement
                      </button>
                    )}
                    {!hod.accountActivated && hod.isActive && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() =>
                          setConfirmAction({
                            type: "resend",
                            hod,
                          })
                        }
                        className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-amber-50 px-3.5 text-[11px] font-bold text-amber-700 ring-1 ring-amber-200 transition hover:bg-amber-100 disabled:opacity-50"
                      >
                        <Mail size={14} />
                        Resend
                      </button>
                      
                    )}

{isInitialAdmin && (
  <button
    type="button"
    disabled={actionLoading}
    onClick={() =>
      setConfirmAction({
        type: "permanent-delete",
        hod,
      })
    }
    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-red-50 px-3.5 text-[11px] font-bold text-red-700 ring-1 ring-red-200 transition hover:bg-red-100 disabled:opacity-50"
    title="Permanently delete HOD"
  >
    <Trash2 size={14} />
    Permanent Delete
  </button>
)}

                    <button
                      type="button"
                      onClick={() => openEditForm(hod)}
                      className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-teal-50 px-3.5 text-[11px] font-bold text-teal-700 transition hover:bg-teal-100"
                    >
                      <Edit3 size={14} />
                      Edit
                    </button>

                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() =>
                        setConfirmAction({
                          type: hod.isActive
                            ? "deactivate"
                            : "reactivate",
                          hod,
                        })
                      }
                      className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[11px] font-bold ring-1 transition disabled:opacity-50 ${
                        hod.isActive
                          ? "bg-rose-50 text-rose-700 ring-rose-200 hover:bg-rose-100"
                          : "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100"
                      }`}
                    >
                      {hod.isActive ? (
                        <>
                          <UserX size={14} />
                          Deactivate
                        </>
                      ) : (
                        <>
                          <UserCheck size={14} />
                          Reactivate
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() =>
                        setConfirmAction({
                          type: "delete",
                          hod,
                        })
                      }
                      className="ml-auto inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      title="Remove HOD"
                      aria-label="Remove HOD"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>}
                </motion.div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* =====================================================
          ADD / EDIT MODAL
      ===================================================== */}

      <AnimatePresence>
        {showForm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeForm}
              className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.98 }}
              className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
              onClick={closeForm}
            >
              <div
                className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-white px-5 pb-3 pt-5 sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
                      {editingHOD ? <Edit3 size={18} /> : <UserPlus size={18} />}
                    </div>

                    <div className="min-w-0">
                      <h2 className="text-base font-extrabold text-[#0f2f3a] sm:text-lg">
                        {editingHOD
                          ? "Edit HOD"
                          : "Create HOD Account"}
                      </h2>

                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        {editingHOD
                          ? "Update department HOD information."
                          : "The HOD will receive an email to create their own password."}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={closeForm}
                    aria-label="Close"
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#eaf7f6] text-slate-500 hover:bg-teal-100 hover:text-slate-900"
                  >
                    <X size={17} />
                  </button>
                </div>

                <form
                  onSubmit={handleSubmit}
                  className="space-y-4 p-5 pt-2 sm:space-y-5 sm:p-6 sm:pt-2"
                >
                  {/* Notice */}

                  {!editingHOD && (
                    <div className="flex items-start gap-3 rounded-2xl bg-teal-50 p-4">
                      <ShieldCheck
                        size={18}
                        className="mt-0.5 shrink-0 text-teal-600"
                      />

                      <div>
                        <p className="text-xs font-bold text-teal-900">
                          Secure HOD onboarding
                        </p>

                        <p className="mt-1 text-[11px] leading-5 text-teal-800/80">
                          Do not create or enter a password here.
                          The HOD will receive a secure activation
                          link and create their own password.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                    <Field
                      label="Full Name"
                      value={form.name}
                      onChange={(value) =>
                        updateForm("name", value)
                      }
                      placeholder="Enter full name"
                      maxLength={100}
                      required
                    />

                    <Field
                      label="Faculty ID"
                      value={form.facultyId}
                      onChange={(value) =>
                        updateForm("facultyId", value)
                      }
                      placeholder="e.g. FAC-CSE-001"
                      maxLength={40}
                      required
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                    <Field
                      label="Official Email"
                      value={form.email}
                      onChange={(value) =>
                        updateForm("email", value)
                      }
                      placeholder="hod@example.com"
                      type="email"
                      maxLength={254}
                      required
                    />

                    <Field
                      label="Phone"
                      value={form.phone}
                      onChange={(value) =>
                        updateForm("phone", value)
                      }
                      placeholder="Phone number"
                      type="tel"
                      maxLength={20}
                      pattern={editingHOD && form.phone === (editingHOD.phone || "") ? undefined : optionalStaffPhonePattern}
                      title={optionalStaffPhoneHint}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                    <div className="space-y-1.5">
                      <label className="ml-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-teal-700/70">
                        Department
                        <span className="ml-1 text-rose-500">
                          *
                        </span>
                      </label>

                      <div className="relative">
                        <select
                          value={form.department}
                          onChange={(event) =>
                            updateForm(
                              "department",
                              event.target.value
                            )
                          }
                          required
                          className="h-12 w-full cursor-pointer appearance-none rounded-2xl bg-[#eaf7f6] px-4 pr-10 text-sm font-medium text-slate-800 outline-none focus:bg-white focus:ring-2 focus:ring-teal-500/40"
                        >
                          <option value="">
                            Select department
                          </option>

                          {DEPARTMENTS.map((department) => (
                            <option
                              key={department.value}
                              value={department.value}
                            >
                              {department.label}
                            </option>
                          ))}
                        </select>

                        <ChevronDown
                          size={16}
                          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                      </div>
                    </div>

                    <Field
                      label="Academic Year"
                      value={form.academicYear}
                      onChange={(value) =>
                        updateForm("academicYear", value)
                      }
                      placeholder="e.g. 2026-27"
                      maxLength={24}
                    />
                  </div>

                  <Field
                    label="Photo URL"
                    value={form.photo}
                    onChange={(value) =>
                      updateForm("photo", value)
                    }
                    placeholder="Optional image URL"
                  />

                  {error && (
                    <div className="flex items-start gap-3 rounded-2xl bg-red-50 p-4 text-[13px] font-medium text-red-800 ring-1 ring-red-200">
                      <AlertCircle
                        size={18}
                        className="mt-0.5 shrink-0"
                      />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={closeForm}
                      disabled={submitting}
                      className="h-11 cursor-pointer rounded-2xl bg-[#eaf7f6] px-5 text-xs font-bold text-slate-600 hover:bg-teal-100 disabled:opacity-50"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#0f766e] px-6 text-xs font-bold text-white shadow-md shadow-teal-700/25 hover:bg-[#115e59] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <RefreshCw
                            size={15}
                            className="animate-spin"
                          />
                          Saving...
                        </>
                      ) : (
                        <>
                          {editingHOD
                            ? "Save Changes"
                            : "Create HOD"}
                          <ArrowRight size={15} />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* =====================================================
          CONFIRM MODAL
      ===================================================== */}

      <AnimatePresence>
        {confirmAction && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 15 }}
              className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-5"
            >
              <div className="w-full max-w-md rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px]">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
confirmAction.type === "delete" ||
confirmAction.type === "permanent-delete" ||
confirmAction.type === "deactivate"
                      ? "bg-red-100 text-red-700"
                      : "bg-teal-100 text-teal-700"
                  }`}
                >
{confirmAction.type === "delete" ||
confirmAction.type === "permanent-delete" ? (
  <Trash2 size={20} />
                  ) : confirmAction.type === "resend" ? (
                    <Mail size={20} />
                  ) : confirmAction.type === "deactivate" ? (
                    <UserX size={20} />
                  ) : (
                    <UserCheck size={20} />
                  )}
                </div>

<h3 className="mt-4 text-lg font-extrabold text-[#0f2f3a]">
  {confirmAction.type === "permanent-delete"
    ? "Permanently Delete HOD?"
    : confirmAction.type === "delete"
    ? "Remove HOD?"
    : confirmAction.type === "resend"
    ? "Resend activation email?"
    : confirmAction.type === "deactivate"
    ? "Deactivate HOD?"
    : "Reactivate HOD?"}
</h3>

<p className="mt-2 text-[13px] leading-6 text-slate-500">
  {confirmAction.type === "permanent-delete"
    ? `Permanently delete ${confirmAction.hod?.name || "this HOD"}'s account? This cannot be undone. Existing tickets and historical records must remain intact.`
    : confirmAction.type === "delete"
    ? `This will remove ${confirmAction.hod?.name || "this HOD"} from active HOD management.`
    : confirmAction.type === "resend"
    ? `A new activation link will be sent to ${confirmAction.hod?.email || "the HOD's email"}.`
    : confirmAction.type === "deactivate"
    ? `${confirmAction.hod?.name || "This HOD"} will no longer be able to access the system.`
    : `${confirmAction.hod?.name || "This HOD"} will regain access to the system.`}
</p>

                <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => setConfirmAction(null)}
                    className="h-11 cursor-pointer rounded-2xl bg-[#eaf7f6] px-5 text-xs font-bold text-slate-600 hover:bg-teal-100 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    disabled={actionLoading}
                   onClick={() => {
  if (confirmAction.type === "permanent-delete") {
    permanentlyDeleteHOD(confirmAction.hod);
  } else if (confirmAction.type === "delete") {
    deleteHOD(confirmAction.hod);
  } else if (confirmAction.type === "resend") {
    resendActivation(confirmAction.hod);
  } else {
    changeActivationState(confirmAction.hod);
  }
}}
                    className={`inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 text-xs font-bold text-white disabled:opacity-50 ${
                      confirmAction.type === "delete" ||
                      confirmAction.type === "deactivate"
                        ? "bg-red-700 hover:bg-red-800"
                        : "bg-[#0f766e] hover:bg-[#115e59]"
                    }`}
                  >
                    {actionLoading ? (
                      <>
                        <RefreshCw
                          size={15}
                          className="animate-spin"
                        />
                        Processing...
                      </>
                    ) : (
                      "Confirm"
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
