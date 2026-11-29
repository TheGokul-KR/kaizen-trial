
import { Bell, BellRing, LoaderCircle, Send } from "lucide-react";
import { usePushNotification } from "../hooks/usePushNotification";
import { useState } from "react";
import { isAndroidApp } from "../utils/androidApp";

export default function PushNotificationControl(props) {
  if (isAndroidApp) return null;
  return <BrowserPushControl {...props} />;
}

function BrowserPushControl({
  showDiagnostics = false,
}) {
  const {
    enablePush,
    testPush,
    loading,
    testing,
    error,
    enabled,
  } = usePushNotification();

  const [testMessage, setTestMessage] = useState("");

  const handleTestPush = async () => {
    setTestMessage("");

    const result = await testPush();

    setTestMessage(
      result.success
        ? result.message
        : result.message || "Test notification failed."
    );
  };

  return (
    <div
      className={
        showDiagnostics
          ? "flex flex-col items-start gap-2"
          : "flex shrink-0 items-center"
      }
    >
      <button
        type="button"
        onClick={enablePush}
        disabled={loading || enabled}
        aria-label={
          enabled
            ? "Notifications enabled"
            : "Enable notifications"
        }
        title={
          enabled
            ? "Notifications enabled"
            : "Enable notifications"
        }
        className={
          showDiagnostics
            ? "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2 text-sm font-semibold text-teal-800 shadow-sm transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-70"
            : "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/60 bg-white/15 text-white shadow-sm transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-80"
        }
      >
        {loading ? (
          <LoaderCircle
            size={showDiagnostics ? 16 : 17}
            className="animate-spin"
          />
        ) : enabled ? (
          <BellRing size={showDiagnostics ? 16 : 17} />
        ) : (
          <Bell size={showDiagnostics ? 16 : 17} />
        )}

        {showDiagnostics && (
          <span>
            {loading
              ? "Enabling..."
              : enabled
                ? "Notifications Enabled"
                : "Enable Notifications"}
          </span>
        )}
      </button>

      {showDiagnostics && enabled && import.meta.env.DEV && (
        <button
          type="button"
          onClick={handleTestPush}
          disabled={testing}
          className="inline-flex min-h-9 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {testing ? (
            <LoaderCircle size={15} className="animate-spin" />
          ) : (
            <Send size={15} />
          )}

          {testing ? "Sending test..." : "Test notification"}
        </button>
      )}

      {showDiagnostics && error && (
        <p role="alert" className="max-w-xs text-xs text-red-600">
          {error}
        </p>
      )}

      {showDiagnostics && testMessage && (
        <p role="status" className="max-w-xs text-xs text-slate-600">
          {testMessage}
        </p>
      )}
    </div>
  );
}
