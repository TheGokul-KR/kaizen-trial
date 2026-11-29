import { ArrowUpRight, Check, ClipboardCheck, ClipboardPlus, CornerUpLeft, LockKeyhole, Send, ShieldCheck, UserCheck, Wrench } from "lucide-react";
import { toast } from "react-toastify";
import { KaizenMarkSvg } from "./KaizenLogo";
import "./KaizenMotion.css";

const feedback = {
  entered: [KaizenMarkSvg, "You’re signed in"],
  reported: [ClipboardPlus, "Complaint submitted", "Your maintenance ticket is in the system."],
  edited: [ClipboardCheck, "Ticket updated"],
  forwarded: [Send, "Verification complete", "The ticket was forwarded to administration."],
  verified: [ShieldCheck, "Ticket verified", "It’s ready for technician assignment."],
  assigned: [UserCheck, "Technician assigned"],
  started: [Wrench, "Work started", "The expected repair time was recorded."],
  submitted: [Send, "Repair submitted", "The HOD will review the resolution."],
  resolved: [ClipboardCheck, "Repair approved", "The ticket is marked complete."],
  returned: [CornerUpLeft, "Ticket returned"],
  rework: [CornerUpLeft, "Rework requested", "The technician can revise the repair."],
  closed: [LockKeyhole, "Ticket closed"],
  reopened: [ArrowUpRight, "Ticket reopened", "It’s back in active work."],
};

export function showTicketFeedback(action, detail) {
  const [Icon, title, description] = feedback[action];
  toast.success(
    <div className="kaizen-feedback" data-action={action}>
      <span className="kaizen-feedback-mark" aria-hidden="true">
        <Icon size={22} />
        {action !== "entered" && <Check size={11} className="kaizen-feedback-check" />}
      </span>
      <span className="min-w-0">
        <strong>{title}</strong>
        {(detail || description) && <span className="kaizen-feedback-detail">{detail || description}</span>}
      </span>
    </div>,
    {
      className: "kaizen-action-toast",
      icon: false,
      hideProgressBar: true,
      closeOnClick: false,
      role: "status",
      autoClose: action === "entered" ? 2300 : 4200,
    },
  );
}
