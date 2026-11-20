import { disconnectSocket } from "../services/socket";

export function clearSession() {
  disconnectSocket();
  const sessionKeys = ["token", "role", "name", "email", "department", "adminLevel", "techId", "userId", "phone", "designation", "user", "techMasterId", "tech_complaints_cache"];
  for (const key of sessionKeys) {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  }
}
