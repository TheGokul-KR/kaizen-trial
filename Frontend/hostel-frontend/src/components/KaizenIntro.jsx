import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Hammer, Pencil, Settings, Wrench } from "lucide-react";
import { KaizenMarkSvg } from "./KaizenLogo";
import "./KaizenIntro.css";

const seenKey = "kaizen_intro_seen";
const tools = [Wrench, Hammer, Settings, Pencil];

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
        <div className="kaizen-intro-orbit">
          {tools.map((Icon, index) => (
            <span key={index} className="kaizen-intro-tool" style={{ "--angle": `${index * 90}deg` }}>
              <Icon size={24} strokeWidth={1.8} />
            </span>
          ))}
        </div>
        <div className="kaizen-intro-mark">
          <KaizenMarkSvg size={132} decorative />
        </div>
      </div>

      <div className="kaizen-intro-wordmark" aria-hidden="true">KAIZEN</div>
      <div className="kaizen-intro-line" aria-hidden="true" />
      <p className="kaizen-intro-tagline">
        Small fixes. <span>Lasting change.</span>
      </p>
    </dialog>
  );
}
