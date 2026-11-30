import { BadgeCheck, Briefcase, Building2, Mail, Phone, UserRound, Wrench } from "lucide-react";
import { CopyAction, SectionHeader, SettingNote, getInitials } from "./settingsKit";

export default function AccountSettings({ user, details, role }) {
  const fields = [
    { icon: Mail, label: "Email", value: user.email, copy: "Copy email" },
    { icon: Building2, label: "Department", value: user.department },
    { icon: Phone, label: "Phone", value: user.phone },
  ];

  if (role === "admin") {
    fields.push({ icon: BadgeCheck, label: "Administrator level", value: user.adminLevel });
    if (user.designation) fields.push({ icon: Briefcase, label: "Designation", value: user.designation });
  }
  if (role === "technician") {
    fields.push({ icon: Wrench, label: "Technician ID", value: user.techId, copy: "Copy ID" });
  }

  return (
    <>
      <SectionHeader icon={UserRound} title="Account" description="Profile details and access linked to your sign-in." />
      <div className="ks-detail-profile">
        <span className="ks-avatar" aria-hidden="true">{getInitials(user.name)}</span>
        <div className="min-w-0">
          <h3>{user.name}</h3>
          <p>{details.title}</p>
        </div>
      </div>
      <ul className="ks-rows">
        {fields.map(({ icon: Icon, label, value, copy }) => (
          <li className="ks-row ks-detail-row" key={label}>
            <dl className="ks-row-body">
              <dt><Icon size={17} aria-hidden="true" /> {label}</dt>
              <dd>{value || <span className="ks-muted">Not provided</span>}</dd>
            </dl>
            {copy && value && <CopyAction value={value} label={copy} />}
          </li>
        ))}
      </ul>
      <SettingNote>Contact your IIET administrator to correct your profile details.</SettingNote>
    </>
  );
}
