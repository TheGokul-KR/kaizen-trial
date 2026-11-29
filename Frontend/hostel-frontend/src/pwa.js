/* KAIZEN PWA setup */

function ensureLink(rel, href) {
  if (document.querySelector(`link[rel="${rel}"]`)) return;

  const link = document.createElement("link");
  link.rel = rel;
  link.href = href;
  document.head.appendChild(link);
}

function ensureMeta(name, content) {
  if (document.querySelector(`meta[name="${name}"]`)) return;

  const meta = document.createElement("meta");
  meta.name = name;
  meta.content = content;
  document.head.appendChild(meta);
}

ensureLink("manifest", "/manifest.json");
ensureMeta("theme-color", "#092f25");
ensureMeta("mobile-web-app-capable", "yes");
ensureMeta("apple-mobile-web-app-capable", "yes");

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register(
        "/service-worker.js"
      );

      console.log(
        "KAIZEN PWA service worker registered:",
        registration.scope
      );

let refreshing = false;
let updateRequested = false;

      // Reload once when the user-approved update takes control.
navigator.serviceWorker.addEventListener("controllerchange", () => {
  // Reload only after the user explicitly clicks "Refresh now".
  if (!updateRequested || refreshing) return;

  refreshing = true;
  window.location.reload();
});
      // Show the update prompt only when an existing installation
      // has a newer service worker waiting.
      function showUpdatePrompt() {
        if (!registration.waiting || !navigator.serviceWorker.controller) {
          return;
        }

        if (document.getElementById("kaizen-update-banner")) return;

        const banner = document.createElement("div");
        banner.id = "kaizen-update-banner";

        Object.assign(banner.style, {
          position: "fixed",
          bottom: "20px",
          left: "50%",
          transform: "translateX(-50%)",
          width: "calc(100% - 32px)",
          maxWidth: "460px",
          padding: "16px",
          background: "#ffffff",
          color: "#1f2937",
          border: "1px solid #d1d5db",
          borderRadius: "12px",
          boxShadow: "0 8px 30px rgba(0,0,0,0.18)",
          zIndex: "99999",
          fontFamily: "system-ui, sans-serif",
          boxSizing: "border-box",
        });

        const message = document.createElement("div");
        message.textContent = "A new version of KAIZEN is ready.";
        Object.assign(message.style, {
          fontWeight: "600",
          marginBottom: "12px",
        });

        const buttons = document.createElement("div");
        Object.assign(buttons.style, {
          display: "flex",
          gap: "10px",
          justifyContent: "flex-end",
          flexWrap: "wrap",
        });

        const laterButton = document.createElement("button");
        laterButton.textContent = "Later";

        Object.assign(laterButton.style, {
          padding: "9px 14px",
          border: "1px solid #d1d5db",
          borderRadius: "8px",
          background: "#ffffff",
          color: "#374151",
          cursor: "pointer",
        });

        laterButton.addEventListener("click", () => {
          banner.remove();
        });

        const updateButton = document.createElement("button");
        updateButton.textContent = "Refresh now";

        Object.assign(updateButton.style, {
          padding: "9px 14px",
          border: "none",
          borderRadius: "8px",
          background: "#0B7F8C",
          color: "#ffffff",
          fontWeight: "600",
          cursor: "pointer",
        });

updateButton.addEventListener("click", () => {
  if (!registration.waiting) {
    registration.update().catch((error) => {
      console.warn("KAIZEN update check failed:", error);
    });

    updateButton.textContent = "Checking for update…";
    return;
  }

  updateRequested = true;
  updateButton.disabled = true;
  updateButton.textContent = "Updating…";

  registration.waiting.postMessage({
    type: "SKIP_WAITING",
  });
});

        buttons.append(laterButton, updateButton);
        banner.append(message, buttons);
        document.body.appendChild(banner);
      }

      // Detect an update that is already waiting.
      showUpdatePrompt();

      // Detect a newly downloaded service worker.
      registration.addEventListener("updatefound", () => {
        const newWorker = registration.installing;

        if (!newWorker) return;

        newWorker.addEventListener("statechange", () => {
          if (
            newWorker.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            showUpdatePrompt();
          }
        });
      });

      // Check periodically for a newer version while the app is open.
      const checkForUpdates = () => {
        if (navigator.onLine && document.visibilityState === "visible") {
          registration.update().catch((error) => {
            console.warn("KAIZEN update check failed:", error);
          });
        }
      };

      window.setInterval(checkForUpdates, 60 * 60 * 1000);

      window.addEventListener("online", checkForUpdates);

      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          checkForUpdates();
        }
      });
    } catch (error) {
      console.error(
        "KAIZEN PWA service worker registration failed:",
        error
      );
    }
  });
}
