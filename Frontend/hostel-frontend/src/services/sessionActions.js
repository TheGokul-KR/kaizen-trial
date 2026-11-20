import api from "./api";
import { clearSession } from "../utils/clearSession";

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
  } catch {
    // Clear the browser session even when the network is unavailable.
  } finally {
    clearSession();
    if (subscription) void subscription.unsubscribe().catch(() => {});
  }
}
