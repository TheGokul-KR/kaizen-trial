import { useState } from "react";
import { Bell, BellOff, Globe2, LoaderCircle, Smartphone } from "lucide-react";
import { supportsBrowserPush, usePushNotification } from "../../hooks/usePushNotification";
import { isAndroidApp } from "../../utils/androidApp";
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

export default function NotificationSettings() {
  return (
    <>
      <SectionHeader icon={Bell} title="Notifications" description="See which ticket alerts are available on this device." />
      {!isAndroidApp ? <BrowserAlerts /> : (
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
                <h3><BellOff size={18} aria-hidden="true" /> Background alerts</h3>
                <p>Alerts when the app is closed.</p>
              </div>
              <span className="ks-status-pill">Unavailable</span>
            </div>
          </div>
          <SettingNote>Use the KAIZEN website in a supported browser for alerts when KAIZEN is closed.</SettingNote>
        </>
      )}
    </>
  );
}
