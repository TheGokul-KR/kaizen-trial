
import { useCallback, useEffect, useState } from "react";
import api from "../services/api";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}

export function supportsBrowserPush() {
  return "serviceWorker" in navigator &&
    "PushManager" in window &&
    typeof Notification !== "undefined";
}

export function usePushNotification({ manage = false } = {}) {
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(manage);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");
  const [enabled, setEnabled] = useState(false);

  const checkSubscription = useCallback(async () => {
    try {
      if (
        !supportsBrowserPush() ||
        Notification.permission !== "granted" ||
        !sessionStorage.getItem("userId")
      ) {
        setEnabled(false);
        return false;
      }

      const registration = manage
        ? await navigator.serviceWorker.getRegistration()
        : await navigator.serviceWorker.ready;
      const subscription =
        await registration?.pushManager.getSubscription();

      if (subscription) await api.post("/push/subscribe", subscription.toJSON());
      setEnabled(Boolean(subscription));
      return Boolean(subscription);
    } catch (err) {
      console.error("[push] subscription check failed:", err);
      setEnabled(false);
      if (manage) setError("Couldn’t check browser alerts. Reload this page to try again.");
      return false;
    } finally {
      if (manage) setChecking(false);
    }
  }, [manage]);

  useEffect(() => {
    checkSubscription();
  }, [checkSubscription]);

  const enablePush = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      if (!supportsBrowserPush()) {
        throw new Error(
          "Push notifications are not supported by this browser."
        );
      }

      if (!sessionStorage.getItem("userId")) {
        throw new Error("Please log in before enabling notifications.");
      }

      let permission = Notification.permission;

      if (permission === "default") {
        permission = await Notification.requestPermission();
      }

      if (permission !== "granted") {
        throw new Error(
          "Notifications are blocked. Allow them in your browser settings."
        );
      }

      const registration = manage
        ? await navigator.serviceWorker.getRegistration()
        : await navigator.serviceWorker.ready;
      if (!registration?.active) throw new Error("Reload KAIZEN and try enabling alerts again.");
      let subscription =
        await registration.pushManager.getSubscription();

      if (!subscription) {
        const { data } = await api.get("/push/vapid-public-key");
        if (!data?.publicKey) {
          throw new Error("Push notification configuration is missing.");
        }
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey:
            urlBase64ToUint8Array(data.publicKey),
        });
      }

      // Persist the subscription for this authenticated user.
      await api.post("/push/subscribe", subscription.toJSON());

      setEnabled(true);
      return true;
    } catch (err) {
      console.error(
        "[push] enable error:",
        err?.response?.data || err
      );

      setError(
        err?.response?.data?.message ||
          err.message ||
          "Could not enable push notifications."
      );

      return false;
    } finally {
      setLoading(false);
    }
  }, [manage]);

  const disablePush = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();
        if (await registration.pushManager.getSubscription()) {
          throw new Error("The browser still has an active subscription.");
        }
      }
      setEnabled(false);
      if (!subscription) return true;

      try {
        await api.delete("/push/unsubscribe", {
          data: { endpoint: subscription.endpoint },
          timeout: 5000,
        });
      } catch {
        // This endpoint can no longer deliver. The server removes expired endpoints after a rejected delivery.
        setError("Alerts are off in this browser. Server cleanup is pending.");
      }
      return true;
    } catch {
      setError("Couldn’t turn off browser alerts. Try again.");
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const testPush = useCallback(async () => {
    setTesting(true);
    setError("");

    try {
      // Re-save the current subscription to ensure the backend has it.
      const registration = await navigator.serviceWorker.ready;
      const subscription =
        await registration.pushManager.getSubscription();

      if (!subscription) {
        throw new Error("Enable notifications before testing push.");
      }

      await api.post("/push/subscribe", subscription.toJSON());

      const response = await api.post("/push/test");

      return {
        success: true,
        message:
          response.data?.message ||
          "Test notification sent to the push service.",
        result: response.data?.result,
      };
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err.message ||
        "Test push failed.";

      setError(message);
      return { success: false, message };
    } finally {
      setTesting(false);
    }
  }, []);

  return {
    enablePush,
    disablePush,
    checkSubscription,
    testPush,
    checking,
    loading,
    testing,
    error,
    enabled,
  };
}
