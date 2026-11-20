import { ArrowRight, Bell, Info, Smartphone } from "lucide-react";
import PushNotificationControl from "../PushNotificationControl";
import { SectionHeader } from "./settingsKit";

export default function NotificationSettings({ navigate, dashboardPath, theme }) {
  return (
    <div>
      <SectionHeader
        icon={Bell}
        title="Notifications"
        description="Get ticket updates in your browser, even when KAIZEN is closed."
        theme={theme}
      />

      <div className="rounded-2xl border border-slate-200 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${theme.iconBox}`}
          >
            <Smartphone size={19} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">
              Browser push notifications
            </h3>
            <p className="text-sm text-slate-500">
              Your browser may ask for permission when you turn this on.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <PushNotificationControl showDiagnostics />
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-xs leading-5 text-slate-500">
          <Info size={14} className="mt-0.5 shrink-0" />
          Delivery depends on browser permission, device settings and your
          network connection.
        </p>
        <button
          type="button"
          onClick={() => navigate(dashboardPath)}
          className={`group inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 transition ${theme.headerBtn}`}
        >
          Open dashboard
          <ArrowRight
            size={16}
            className="transition-transform group-hover:translate-x-0.5"
          />
        </button>
      </div>
    </div>
  );
}