import { io } from "socket.io-client";
import { apiBaseUrl } from "./apiBase";

let socket = null;
let connectedToken = null;

export function getSocket() {
  const token = sessionStorage.getItem("token");
  if (!token) return null;
  if (socket && connectedToken === token) return socket;
  disconnectSocket();
  connectedToken = token;
  const origin = apiBaseUrl.replace(/\/api\/?$/, "") || window.location.origin;
  socket = io(origin, {
    transports: ["websocket"],
    auth: { token },
    reconnectionAttempts: 5,
  });
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
  connectedToken = null;
}
