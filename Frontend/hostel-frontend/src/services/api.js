import axios from "axios";

import { apiBaseUrl } from "./apiBase";
import { clearSession } from "../utils/clearSession";
import { persistAndroidSession } from "./androidSession";

const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 30000,
  withCredentials: true,
});

/* =========================================================
   REQUEST INTERCEPTOR
========================================================= */

api.interceptors.request.use(
  (config) => {
    if (!["get", "head", "options"].includes(config.method)) {
      config.headers.set("X-Kaizen-Request", "1");
    }

    // Allow Axios to set the correct multipart boundary.
    if (config.data instanceof FormData) {
      delete config.headers?.["Content-Type"];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

/* =========================================================
   RESPONSE INTERCEPTOR
========================================================= */

const sessionCookieUpdates = new Set(["/auth/login", "/auth/logout", "/auth/change-password"]);

api.interceptors.response.use(
  async (response) => {
    if (sessionCookieUpdates.has(response.config.url)) await persistAndroidSession();
    return response;
  },

  (error) => {
    if (!error.response) {
      console.error("NETWORK ERROR:", error.message);

      if (error.code === "ECONNABORTED") {
        console.error(
          "Request timeout — backend took too long to respond."
        );
      }

      return Promise.reject(error);
    }

    const status = error.response.status;

    if (status >= 500) console.error("KAIZEN API error:", status);

    /* =====================================================
       AUTHENTICATION FAILURE
    ===================================================== */

    const url = error.config?.url;
    if (status === 401 && (!url?.startsWith("/auth/") || url === "/auth/change-password")) {
      clearSession();
      if (window.location.pathname !== "/login") window.location.replace("/login");
    }

    if ([502, 503, 504].includes(status)) {
      console.error(
        "Backend unavailable or temporarily starting."
      );
    }

    return Promise.reject(error);
  }
);

export default api;
