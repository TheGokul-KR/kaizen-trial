import { ArrowRight, Bell, Info, Smartphone } from "lucide-react";
import PushNotificationControl from "../PushNotificationControl";
import { SectionHeader } from "./settingsKit";
import { isAndroidApp } from "../../utils/androidApp";

export default function NotificationSettings({ navigate, dashboardPath, theme }) {
  return (
    <div>
      <SectionHeader
        icon={Bell}
        title="Notifications"
        description={isAndroidApp ? "Ticket dashboards update while KAIZEN is open." : "Get ticket updates in your browser, even when KAIZEN is closed."}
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
              {isAndroidApp ? "Background notifications" : "Browser push notifications"}
            </h3>
            <p className="text-sm text-slate-500">
              {isAndroidApp
                ? "This Android build doesn’t have background notifications. You can enable them on the KAIZEN website in a supported browser."
                : "Your browser may ask for permission when you turn this on."}
            </p>
          </div>
        </div>

        {!isAndroidApp && <div className="mt-4">
          <PushNotificationControl showDiagnostics />
        </div>}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {!isAndroidApp && <p className="flex items-start gap-2 text-xs leading-5 text-slate-500">
          <Info size={14} className="mt-0.5 shrink-0" />
          Delivery depends on browser permission, device settings and your
          network connection.
        </p>}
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
