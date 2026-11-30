import { useState } from "react";
import { Check, Copy, Info } from "lucide-react";

export function getInitials(name = "User") {
  return (
    name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
      .map((part) => part[0]?.toUpperCase()).join("") || "U"
  );
}

export function SectionHeader({ icon: Icon, title, description }) {
  return (
    <header className="ks-section-header">
      <span className="ks-icon"><Icon size={22} aria-hidden="true" /></span>
      <div className="min-w-0">
        <h2 id="settings-section-title" tabIndex={-1}>{title}</h2>
        <p>{description}</p>
      </div>
    </header>
  );
}

export function SettingNote({ children, icon: Icon = Info }) {
  return (
    <div className="ks-note">
      <Icon size={17} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

export function CopyAction({ value, label }) {
  const [feedback, setFeedback] = useState("");
  const copied = feedback === "Copied.";

  async function copy() {
    try {
      await navigator.clipboard.writeText(String(value));
      setFeedback("Copied.");
    } catch {
      setFeedback("Couldn’t copy. Select the text to copy it manually.");
    }
  }

  return (
    <div className="ks-copy">
      <button type="button" className="ks-button" onClick={copy}>
        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        {copied ? "Copied" : label}
      </button>
      <span role="status" className={copied ? "sr-only" : "ks-copy-feedback"}>{feedback}</span>
    </div>
  );
}
