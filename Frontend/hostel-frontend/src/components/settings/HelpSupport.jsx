import { Check, ChevronDown, CircleHelp, Mail } from "lucide-react";
import { CopyAction, SectionHeader } from "./settingsKit";

const STAGES = ["Reported", "Verified", "Assigned", "In progress", "Resolved", "Closed"];
const FAQ = [
  ["How do I change my password?", "Open Security in Settings. Enter your current password and confirm the new one."],
  ["What should I do if a ticket is stuck?", "Check the ticket’s current stage, then contact your IIET administrator with the ticket reference."],
  ["How do I correct my account details?", "Ask your IIET administrator to update your name, department or contact information."],
  ["Why am I missing ticket alerts?", "In a supported browser, open Notifications and check that alerts are on. The Android app shows live updates while open."],
  ["How do I remove my email from the sign-in screen?", "Open This device, then choose Forget email."],
];
const SUPPORT_EMAIL = "thegokul.pc@gmail.com";

export default function HelpSupport({ details }) {
  return (
    <>
      <SectionHeader icon={CircleHelp} title="Help & Support" description="Get help with tickets, your account, and KAIZEN." />
      <div className="ks-block">
        <h3>Ticket stages</h3>
        <ol className="ks-stages">
          {STAGES.map((stage, index) => (
            <li key={stage} data-owned={details.stages.includes(index)}>
              <span className="ks-stage-number" aria-hidden="true">{index + 1}</span>
              <div>{stage}{details.stages.includes(index) && <small>Your step</small>}</div>
            </li>
          ))}
        </ol>
      </div>
      <div className="ks-block">
        <h3>What you do in KAIZEN</h3>
        <ul className="ks-rows">
          {details.responsibilities.map(([title, description]) => (
            <li className="ks-row ks-check-row" key={title}>
              <Check size={17} aria-hidden="true" />
              <div className="ks-row-body"><h4>{title}</h4><p>{description}</p></div>
            </li>
          ))}
        </ul>
      </div>
      <div className="ks-block">
        <h3>Common questions</h3>
        <div className="ks-rows">
          {FAQ.map(([question, answer]) => (
            <details className="ks-faq" key={question}>
              <summary>{question}<ChevronDown size={17} aria-hidden="true" /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
      <div className="ks-block">
        <h3>Contact support</h3>
        <div className="ks-row ks-contact">
          <div className="ks-row-body">
            <a href={"mailto:" + SUPPORT_EMAIL}><Mail size={16} aria-hidden="true" /> {SUPPORT_EMAIL}</a>
            <p>Include the ticket reference if your question is about a repair.</p>
          </div>
          <CopyAction value={SUPPORT_EMAIL} label="Copy support email" />
        </div>
      </div>
    </>
  );
}
