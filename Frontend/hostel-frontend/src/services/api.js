import axios from "axios";

import { apiBaseUrl } from "./apiBase";
import { clearSession } from "../utils/clearSession";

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
    const token = sessionStorage.getItem("token");

    // Authentication endpoints do not need the JWT.
    // Protected API requests receive it automatically.
    if (token && (!config.url?.startsWith("/auth/") || ["/auth/logout", "/auth/change-password"].includes(config.url))) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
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

api.interceptors.response.use(
  (response) => response,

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

    console.error(
      `API ERROR ${status}:`,
      error.response.data
    );

    /* =====================================================
       AUTHENTICATION FAILURE
    ===================================================== */

    const url = error.config?.url;
    if (status === 401 && (!url?.startsWith("/auth/") || url === "/auth/change-password")) {
      clearSession();
      if (window.location.pathname !== "/login") window.location.href = "/login";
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