import { useEffect, useState } from "react";
import { Laptop, Smartphone } from "lucide-react";
import { isAndroidApp } from "../../utils/androidApp";
import { SectionHeader, SettingNote } from "./settingsKit";

// Keep these keys in sync with the sign-in form's Remember me option.
const rememberKey = "iiet_remember_me";
const emailKey = "iiet_remembered_identifier";

function getSavedEmail() {
  try {
    return localStorage.getItem(rememberKey) === "true" ? localStorage.getItem(emailKey) || "" : "";
  } catch {
    return "";
  }
}

export default function DeviceSettings() {
  const [email, setEmail] = useState(getSavedEmail);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const sync = ({ key }) => {
      if (key === null || key === rememberKey || key === emailKey) {
        setEmail(getSavedEmail());
        setFeedback("");
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function forgetEmail() {
    try {
      localStorage.removeItem(emailKey);
      localStorage.removeItem(rememberKey);
      setEmail("");
      setFeedback("Saved sign-in email cleared.");
    } catch {
      setEmail(getSavedEmail());
      setFeedback("Couldn’t clear the saved sign-in email.");
    }
  }

  return (
    <>
      <SectionHeader icon={Smartphone} title="This device" description="Manage information saved on this device." />
      <div className="ks-rows">
        <div className="ks-row">
          <div className="ks-row-body">
            <h3>Saved sign-in email</h3>
            <p>{email || "No email saved for the sign-in form."}</p>
          </div>
          {email && <button type="button" className="ks-button" onClick={forgetEmail}>Forget email</button>}
        </div>
        <div className="ks-row">
          <div className="ks-row-body">
            <h3>Using KAIZEN in</h3>
            <p>{isAndroidApp ? "KAIZEN Android app" : "Web browser"}</p>
          </div>
          {isAndroidApp ? <Smartphone size={20} aria-hidden="true" /> : <Laptop size={20} aria-hidden="true" />}
        </div>
      </div>
      <p role="status" className="ks-feedback">{feedback}</p>
      <SettingNote>Clearing the saved email keeps you signed in. You can save it again with “Remember login name” on the sign-in screen.</SettingNote>
    </>
  );
}
