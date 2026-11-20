import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Mail,
  MoreVertical,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
  UserX,
  Send,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../services/api";

const emptyForm = {
  name: "",
  email: "",
  phone: "",
};

const getArray = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.managementAdmins)) return data.managementAdmins;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const formatDate = (value) => {
  if (!value) return "Never";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getInitials = (name = "Management") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/* Shared look (same as the Admin dashboard) */
const CARD =
  "rounded-[22px] bg-white shadow-[0_10px_26px_-14px_rgba(13,148,136,0.45)]";

const FIELD =
  "h-11 w-full rounded-2xl border border-teal-100 bg-[#eaf7f6] px-3.5 text-sm font-medium text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-teal-300 focus:bg-white focus:ring-2 focus:ring-teal-500/30";

export default function ManagementAdminManagement() {
  const navigate = useNavigate();

  const [representatives, setRepresentatives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resendingId, setResendingId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [openMenu, setOpenMenu] = useState(null);
  const [form, setForm] = useState(emptyForm);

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

  /* Close the card menu when clicking elsewhere */
  useEffect(() => {
    if (!openMenu) return undefined;

    const onPointerDown = (event) => {
      if (!event.target.closest("[data-rep-menu]")) setOpenMenu(null);
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [openMenu]);

  const fetchRepresentatives = async (refresh = false) => {
    try {
      refresh ? setRefreshing(true) : setLoading(true);

      const response = await api.get("/admin/management-admins");

      setRepresentatives(getArray(response.data));
    } catch (error) {
      console.error("Management representatives error:", error);

      toast.error(
        error.response?.data?.message ||
          "Unable to load management representatives."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRepresentatives();
  }, []);

  const filteredRepresentatives = useMemo(() => {
    const query = search.trim().toLowerCase();

    return representatives.filter((person) => {
      if (
        statusFilter !== "All" &&
        (person.isActive ? "Active" : "Inactive") !== statusFilter
      ) {
        return false;
      }

      if (!query) return true;

      return [person.name, person.email, person.phone, person.role]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [representatives, search, statusFilter]);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setOpenMenu(null);
    setShowForm(true);
  };

  const openEdit = (person) => {
    setEditingId(person._id);

    setForm({
      name: person.name || "",
      email: person.email || "",
      phone: person.phone || "",
    });

    setOpenMenu(null);
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  /* Escape closes the popup */
  useEffect(() => {
    if (!showForm) return undefined;

    const onKey = (event) => {
      if (event.key === "Escape" && !saving) {
        setShowForm(false);
        setEditingId(null);
        setForm(emptyForm);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showForm, saving]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Name and email are required.");
      return;
    }

    try {
      setSaving(true);

      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      };

      if (editingId) {
        await api.patch(`/admin/management-admins/${editingId}`, payload);

        toast.success("Management representative updated.");
      } else {
        await api.post("/admin/management-admins", payload);

        toast.success(
          "Management representative created. Activation email sent."
        );
      }

      closeForm();
      await fetchRepresentatives(true);
    } catch (error) {
      console.error("Management representative save error:", error);

      toast.error(
        error.response?.data?.message ||
          "Unable to save management representative."
      );
    } finally {
      setSaving(false);
    }
  };

  const resendActivation = async (person) => {
    setOpenMenu(null);

    try {
      setResendingId(person._id);

      await api.post(
        `/admin/management-admins/${person._id}/resend-activation`
      );

      toast.success(`Activation email resent to ${person.email}.`);

      await fetchRepresentatives(true);
    } catch (error) {
      console.error("Management activation resend error:", error);

      toast.error(
        error.response?.data?.message || "Unable to resend activation email."
      );
    } finally {
      setResendingId(null);
    }
  };

  const toggleStatus = async (person) => {
    try {
      setOpenMenu(null);

      if (person.isActive) {
        await api.patch(`/admin/management-admins/${person._id}/deactivate`);

        toast.success("Management representative deactivated.");
      } else {
        await api.patch(`/admin/management-admins/${person._id}/reactivate`);

        toast.success("Management representative reactivated.");
      }

      await fetchRepresentatives(true);
    } catch (error) {
      console.error("Management representative status error:", error);

      toast.error(
        error.response?.data?.message ||
          "Unable to update representative status."
      );
    }
  };

  const deleteRepresentative = async (person) => {
    setOpenMenu(null);

    const confirmed = window.confirm(
      `Remove ${person.name || "this management representative"}?`
    );

    if (!confirmed) return;

    try {
      await api.delete(`/admin/management-admins/${person._id}`);

      toast.success("Management representative removed.");

      await fetchRepresentatives(true);
    } catch (error) {
      console.error("Management representative delete error:", error);

      toast.error(
        error.response?.data?.message ||
          "Unable to remove management representative."
      );
    }
  };

  const isActivationPending = (person) =>
    person.accountActivated === false || person.isEmailVerified === false;

  const activeCount = representatives.filter((item) => item.isActive).length;
  const pendingCount = representatives.filter(isActivationPending).length;

  return (
    <div
      className="min-h-dvh bg-[#e6f7f5] text-[#0f2f3a] antialiased"
      style={{
        colorScheme: "light",
        fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <main className="mx-auto w-full max-w-[1280px] px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
        {/* HERO */}
        <motion.header
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#0ea5a4] via-[#0d9488] to-[#2563eb] p-4 text-white shadow-[0_10px_26px_-14px_rgba(13,148,136,0.45)] sm:p-7"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-teal-300/30" />
            <div className="absolute -bottom-12 -left-10 h-32 w-32 rounded-full bg-emerald-200/20" />
          </div>

          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => navigate("/admin")}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-white/15 px-3.5 text-xs font-bold backdrop-blur transition hover:bg-white/25 active:scale-95"
              >
                <ArrowLeft size={15} />
                Dashboard
              </button>

              <button
                type="button"
                onClick={openAdd}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 text-xs font-bold text-teal-800 shadow-md shadow-black/10 transition hover:bg-teal-50 active:scale-95"
              >
                <Plus size={15} />
                <span className="hidden sm:inline">Add Representative</span>
                <span className="sm:hidden">Add</span>
              </button>
            </div>

            <div className="mt-5 flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-white/30">
                <ShieldCheck size={22} />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white/75">
                  <Users size={12} />
                  Management Oversight
                </p>
                <h1 className="mt-1 text-xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                  Management Representatives
                </h1>
                <p className="mt-2 max-w-2xl text-[13px] leading-6 text-white/85">
                  Add and manage authorized management representatives who
                  will receive institutional oversight, escalation and
                  communication access through the separate Management Portal.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-1.5">
              {[
                { label: "Total", value: representatives.length },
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
        </motion.header>

        {/* SEARCH + FILTER */}
        <section className={`${CARD} mt-4 p-3`}>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <div className="relative col-span-2 min-w-0 sm:flex-1">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name, email or phone..."
                className={`${FIELD} pl-10`}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by status"
              className={`${FIELD} cursor-pointer font-bold text-slate-700 sm:w-[150px]`}
            >
              <option value="All">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>

            <button
              type="button"
              onClick={() => fetchRepresentatives(true)}
              disabled={refreshing}
              className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-teal-100 bg-white px-4 text-xs font-bold text-teal-800 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </section>

        {/* LIST */}
        <div className="mt-4">
          {loading ? (
            <div className="grid gap-3 lg:grid-cols-2">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-44 animate-pulse rounded-[18px] border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : filteredRepresentatives.length === 0 ? (
            <div className={`${CARD} px-6 py-14 text-center`}>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-600">
                <UserPlus size={24} />
              </div>

              <h2 className="mt-4 text-base font-extrabold text-slate-900">
                No management representatives found
              </h2>

              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                Add an authorized representative to enable the separate
                Management Portal.
              </p>

              <button
                type="button"
                onClick={openAdd}
                className="mt-5 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-teal-600 px-5 text-xs font-bold text-white transition hover:bg-teal-700 active:scale-95"
              >
                <Plus size={15} />
                Add Representative
              </button>
            </div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {filteredRepresentatives.map((person, index) => (
                <motion.article
                  key={person._id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index, 8) * 0.03 }}
                  className="relative rounded-[18px] border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-300 hover:shadow-[0_14px_30px_-14px_rgba(13,148,136,0.5)] sm:p-5"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-blue-600 text-sm font-extrabold text-white shadow-md">
                      {getInitials(person.name)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="truncate text-[15px] font-extrabold text-slate-900">
                            {person.name || "Unnamed Representative"}
                          </h2>

                          <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-600">
                            Management Representative
                          </p>
                        </div>

                        <div className="relative" data-rep-menu>
                          <button
                            type="button"
                            aria-label="Open actions"
                            onClick={() =>
                              setOpenMenu(
                                openMenu === person._id ? null : person._id
                              )
                            }
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-400 transition hover:bg-teal-50 hover:text-teal-700"
                          >
                            <MoreVertical size={17} />
                          </button>

                          <AnimatePresence>
                            {openMenu === person._id && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.96, y: -4 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.96, y: -4 }}
                                className="absolute right-0 top-10 z-20 w-52 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl"
                              >
                                <button
                                  type="button"
                                  onClick={() => openEdit(person)}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-teal-50"
                                >
                                  <Edit3 size={14} />
                                  Edit representative
                                </button>

                                {isActivationPending(person) && (
                                  <button
                                    type="button"
                                    onClick={() => resendActivation(person)}
                                    disabled={resendingId === person._id}
                                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-50"
                                  >
                                    <Send size={14} />

                                    {resendingId === person._id
                                      ? "Sending..."
                                      : "Resend activation"}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => toggleStatus(person)}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-teal-50"
                                >
                                  {person.isActive ? (
                                    <>
                                      <UserX size={14} />
                                      Deactivate
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 size={14} />
                                      Reactivate
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => deleteRepresentative(person)}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 size={14} />
                                  Remove
                                </button>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>

                      <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
                        <div className="flex min-w-0 items-center gap-2 rounded-xl border border-teal-100 bg-[#f4fbfa] px-3 py-2.5">
                          <Mail size={14} className="shrink-0 text-teal-600" />

                          <span className="truncate text-xs font-semibold text-slate-600">
                            {person.email || "No email"}
                          </span>
                        </div>

                        <div className="flex min-w-0 items-center gap-2 rounded-xl border border-teal-100 bg-[#f4fbfa] px-3 py-2.5">
                          <Phone size={14} className="shrink-0 text-teal-600" />

                          <span className="truncate text-xs font-semibold text-slate-600">
                            {person.phone || "No phone"}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            person.isActive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-slate-100 text-slate-500"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              person.isActive ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          />

                          {person.isActive ? "Active" : "Inactive"}
                        </span>

                        {isActivationPending(person) ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                            <Mail size={11} />
                            Activation Pending
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                            <CheckCircle2 size={11} />
                            Activated
                          </span>
                        )}

                        <span className="text-[10px] font-semibold text-slate-400">
                          Created {formatDate(person.createdAt)}
                        </span>

                        {person.lastLogin && (
                          <span className="text-[10px] font-semibold text-slate-400">
                            · Last login {formatDate(person.lastLogin)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </div>

        <footer className="mt-8 border-t border-teal-200/60 pt-5 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Developed by Gokul Krishna K.R, Muhammed Faris E.M, Nikhil Krishnan
            B, Nidha T.N — Department of CSE | 2023–2027
          </p>
        </footer>
      </main>

      {/* ADD / EDIT POPUP */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:items-center sm:p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeForm();
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="management-form-title"
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-[26px] bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-teal-600">
                    Management Access
                  </p>

                  <h2
                    id="management-form-title"
                    className="mt-1 text-lg font-extrabold text-slate-900"
                  >
                    {editingId
                      ? "Edit Representative"
                      : "Add Management Representative"}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={closeForm}
                  aria-label="Close"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Full name
                  </label>

                  <input
                    value={form.name}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                    placeholder="Management representative name"
                    className={FIELD}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Email
                    </label>

                    <input
                      type="email"
                      value={form.email}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          email: event.target.value,
                        }))
                      }
                      placeholder="representative@iiet.ac.in"
                      className={FIELD}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Phone
                    </label>

                    <input
                      value={form.phone}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          phone: event.target.value,
                        }))
                      }
                      placeholder="Phone number"
                      className={FIELD}
                    />
                  </div>
                </div>

                {!editingId && (
                  <div className="rounded-2xl border border-teal-100 bg-[#f4fbfa] p-4">
                    <div className="flex gap-3">
                      <ShieldCheck
                        size={18}
                        className="mt-0.5 shrink-0 text-teal-600"
                      />

                      <div>
                        <p className="text-xs font-bold text-teal-900">
                          Secure account activation
                        </p>

                        <p className="mt-1 text-xs font-medium leading-5 text-slate-600">
                          No password is required here. An activation email
                          will be sent to the representative. They will use the
                          secure activation link to verify their email and
                          create their own password.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {editingId && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex gap-3">
                      <ShieldCheck
                        size={18}
                        className="mt-0.5 shrink-0 text-slate-500"
                      />

                      <p className="text-xs font-medium leading-5 text-slate-600">
                        Passwords are managed by the representative through the
                        secure account activation and password recovery
                        process. Admin does not directly set passwords.
                      </p>
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-teal-100 bg-[#f4fbfa] p-4">
                  <div className="flex gap-3">
                    <ShieldCheck
                      size={18}
                      className="mt-0.5 shrink-0 text-teal-600"
                    />

                    <p className="text-xs font-medium leading-5 text-slate-600">
                      This account is for the separate Management Portal. The
                      representative will monitor escalations and institutional
                      maintenance activity and communicate instructions,
                      messages and concerns to the Admin side.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeForm}
                    disabled={saving}
                    className="h-11 cursor-pointer rounded-full border border-slate-200 px-5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-teal-600 px-6 text-xs font-bold text-white shadow-md shadow-teal-700/25 transition hover:bg-teal-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? (
                      <RefreshCw size={15} className="animate-spin" />
                    ) : editingId ? (
                      <CheckCircle2 size={15} />
                    ) : (
                      <UserPlus size={15} />
                    )}

                    {saving
                      ? "Saving..."
                      : editingId
                      ? "Save Changes"
                      : "Create Representative"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}