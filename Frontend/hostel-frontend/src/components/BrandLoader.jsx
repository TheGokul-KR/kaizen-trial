import { Hammer, Wrench } from "lucide-react";
import { KaizenMarkSvg } from "./KaizenLogo";
import "./KaizenMotion.css";

export default function BrandLoader({ label = "Loading KAIZEN…", compact = false }) {
  if (compact) {
    return <span className="kaizen-inline-tool" aria-hidden="true"><Wrench size={17} /></span>;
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
