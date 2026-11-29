import { io } from "socket.io-client";
import { apiBaseUrl } from "./apiBase";

let socket = null;

export function getSocket() {
  if (!sessionStorage.getItem("userId")) return null;
  if (socket) return socket;
  const origin = apiBaseUrl.replace(/\/api\/?$/, "") || window.location.origin;
  socket = io(origin, {
    transports: ["websocket"],
    withCredentials: true,
    reconnectionAttempts: 5,
  });
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
