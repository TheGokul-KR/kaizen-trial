(() => {
  const nativeIntro = /\bKaizenLocalIntro\/1\b/.test(navigator.userAgent);
  if (nativeIntro) document.documentElement.classList.add("kaizen-native-intro");

  const styles = document.querySelectorAll("link[data-kaizen-style]");
  if (styles.length) {
    // Download the app styles in parallel without blocking the intro’s first paint.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      styles.forEach(style => { style.media = "all"; });
    }));
  }

  const intro = document.getElementById("kaizen-startup-intro");
  const seenKey = "kaizen_intro_seen";
  if (!intro?.showModal || nativeIntro) return;
  try {
    if (sessionStorage.getItem(seenKey) === "1") return;
  } catch {
    // Some browsers disable storage.
  }

  const previousOverflow = document.body.style.overflow;
  intro.showModal();
  document.body.style.overflow = "hidden";
  let timer = setTimeout(dismiss, 2350);

  function dismiss() {
    clearTimeout(timer);
    intro.close();
    intro.remove();
    document.body.style.overflow = previousOverflow;
    try {
      sessionStorage.setItem(seenKey, "1");
    } catch {
      // Closing the intro does not depend on storage.
    }
  }

  function skip(event) {
    event.preventDefault();
    if (intro.hasAttribute("data-leaving")) return;
    intro.setAttribute("data-leaving", "");
    clearTimeout(timer);
    timer = setTimeout(dismiss, 200);
  }

  intro.querySelector("button").addEventListener("click", skip);
  intro.addEventListener("cancel", skip);
  intro.addEventListener("animationend", event => {
    if (event.target === intro) dismiss();
  });
})();
