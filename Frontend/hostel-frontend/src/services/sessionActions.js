import api from "./api";
import { clearSession } from "../utils/clearSession";
import { toast } from "react-toastify";
import { disableAndroidPush } from "./androidPush";

export async function signOut() {
  let subscription;
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    subscription = await registration?.pushManager?.getSubscription();
  } catch {
    // Session revocation still works on devices without usable push storage.
  }

  try {
    await api.post("/auth/logout", { endpoint: subscription?.endpoint }, { timeout: 5000 });
  } catch (error) {
    if (error.response?.status !== 401) {
      toast.error("Could not sign out. Check your connection and try again.");
      return false;
    }
  }
  clearSession();
  if (window.KaizenPush) void disableAndroidPush({ signedOut: true });
  if (subscription) void subscription.unsubscribe().catch(() => {});
  return true;
}
