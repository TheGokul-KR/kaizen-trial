let saving;

export function persistAndroidSession() {
  const bridge = window.KaizenSession;
  if (!bridge) return;
  if (saving) return saving;

  saving = new Promise(resolve => {
    const finish = () => {
      window.clearTimeout(timeout);
      bridge.onmessage = null;
      resolve();
    };
    const timeout = window.setTimeout(finish, 1500);
    bridge.onmessage = event => {
      if (event.data === "saved") finish();
    };
    try {
      bridge.postMessage("persist");
    } catch {
      finish();
    }
  }).finally(() => { saving = undefined; });
  return saving;
}
