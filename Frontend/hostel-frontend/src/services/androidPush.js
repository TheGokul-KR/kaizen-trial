import api from "./api";

let serial = 0;
let observedBridge;
const requests = new Map();

function callNative(action, owner = "", binding = "") {
  const bridge = window.KaizenPush;
  if (!bridge) return Promise.resolve({ status: "unavailable" });
  if (bridge !== observedBridge) {
    observedBridge = bridge;
    bridge.onmessage = ({ data }) => {
      try {
        const reply = JSON.parse(data);
        requests.get(reply.id)?.(reply);
      } catch {
        // Ignore malformed replies.
      }
    };
  }
  const id = String(++serial);
  return new Promise(resolve => {
    const timer = window.setTimeout(() => finish({ status: "error" }), action === "enable" ? 60_000 : 12_000);
    function finish(result) {
      window.clearTimeout(timer);
      requests.delete(id);
      resolve(result);
    }
    requests.set(id, finish);
    try {
      bridge.postMessage(JSON.stringify({ id, action, owner, binding }));
    } catch {
      finish({ status: "error" });
    }
  });
}

const currentOwner = () => sessionStorage.getItem("userId") || "";
const save = (binding, token) => api.put("/push/android", { binding, token }, { timeout: 7000 });
const erase = binding => api.delete("/push/android", { data: { binding }, timeout: 7000 });

export async function getAndroidPushStatus() {
  const owner = currentOwner();
  if (!owner) return "unavailable";
  const local = await callNative("status", owner);
  if (local.status === "unavailable" || local.status === "error") return local.status;
  const { data } = await api.get("/push/android", { timeout: 7000 });
  return data.available ? local.status : "unavailable";
}

export async function enableAndroidPush() {
  const owner = currentOwner();
  const prepared = await callNative("enable", owner);
  if (prepared.status !== "ready" || currentOwner() !== owner) return prepared.status;
  const binding = prepared.binding || crypto.randomUUID();
  await save(binding, prepared.token);
  if (currentOwner() !== owner) return "off";
  const confirmed = await callNative("confirm", owner, binding);
  return confirmed.status;
}

export async function disableAndroidPush({ signedOut = false } = {}) {
  const stopped = await callNative("disable");
  if (!signedOut && stopped.status === "off" && stopped.binding) {
    // Android stops displaying this binding as soon as it is cleared.
    void erase(stopped.binding).catch(() => {});
  }
  return stopped.status;
}

export async function syncAndroidPush(owner) {
  if (!window.KaizenPush || !owner || currentOwner() !== owner) return;
  const existing = await callNative("refresh", owner);
  if (currentOwner() === owner && existing.status === "ready" && existing.binding) {
    await save(existing.binding, existing.token);
  }
}
