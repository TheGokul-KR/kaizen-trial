const { GoogleAuth } = require("google-auth-library");

const ticketRoutes = {
  HOD: "/hod/tickets/",
  Admin: "/admin/complaints/",
  Technician: "/technician/complaint/",
};
const homeRoutes = { HOD: "/hod", Admin: "/admin", ManagementAdmin: "/management", Technician: "/technician" };

function androidPushAvailable() {
  return /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(process.env.KAIZEN_FCM_PROJECT_ID || "") &&
    Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS);
}

let auth;
async function sendAndroidPush(subscription, payload) {
  const project = process.env.KAIZEN_FCM_PROJECT_ID;
  auth ||= new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/firebase.messaging"] });
  const ticketId = payload.data?.url?.match(/\/([a-f0-9]{24})$/i)?.[1];
  const route = ticketRoutes[subscription.role];
  const path = route && ticketId ? route + ticketId : homeRoutes[subscription.role] || "/login";
  const lifetime = Math.min(3600, Math.floor((subscription.sessionExpiresAt - Date.now()) / 1000));
  if (lifetime <= 0) return "expired";

  try {
    await auth.request({
      method: "POST",
      url: `https://fcm.googleapis.com/v1/projects/${project}/messages:send`,
      timeout: 6000,
      retry: false,
      data: { message: {
        token: subscription.androidToken,
        android: { priority: "HIGH", ttl: `${lifetime}s` },
        data: { binding: subscription.endpoint.slice("android:".length), path },
      } },
    });
    return "sent";
  } catch (error) {
    if (error.response?.data?.error?.details?.some(detail => detail.errorCode === "UNREGISTERED")) {
      return "unregistered";
    }
    throw error;
  }
}

module.exports = { androidPushAvailable, sendAndroidPush };
