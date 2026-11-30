import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Circle, Eye, EyeOff, LoaderCircle, ShieldCheck } from "lucide-react";
import api from "../../services/api";
import { clearSession } from "../../utils/clearSession";
import { SectionHeader, SettingNote } from "./settingsKit";

const emptyForm = { currentPassword: "", newPassword: "", confirmPassword: "" };
const fields = [
  ["currentPassword", "Current password", "current-password"],
  ["newPassword", "New password", "new-password"],
  ["confirmPassword", "Confirm new password", "new-password"],
];
const encoder = new TextEncoder();
const fitsPasswordLimit = (value) => encoder.encode(value).length <= 72;

function estimateStrength(password) {
  if (password.length < 12) return 1;
  const score = [
    password.length >= 16,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password) || /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  return Math.max(score + 1, 2);
}

function PasswordField({ name, label, autoComplete, value, onChange, disabled }) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label className="ks-field-label" htmlFor={name}>{label}</label>
      <div className="ks-field">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          autoComplete={autoComplete}
          onChange={onChange}
          disabled={disabled}
          required
          aria-describedby={name === "newPassword" ? "ks-password-rules" : undefined}
        />
        <button
          type="button"
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
          disabled={disabled}
        >
          {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}

export default function SecuritySettings() {
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { currentPassword, newPassword, confirmPassword } = form;
  const longEnough = newPassword.length >= 12;
  const withinLimit = fitsPasswordLimit(newPassword);
  const strength = estimateStrength(newPassword);
  const differs = Boolean(newPassword && currentPassword && newPassword !== currentPassword);
  const matches = Boolean(confirmPassword && newPassword === confirmPassword);
  const requirements = [
    [longEnough, "At least 12 characters"],
    [differs, "Different from your current password"],
    [matches, "Both new password entries match"],
  ];

  function changeField(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setError("");
  }

  async function changePassword(event) {
    event.preventDefault();
    if (saving) return;
    if (!longEnough) return setError("Use at least 12 characters for the new password.");
    if (!withinLimit) return setError("The new password is too long. Use fewer characters.");
    if (!differs) return setError("Choose a password different from your current password.");
    if (!matches) return setError("The two new password entries must match.");

    setSaving(true);
    setError("");
    try {
      await api.post("/auth/change-password", form);
      setForm(emptyForm);
      clearSession();
      navigate("/login", { replace: true });
    } catch (cause) {
      setError(cause.response?.data?.message || "Couldn’t change your password. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <SectionHeader icon={ShieldCheck} title="Security" description="Manage the password for your KAIZEN account." />
      <form onSubmit={changePassword} className="ks-security-form">
        <div className="ks-form-fields">
          {fields.map(([name, label, autoComplete]) => (
            <PasswordField key={name} {...{ name, label, autoComplete }} value={form[name]} onChange={changeField} disabled={saving} />
          ))}
        </div>
        <div className="ks-password-rules" id="ks-password-rules">
          <h3>Password requirements</h3>
          <ul>
            {requirements.map(([met, label]) => {
              const Icon = met ? CheckCircle2 : Circle;
              return <li key={label} data-met={met}><Icon size={16} aria-hidden="true" /><span className="sr-only">{met ? "Met. " : "Pending. "}</span>{label}</li>;
            })}
          </ul>
          {newPassword && withinLimit && (
            <div className="ks-strength">
              <p>Estimated strength: <strong>{["Weak", "Fair", "Good", "Strong"][strength - 1]}</strong></p>
              <div aria-hidden="true">{[1, 2, 3, 4].map((step) => <span key={step} data-filled={step <= strength} />)}</div>
            </div>
          )}
          {!withinLimit && <p className="ks-error">The new password is too long. Shorten it to continue.</p>}
        </div>
        {error && <p className="ks-error" role="alert">{error}</p>}
        <div className="ks-actions">
          <button type="submit" className="ks-button ks-primary" disabled={saving}>
            {saving && <LoaderCircle className="animate-spin" size={17} aria-hidden="true" />}
            {saving ? "Updating password…" : "Update password"}
          </button>
        </div>
      </form>
      <SettingNote>After changing your password, sign in again with the new one.</SettingNote>
    </>
  );
}
