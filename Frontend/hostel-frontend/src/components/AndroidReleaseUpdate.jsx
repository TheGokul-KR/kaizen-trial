import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { isAndroidApp } from "../utils/androidApp";

const safePaths = new Set(["/", "/admin", "/hod", "/technician", "/management"]);
const shellParameter = "_kaizen_shell";
const attemptedReleaseKey = "kaizen:lastAttemptedWebRelease";

function openRelease(release) {
  const destination = new URL(window.location.href);
  destination.searchParams.set(shellParameter, release);
  window.location.replace(destination);
}

export default function AndroidReleaseUpdate() {
  const [available, setAvailable] = useState("");

  useEffect(() => {
    const currentRelease = document.querySelector('meta[name="kaizen-release"]')?.content;
    if (!isAndroidApp || !currentRelease) return;

    let request;
    let stopped = false;
    const checkRelease = async () => {
      if (request || document.hidden || !navigator.onLine) return;
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        // Old service workers already exclude .well-known from cache handling.
        const res = await fetch("/.well-known/kaizen-release.json", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const { release } = await res.json();
        if (stopped || controller.signal.aborted || document.hidden ||
            typeof release !== "string" || !/^[0-9a-f-]{36}$/.test(release) || release === currentRelease) return;

        if (safePaths.has(window.location.pathname) && sessionStorage.getItem(attemptedReleaseKey) !== release) {
          sessionStorage.setItem(attemptedReleaseKey, release);
          openRelease(release);
        } else {
          setAvailable(release);
        }
      } catch {
        // An unavailable release check should not interrupt use of the app.
      } finally {
        clearTimeout(timeout);
        request = undefined;
      }
    };

    void checkRelease();
    document.addEventListener("visibilitychange", checkRelease);
    window.addEventListener("online", checkRelease);
    window.addEventListener("kaizen-check-release", checkRelease);
    return () => {
      stopped = true;
      request?.abort();
      document.removeEventListener("visibilitychange", checkRelease);
      window.removeEventListener("online", checkRelease);
      window.removeEventListener("kaizen-check-release", checkRelease);
    };
  }, []);

  if (!available) return null;
  return (
    <aside aria-label="KAIZEN update available"
      className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[90] mx-auto flex max-w-sm items-center gap-2 rounded-xl border border-teal-200 bg-white p-2.5 text-sm text-slate-800 shadow-lg">
      <p role="status" className="min-w-0 flex-1">Update ready. Save any changes before refreshing.</p>
      <button type="button" onClick={() => openRelease(available)}
        className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
        <RefreshCw size={14} aria-hidden="true" />
        Refresh
      </button>
      <button type="button" onClick={() => setAvailable("")}
        className="min-h-11 shrink-0 rounded-lg px-2 text-xs font-semibold text-slate-700">Later</button>
    </aside>
  );
}
