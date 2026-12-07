export const isAndroidApp = /\bKaizenAndroid\//.test(navigator.userAgent);

const welcomeKey = "kaizen:android-welcome-complete";

export function androidWelcomeComplete() {
  try {
    return isAndroidApp && localStorage.getItem(welcomeKey) === "1";
  } catch {
    return false;
  }
}

export function completeAndroidWelcome() {
  if (!isAndroidApp) return;
  try {
    localStorage.setItem(welcomeKey, "1");
  } catch {
    // The Welcome button still works if storage is unavailable.
  }
}
