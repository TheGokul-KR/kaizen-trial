import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Save,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";
import api from "../services/api";

const OVERSIGHT = [
  "dashboard.view", "tickets.view", "technicians.view",
  "hods.view", "oversight.view", "oversight.reports",
];
const FULL_ACCESS = [
  ...OVERSIGHT,
  "tickets.assign", "tickets.update", "tickets.close", "tickets.escalate",
  "technicians.manage", "hods.manage",
  "admins.view", "admins.create", "admins.edit", "admins.deactivate",
  "permissions.view", "permissions.assign",
  "approvals.review", "approvals.approve", "approvals.reject",
];

const initialForm = {
  name: "",
  email: "",
  phone: "",
  designation: "Principal",
  customDesignation: "",
  permissionProfile: "Oversight",
  permissions: [...OVERSIGHT],
};

/* Shared look (same as the Admin dashboard) */
const CARD =
  "rounded-[22px] border border-teal-100/70 bg-white shadow-[0_10px_26px_-14px_rgba(13,148,136,0.45)]";

const FIELD =
  "block w-full min-w-0 rounded-2xl border border-teal-100 bg-[#eaf7f6] px-4 py-3 text-sm font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 outline-none transition hover:border-teal-200 focus:border-teal-300 focus:bg-white focus:ring-2 focus:ring-teal-500/30";

const LABEL = "block text-[13px] font-bold text-slate-700";

export default function AdminAdministratorForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);

  const [form, setForm] = useState(initialForm);
  const [currentAdmin, setCurrentAdmin] = useState(null);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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

  useEffect(() => {
    let cancelled = false;

    async function loadPage() {
      setLoading(true);
      setError("");

      try {
        const accessResponse = await api.get("/admin/my-access");
        const adminAccess = accessResponse.data?.admin;

        if (!adminAccess || !Array.isArray(adminAccess.permissions)) {
          throw new Error("Unable to verify administrator permissions.");
        }

        if (
          editing &&
          adminAccess.isInitialAdmin !== true &&
          !adminAccess.permissions.includes("admins.edit")
        ) {
          throw new Error(
            "You do not have permission to edit administrator accounts."
          );
        }

        if (
          !editing &&
          adminAccess.isInitialAdmin !== true &&
          !adminAccess.permissions.includes("admins.create")
        ) {
          throw new Error(
            "You do not have permission to create administrator accounts."
          );
        }

        if (!cancelled) {
          setCurrentAdmin(adminAccess);
        }

        if (!editing) return;

        const response = await api.get("/admin/administrators");
        const administrator = response.data?.administrators?.find(
          (item) => String(item._id || item.id) === String(id)
        );

        if (!administrator) {
          throw new Error("Administrator account not found.");
        }

        if (administrator.isInitialAdmin) {
          throw new Error("The system administrator account is protected.");
        }

        if (!cancelled) {
          setForm({
            name: administrator.name || "",
            email: administrator.email || "",
            phone: administrator.phone || "",
            designation: [
              "Principal",
              "AO",
              "Management Representative",
            ].includes(administrator.designation)
              ? administrator.designation
              : "Management Representative",
            customDesignation:
              administrator.designation === "Management Representative"
                ? administrator.customDesignation || ""
                : ![
                    "Principal",
                    "AO",
                    "Management Representative",
                  ].includes(administrator.designation)
                  ? administrator.designation || ""
                  : "",
            permissionProfile:
              administrator.permissionProfile === "Full Access"
                ? "Full Access"
                : "Oversight",
            permissions: Array.isArray(administrator.permissions)
              ? [...administrator.permissions]
              : [...OVERSIGHT],
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not verify access or load the administrator."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPage();

    return () => {
      cancelled = true;
    };
  }, [editing, id]);

  function changeProfile(profile) {
    const isInitialAdmin = currentAdmin?.isInitialAdmin === true;

    if (profile === "Full Access" && !isInitialAdmin) {
      setError("Only the initial administrator can grant Full Access.");
      return;
    }

    const basePermissions =
      profile === "Full Access" ? FULL_ACCESS : OVERSIGHT;

    const allowedPermissions = new Set(
      isInitialAdmin ? FULL_ACCESS : currentAdmin?.permissions || []
    );

    const unavailable = basePermissions.filter(
      (permission) => !allowedPermissions.has(permission)
    );

    if (unavailable.length > 0) {
      setError(
        "You cannot assign permissions that are not granted to your own account."
      );
      return;
    }

    setError("");

    setForm((previous) => {
      const optionalApprovals = [
        "approvals.review",
        "tickets.assign",
      ];

      const preservedApprovals =
        profile === "Oversight"
          ? previous.permissions.filter((permission) =>
              optionalApprovals.includes(permission)
            )
          : [];

      const permissions = [
        ...new Set([...basePermissions, ...preservedApprovals]),
      ];

      const unauthorized = permissions.some(
        (permission) => !allowedPermissions.has(permission)
      );

      if (unauthorized) {
        setError("You cannot assign permissions you are not authorised to grant.");
        return previous;
      }

      return {
        ...previous,
        permissionProfile: profile,
        permissions,
      };
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (
      form.designation === "Management Representative" &&
      !form.customDesignation.trim()
    ) {
      setError("Enter the specific designation.");
      return;
    }

    if (!currentAdmin) {
      setError("Administrator access has not been verified.");
      return;
    }

    if (
      !editing &&
      !currentAdmin.isInitialAdmin &&
      !currentAdmin.permissions.includes("admins.create")
    ) {
      setError("You do not have permission to create administrator accounts.");
      return;
    }

    if (
      !currentAdmin.isInitialAdmin &&
      !currentAdmin.permissions.includes("permissions.assign")
    ) {
      const permissionsChanged = editing
        ? form.permissions.some(
            (permission) =>
              !currentAdmin.permissions.includes(permission)
          )
        : true;

      if (permissionsChanged) {
        setError(
          "You need permission-management access to assign permissions to another administrator."
        );
        return;
      }
    }

    const allowedPermissions = new Set(
      currentAdmin.isInitialAdmin
        ? FULL_ACCESS
        : currentAdmin.permissions
    );

    if (form.permissions.some((permission) => !allowedPermissions.has(permission))) {
      setError("Remove permissions you are not authorised to assign.");
      return;
    }

    if (form.permissions.length === 0) {
      setError("Select at least one permission.");
      return;
    }

    setSaving(true);

    const payload = {
      ...form,
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      customDesignation:
        form.designation === "Management Representative"
          ? form.customDesignation.trim()
          : "",
      permissions:
        form.permissionProfile === "Oversight"
          ? form.permissions.filter(
              (permission) => !OVERSIGHT.includes(permission)
            )
          : [...new Set(form.permissions)],
    };

    try {
      const response = editing
        ? await api.patch(`/admin/administrators/${id}`, payload)
        : await api.post("/admin/administrators", payload);

      setSuccess(
        response.data?.message ||
          (editing ? "Administrator updated." : "Administrator created.")
      );

      if (!editing) {
        setTimeout(() => navigate("/admin/administrators"), 900);
      } else {
        setTimeout(() => navigate("/admin/administrators"), 900);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "The operation failed."
      );
    } finally {
      setSaving(false);
    }
  }

  const pageStyle = {
    colorScheme: "light",
    fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
  };

  if (loading) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center gap-3 bg-[#e6f7f5] text-sm font-semibold text-slate-600"
        style={pageStyle}
      >
        <LoaderCircle className="animate-spin" size={20} />
        Loading administrator...
      </div>
    );
  }

  return (
    <main
      className="min-h-dvh bg-[#e6f7f5] px-4 pb-10 pt-4 text-[#0f2f3a] antialiased sm:px-6 sm:pt-6"
      style={pageStyle}
    >
      <div className="mx-auto w-full max-w-3xl">
        {/* HERO */}
        <header className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#0ea5a4] via-[#0d9488] to-[#2563eb] p-4 text-white shadow-[0_10px_26px_-14px_rgba(13,148,136,0.45)] sm:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-teal-300/30" />
            <div className="absolute -bottom-12 -left-10 h-32 w-32 rounded-full bg-emerald-200/20" />
          </div>

          <div className="relative">
            <Link
              to="/admin/administrators"
              className="inline-flex h-9 items-center gap-2 rounded-full bg-white/15 px-3.5 text-xs font-bold backdrop-blur transition hover:bg-white/25 active:scale-95"
            >
              <ArrowLeft size={15} />
              Back to Registry
            </Link>

            <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-white/75">
              KAIZEN · Administrator Management
            </p>
            <h1 className="mt-1 text-xl font-extrabold leading-tight tracking-tight sm:text-3xl">
              {editing ? "Edit Administrator" : "Add Administrator"}
            </h1>
            <p className="mt-2 text-[13px] leading-6 text-white/85">
              {editing
                ? "Update account details and access profile."
                : "Create an administrator account and send an activation email."}
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className={`${CARD} mt-4 space-y-6 p-4 sm:p-6`}>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-rose-900"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white">
                <AlertCircle size={17} />
              </span>
              <p className="min-w-0 break-words pt-1 text-[13px] font-semibold">
                {error}
              </p>
            </div>
          )}
          {success && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white">
                <CheckCircle2 size={17} />
              </span>
              <p className="min-w-0 break-words pt-1 text-[13px] font-semibold">
                {success}
              </p>
            </div>
          )}

          <section>
            <h2 className="mb-3 text-[15px] font-extrabold">Account details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={LABEL}>
                Full name *
                <input
                  className={`${FIELD} mt-1.5`}
                  required
                  maxLength={100}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </label>
              <label className={LABEL}>
                Email address *
                <input
                  className={`${FIELD} mt-1.5`}
                  type="email"
                  required
                  maxLength={254}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </label>
              <label className={LABEL}>
                Phone number
                <input
                  className={`${FIELD} mt-1.5`}
                  type="tel"
                  maxLength={20}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </label>
              <label className={LABEL}>
                Designation *
                <select
                  className={`${FIELD} mt-1.5 cursor-pointer`}
                  value={form.designation}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      designation: e.target.value,
                      customDesignation: "",
                    })
                  }
                >
                  <option>Principal</option>
                  <option value="AO">AO</option>
                  <option>Management Representative</option>
                </select>
              </label>

              {form.designation === "Management Representative" && (
                <label className={`${LABEL} sm:col-span-2`}>
                  Specific designation *
                  <input
                    className={`${FIELD} mt-1.5`}
                    required
                    maxLength={100}
                    placeholder="e.g. Trustee, Director, Chairman"
                    value={form.customDesignation}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        customDesignation: e.target.value,
                      })
                    }
                  />
                </label>
              )}
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-[15px] font-extrabold">Access profile</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  name: "Oversight",
                  description: "Dashboard, tickets, HODs, technicians and reports.",
                },
                {
                  name: "Full Access",
                  description: "All configured administrator permissions.",
                },
              ].map((profile) => {
                const selected = form.permissionProfile === profile.name;

                return (
                  <button
                    type="button"
                    key={profile.name}
                    onClick={() => changeProfile(profile.name)}
                    aria-pressed={selected}
                    className={`relative cursor-pointer rounded-[18px] border p-4 text-left transition focus:outline-none focus:ring-4 focus:ring-teal-500/25 ${
                      selected
                        ? "border-transparent bg-gradient-to-br from-[#0f766e] to-[#0d9488] text-white shadow-[0_18px_34px_-18px_rgba(13,148,136,0.9)]"
                        : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-[0_14px_30px_-14px_rgba(13,148,136,0.5)]"
                    }`}
                  >
                    <span
                      className={`mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl ${
                        selected
                          ? "bg-white/20 text-white"
                          : "bg-teal-50 text-teal-700"
                      }`}
                    >
                      <ShieldCheck size={20} />
                    </span>
                    <span className="block text-[15px] font-extrabold">
                      {profile.name}
                    </span>
                    <span
                      className={`mt-1 block text-xs leading-5 ${
                        selected ? "text-white/85" : "text-slate-500"
                      }`}
                    >
                      {profile.description}
                    </span>
                  </button>
                );
              })}
            </div>

            {form.permissionProfile === "Oversight" && (
              <div className="mt-3 rounded-[18px] border border-teal-100 bg-[#f4fbfa] p-3.5 sm:p-4">
                <p className="mb-2 text-[13px] font-bold">Optional permissions</p>

                {[
                  ["approvals.review", "Verify / review complaints"],
                  ["tickets.assign", "Assign complaints to technicians"],
                ].map(([key, label]) => {
                  const checked = form.permissions.includes(key);
                  const disabled =
                    saving ||
                    !currentAdmin ||
                    (!currentAdmin.isInitialAdmin &&
                      (!currentAdmin.permissions.includes("permissions.assign") ||
                        !currentAdmin.permissions.includes(key)));

                  return (
                    <label
                      key={key}
                      className={`mb-2 flex items-center gap-3 rounded-2xl border p-3 text-sm font-semibold last:mb-0 ${
                        checked
                          ? "border-teal-400 bg-teal-50"
                          : "border-slate-200 bg-white"
                      } ${
                        disabled
                          ? "cursor-default opacity-60"
                          : "cursor-pointer hover:border-teal-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 shrink-0 accent-teal-600"
                        checked={checked}
                        disabled={disabled}
                        onChange={(e) => {
                          const isChecked = e.target.checked;

                          setForm((previous) => ({
                            ...previous,
                            permissions: isChecked
                              ? [...new Set([...previous.permissions, key])]
                              : previous.permissions.filter(
                                  (permission) => permission !== key
                                ),
                          }));
                        }}
                      />
                      {label}
                    </label>
                  );
                })}
              </div>
            )}

            <p className="mt-3 text-xs text-slate-500">
              {form.permissions.length} permissions selected. Server-side
              authorization remains authoritative.
            </p>
          </section>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
            <Link
              to="/admin/administrators"
              className="inline-flex h-11 items-center justify-center rounded-full border border-slate-200 px-5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-teal-600 px-6 text-xs font-bold text-white shadow-md shadow-teal-700/25 transition hover:bg-teal-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <LoaderCircle className="animate-spin" size={16} />
              ) : (
                <Save size={16} />
              )}
              {saving
                ? "Saving..."
                : editing
                  ? "Save Changes"
                  : "Create Administrator"}
            </button>
          </div>
        </form>

        <footer className="py-7 text-center text-xs text-slate-400">
          KAIZEN · IIET Maintenance System
        </footer>
      </div>
    </main>
  );
}