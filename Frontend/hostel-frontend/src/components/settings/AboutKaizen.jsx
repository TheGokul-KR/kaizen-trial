import { Bell, ClipboardList, Info, ShieldCheck, Wrench } from "lucide-react";
import KaizenLogo from "../KaizenLogo";
import ProjectCredits from "../ProjectCredits";
import { CopyAction, SectionHeader } from "./settingsKit";

const features = [
  [ClipboardList, "Maintenance tracking", "Follow each ticket from the first report to final closure."],
  [Wrench, "Work coordination", "Department heads, administrators and technicians share the repair workflow."],
  [Bell, "Status updates", "See ticket progress and get alerts where supported."],
  [ShieldCheck, "Role-based access", "Dashboard actions follow your role and assigned permissions."],
];
const launcherVersion = navigator.userAgent.match(/\bKaizenAndroid\/(\d+(?:\.\d+)*)/)?.[1];

export default function AboutKaizen() {
  return (
    <>
      <SectionHeader icon={Info} title="About KAIZEN" description="Campus maintenance for IIET." />
      <div className="ks-about-brand">
        <KaizenLogo tone="light" size={44} withText tagline className="ks-brand" />
        <p>Department heads report issues, administrators assign the work, and technicians submit repairs for review.</p>
      </div>
      <ProjectCredits variant="about" heading="h3" />
      {launcherVersion && (
        <div className="ks-block ks-rows">
          <div className="ks-row">
            <div className="ks-row-body">
              <h3>Android launcher version</h3>
              <p>{launcherVersion}</p>
            </div>
            <CopyAction value={launcherVersion} label="Copy version" />
          </div>
        </div>
      )}
      <div className="ks-block">
        <h3>What KAIZEN does</h3>
        <ul className="ks-rows">
          {features.map(([Icon, title, description]) => (
            <li key={title} className="ks-row ks-check-row">
              <span className="ks-icon"><Icon size={18} aria-hidden="true" /></span>
              <div className="ks-row-body"><h4>{title}</h4><p>{description}</p></div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
