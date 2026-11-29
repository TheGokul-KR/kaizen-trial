import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Hammer, Settings, Wrench } from "lucide-react";
import { KaizenMarkSvg, TAGLINE } from "./KaizenLogo";
import "./KaizenIntro.css";

const seenKey = "kaizen_intro_seen";

function shouldShowIntro() {
  try {
    return sessionStorage.getItem(seenKey) !== "1";
  } catch {
    return true;
  }
}

export default function KaizenIntro() {
  const dialog = useRef(null);
  const [visible, setVisible] = useState(shouldShowIntro);
  const [leaving, setLeaving] = useState(false);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;

    element.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;

    // Dismiss even if the browser suspends or disables CSS animations.
    const timeout = setTimeout(() => setVisible(false), leaving ? 200 : 2350);
    return () => clearTimeout(timeout);
  }, [visible, leaving]);

  function skip() {
    setLeaving(true);
  }

  function handleAnimationEnd(event) {
    if (event.target === event.currentTarget) setVisible(false);
  }

  useEffect(() => {
    if (visible) return;
    try {
      sessionStorage.setItem(seenKey, "1");
    } catch {
      // The intro still closes when browser storage is unavailable.
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <dialog
      ref={dialog}
      className="kaizen-intro"
      aria-label="Kaizen intro"
      data-leaving={leaving ? "" : undefined}
      onAnimationEnd={handleAnimationEnd}
      onCancel={(event) => {
        event.preventDefault();
        skip();
      }}
    >
      <button type="button" className="kaizen-intro-skip" onClick={skip} aria-label="Skip intro">
        Skip
      </button>

      <div className="kaizen-intro-stage" aria-hidden="true">
        <span className="kaizen-intro-orbit" />
        <span className="kaizen-intro-tool kaizen-tool-wrench"><Wrench size={23} /></span>
        <span className="kaizen-intro-tool kaizen-tool-driver"><span className="kaizen-driver" /></span>
        <span className="kaizen-intro-tool kaizen-tool-hammer"><Hammer size={23} /></span>
        <span className="kaizen-intro-tool kaizen-tool-gear"><Settings size={23} /></span>
        <div className="kaizen-intro-mark">
          <KaizenMarkSvg size={108} variant="plain" decorative />
        </div>
      </div>

      <div className="kaizen-intro-wordmark" aria-hidden="true">KAIZEN</div>
      <p className="kaizen-intro-tagline">{TAGLINE}</p>
    </dialog>
  );
}
