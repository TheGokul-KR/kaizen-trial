const useSameOrigin = import.meta.env.PROD || import.meta.env.MODE === "trial";

export const apiBaseUrl = useSameOrigin
  ? "/api"
  : (import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api").replace(/\/+$/, "");
