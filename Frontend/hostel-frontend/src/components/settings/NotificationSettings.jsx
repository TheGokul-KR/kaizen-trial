import { useEffect, useState } from "react";
import { Bell, BellOff, Globe2, LoaderCircle, Smartphone } from "lucide-react";
import { supportsBrowserPush, usePushNotification } from "../../hooks/usePushNotification";
import { isAndroidApp } from "../../utils/androidApp";
import { disableAndroidPush, enableAndroidPush, getAndroidPushStatus } from "../../services/androidPush";
import { SectionHeader, SettingNote } from "./settingsKit";

function BrowserAlerts() {
  const { enablePush, disablePush, testPush, loading, checking, testing, error, enabled } =
    usePushNotification({ manage: true });
  const [message, setMessage] = useState("");
  const supported = supportsBrowserPush();
  const blocked = supported && Notification.permission === "denied";
  const status = checking ? "Checking…" : !supported ? "Unsupported" : blocked ? "Blocked" : enabled ? "On" : "Off";

  async function toggle() {
    setMessage("");
    if (enabled) {
      if (await disablePush()) setMessage("Browser alerts turned off.");
    } else if (await enablePush()) {
      setMessage("Browser alerts turned on.");
    }
  }

  async function sendTest() {
    const result = await testPush();
    setMessage(result.success ? result.message : "");
  }

  return (
    <>
      <div className="ks-rows">
        <div className="ks-row">
          <div className="ks-row-body">
            <h3><Globe2 size={18} aria-hidden="true" /> Browser push alerts</h3>
            <p>Get ticket alerts when KAIZEN is closed.</p>
          </div>
          <span className="ks-status-pill" data-enabled={enabled && !blocked}>{status}</span>
        </div>
        {supported && !blocked && (
          <div className="ks-row ks-actions">
            <button type="button" onClick={toggle} disabled={checking || loading || testing} className={"ks-button" + (enabled ? "" : " ks-primary")}>
              {loading ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : enabled ? <BellOff size={16} aria-hidden="true" /> : <Bell size={16} aria-hidden="true" />}
              {enabled ? "Turn off alerts" : "Turn on alerts"}
            </button>
            {enabled && import.meta.env.DEV && (
              <button type="button" className="ks-button" onClick={sendTest} disabled={testing || loading}>
                {testing ? "Sending test…" : "Send a test alert"}
              </button>
            )}
          </div>
        )}
      </div>
      {error ? <p className="ks-error" role="alert">{error}</p> : <p className="ks-feedback" role="status">{message}</p>}
      <SettingNote>
        {blocked
          ? "Allow notifications in your browser’s site settings, then reopen this page."
          : !supported
            ? "Open the KAIZEN website in a browser that supports push alerts."
            : "This setting applies to this browser. Your device’s notification settings may also affect delivery."}
      </SettingNote>
    </>
  );
}

function AndroidAlerts() {
  const [status, setStatus] = useState("checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const refresh = () => {
      getAndroidPushStatus().then(value => {
        if (active) setStatus(value);
      }).catch(() => {
        if (active) setStatus("error");
      });
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => { active = false; window.removeEventListener("focus", refresh); };
  }, []);

  const labels = { checking: "Checking…", off: "Off", on: "On", blocked: "Permission needed", unavailable: "Unavailable", error: "Couldn’t check" };

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const next = status === "on" ? await disableAndroidPush() : await enableAndroidPush();
      if (next === "error" || next === "ready") throw new Error("Android alert setup incomplete");
      setStatus(next);
      if (next === "blocked") setError("Allow notifications for KAIZEN in Android settings, then try again.");
    } catch {
      setError("Couldn’t change Android alerts. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="ks-rows">
        <div className="ks-row">
          <div className="ks-row-body">
            <h3><Smartphone size={18} aria-hidden="true" /> Live ticket updates</h3>
            <p>Ticket activity updates while KAIZEN is open.</p>
          </div>
          <span className="ks-status-pill" data-enabled="true">Available</span>
        </div>
        <div className="ks-row">
          <div className="ks-row-body">
            <h3><Bell size={18} aria-hidden="true" /> Background alerts</h3>
            <p>Get ticket alerts while the app is closed.</p>
          </div>
          <span className="ks-status-pill" data-enabled={status === "on"}>{labels[status]}</span>
        </div>
        {["off", "on", "blocked"].includes(status) && (
          <div className="ks-row ks-actions">
            <button type="button" className={"ks-button" + (status === "on" ? "" : " ks-primary")} onClick={toggle} disabled={busy}>
              {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
              {status === "on" ? "Turn off alerts" : "Turn on alerts"}
            </button>
          </div>
        )}
      </div>
      {error && <p className="ks-error" role="alert">{error}</p>}
      {status === "unavailable" && <SettingNote>Android alerts require a supported KAIZEN app version and server setup.</SettingNote>}
    </>
  );
}

export default function NotificationSettings() {
  return (
    <>
      <SectionHeader icon={Bell} title="Notifications" description="See which ticket alerts are available on this device." />
      {isAndroidApp ? <AndroidAlerts /> : <BrowserAlerts />}
    </>
  );
}
