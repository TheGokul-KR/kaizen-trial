import { Hammer, Wrench } from "lucide-react";
import { KaizenMarkSvg } from "./KaizenLogo";
import "./KaizenMotion.css";

export default function BrandLoader({ label = "Loading KAIZEN…", compact = false, still = false, showLabel = false }) {
  if (compact) {
    return <span className="kaizen-inline-tool" aria-hidden="true"><Wrench size={17} /></span>;
  }

  if (still) {
    return (
      <div className="kaizen-loading kaizen-loading-still" role="status" aria-label={label}>
        <img src="/campus-icon.svg" width={76} height={76} alt="" />
        {showLabel && <p>{label}</p>}
      </div>
    );
  }

  return (
    <div className="kaizen-loading" role="status">
      <div className="kaizen-loader" aria-hidden="true">
        <KaizenMarkSvg size={54} decorative />
        <span className="kaizen-loader-ring">
          <Wrench className="kaizen-loader-wrench" size={20} />
          <Hammer className="kaizen-loader-hammer" size={20} />
          <span className="kaizen-loader-driver"><span className="kaizen-driver" /></span>
        </span>
      </div>
      <p>{label}</p>
    </div>
  );
}
