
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

export function usePushNotification() {
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");
  const [enabled, setEnabled] = useState(false);

  const checkSubscription = useCallback(async () => {
    try {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        typeof Notification === "undefined" ||
        Notification.permission !== "granted" ||
        !sessionStorage.getItem("userId")
      ) {
        setEnabled(false);
        return false;
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription =
        await registration.pushManager.getSubscription();

      if (subscription) await api.post("/push/subscribe", subscription.toJSON());
      setEnabled(Boolean(subscription));
      return Boolean(subscription);
    } catch (err) {
      console.error("[push] subscription check failed:", err);
      setEnabled(false);
      return false;
    }
  }, []);

  useEffect(() => {
    checkSubscription();
  }, [checkSubscription]);

  const enablePush = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        typeof Notification === "undefined"
      ) {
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

      const registration = await navigator.serviceWorker.ready;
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
    checkSubscription,
    testPush,
    loading,
    testing,
    error,
    enabled,
  };
}
