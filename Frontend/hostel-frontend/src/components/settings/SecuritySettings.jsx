import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  X,
} from "lucide-react";
import { SectionHeader } from "./settingsKit";

const STRENGTH = [
  { label: "Enter a new password", bar: "bg-slate-200", text: "text-slate-400" },
  { label: "Weak", bar: "bg-rose-500", text: "text-rose-600" },
  { label: "Fair", bar: "bg-amber-500", text: "text-amber-600" },
  { label: "Good", bar: "bg-lime-500", text: "text-lime-700" },
  { label: "Strong", bar: "bg-emerald-500", text: "text-emerald-600" },
];

function getStrength(password) {
  if (!password) return 0;
  const score = [
    password.length >= 12,
    password.length >= 16,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password) || /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  return password.length < 12 ? Math.min(score, 1) : Math.max(score, 2);
}

function PasswordField({
  name,
  label,
  placeholder,
  autoComplete,
  value,
  onChange,
  visible,
  onToggle,
  disabled,
  focus,
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-1.5 block text-sm font-semibold text-slate-700"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          className={`w-full rounded-xl border border-slate-200 bg-white px-4 py-3 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-4 disabled:bg-slate-50 ${focus}`}
        />
        <button
          type="button"
          onClick={onToggle}
          disabled={disabled}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex items-center px-4 text-slate-400 transition hover:text-slate-700 disabled:opacity-50"
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

function Requirement({ met, children }) {
  return (
    <li className="flex items-center gap-2.5 text-sm">
      <motion.span
        animate={{ scale: met ? [1, 1.25, 1] : 1 }}
        transition={{ duration: 0.3 }}
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors ${
          met ? "bg-emerald-500 text-white" : "bg-slate-200 text-transparent"
        }`}
      >
        <Check size={12} strokeWidth={3} />
      </motion.span>
      <span className={met ? "text-slate-800" : "text-slate-500"}>
        {children}
      </span>
    </li>
  );
}

export default function SecuritySettings({
  form,
  changeField,
  visible,
  setVisible,
  saving,
  feedback,
  onSubmit,
  theme,
}) {
  const reduce = useReducedMotion();
  const toggle = (field) =>
    setVisible((previous) => ({ ...previous, [field]: !previous[field] }));

  const strength = getStrength(form.newPassword);
  const meta = STRENGTH[strength];

  const longEnough = form.newPassword.length >= 12;
  const differs =
    !!form.newPassword && form.newPassword !== form.currentPassword;
  const matches =
    !!form.confirmPassword && form.newPassword === form.confirmPassword;

  return (
    <div>
      <SectionHeader
        icon={LockKeyhole}
        title="Security"
        description="Confirm your current password to set a new one."
        theme={theme}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <PasswordField
            name="currentPassword"
            label="Current password"
            placeholder="Your current password"
            autoComplete="current-password"
            value={form.currentPassword}
            onChange={changeField}
            visible={!!visible.currentPassword}
            onToggle={() => toggle("currentPassword")}
            disabled={saving}
            focus={theme.focus}
          />
          <PasswordField
            name="newPassword"
            label="New password"
            placeholder="At least 12 characters"
            autoComplete="new-password"
            value={form.newPassword}
            onChange={changeField}
            visible={!!visible.newPassword}
            onToggle={() => toggle("newPassword")}
            disabled={saving}
            focus={theme.focus}
          />
          <PasswordField
            name="confirmPassword"
            label="Confirm new password"
            placeholder="Repeat the new password"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={changeField}
            visible={!!visible.confirmPassword}
            onToggle={() => toggle("confirmPassword")}
            disabled={saving}
            focus={theme.focus}
          />

          <AnimatePresence initial={false}>
            {feedback.message && (
              <motion.div
                key={feedback.message}
                initial={reduce ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22 }}
                className="overflow-hidden"
              >
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
                    feedback.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                  }`}
                >
                  {feedback.type === "success" ? (
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                  ) : (
                    <X size={18} className="mt-0.5 shrink-0" />
                  )}
                  <span>{feedback.message}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="submit"
            disabled={saving}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto ${theme.button}`}
          >
            {saving && <LoaderCircle size={17} className="animate-spin" />}
            {saving ? "Updating password..." : "Update password"}
          </button>
        </form>

        <aside className="space-y-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 self-start">
          <div>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-700">Strength</span>
              <span className={`font-semibold ${meta.text}`}>{meta.label}</span>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((step) => (
                <div
                  key={step}
                  className="h-1.5 overflow-hidden rounded-full bg-slate-200"
                >
                  <motion.div
                    className={`h-full rounded-full ${meta.bar}`}
                    initial={false}
                    animate={{ width: strength >= step ? "100%" : "0%" }}
                    transition={{ duration: reduce ? 0 : 0.3 }}
                  />
                </div>
              ))}
            </div>
          </div>

          <ul className="space-y-2.5">
            <Requirement met={longEnough}>At least 12 characters</Requirement>
            <Requirement met={differs}>Different from current</Requirement>
            <Requirement met={matches}>Both entries match</Requirement>
          </ul>

          <p className="flex items-start gap-2 border-t border-slate-200 pt-4 text-xs leading-5 text-slate-500">
            <ShieldCheck size={15} className={`mt-0.5 shrink-0 ${theme.icon}`} />
            Your dashboard actions depend on your role and assigned permissions.
          </p>
        </aside>
      </div>
    </div>
  );
}
