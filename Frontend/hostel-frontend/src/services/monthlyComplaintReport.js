import api from "./api";

const indiaTime = "Asia/Kolkata";
const monthFormat = new Intl.DateTimeFormat("en-IN", { timeZone: indiaTime, month: "long", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: indiaTime, dateStyle: "medium", timeStyle: "medium",
});

const escape = value => String(value ?? "—").replace(/[&<>"']/g, character =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character]);

const time = value => value ? timeFormat.format(new Date(value)) : "—";

export function lastCompletedMonth() {
  const indiaNow = new Date(Date.now() + (5 * 60 + 30) * 60_000);
  return new Date(Date.UTC(indiaNow.getUTCFullYear(), indiaNow.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
}

export function reportMonthLabel(month) {
  return monthFormat.format(new Date(month + "-01T00:00:00Z"));
}

function ticketSection(ticket) {
  const location = ticket.location || {};
  const place = [location.floor && "Floor " + location.floor, location.area, location.roomName,
    location.roomNumber && "Room " + location.roomNumber, location.locationRemarks].filter(Boolean).join(" · ");
  const details = {
    "Report group": ticket.newComplaint ? "Filed this month" : "Carried over from an earlier month",
    "Reported at": time(ticket.createdAt),
    "Reported by": ticket.reportedBy,
    "Department and location": [ticket.department, place].filter(Boolean).join(" · "),
    "Issue": [ticket.category, ticket.issueType, ticket.priority].filter(Boolean).join(" · "),
    "Current status and technician": [ticket.status, ticket.technician].filter(Boolean).join(" · "),
    "Current repair summary": ticket.resolution,
    "Evidence on record": ticket.attachmentCount + " complaint file(s), " + ticket.repairAttachmentCount + " repair file(s)",
  };
  const fields = Object.entries(details).map(([label, value]) =>
    `<div><dt>${escape(label)}</dt><dd>${escape(value || "—")}</dd></div>`).join("");
  const dates = ticket.dates.map(({ label, date }) => `<li>${escape(label)} · ${escape(time(date))}</li>`).join("");
  const assignments = ticket.assignmentHistory.map(({ technicianName, assignedByName, assignedAt, unassignedAt, reason }) =>
    `<li>${escape(technicianName || "Technician unspecified")} · ${escape(time(assignedAt))}${assignedByName ? ` · Assigned by ${escape(assignedByName)}` : ""}${unassignedAt ? ` · Ended ${escape(time(unassignedAt))}` : ""}${reason ? `<p>${escape(reason)}</p>` : ""}</li>`).join("");
  const timeline = ticket.timeline.map(({ action, description, performedByName, performedByRole, createdAt }) =>
    `<li><strong>${escape(action?.replaceAll("_", " ").toLowerCase() || "Update")}</strong> · <time>${escape(time(createdAt))}</time>${performedByName || performedByRole ? ` · ${escape([performedByName, performedByRole].filter(Boolean).join(" / "))}` : ""}${description ? `<p>${escape(description)}</p>` : ""}</li>`).join("");
  return `<article>
    <h2>${escape(ticket.ticketNumber || "#" + ticket._id.slice(-8).toUpperCase())} · ${escape(ticket.title || "Untitled complaint")}</h2>
    <dl>${fields}</dl>
    <h3>Complaint description</h3><p>${escape(ticket.complaintText || "No description recorded.")}</p>
    ${dates ? `<h3>Recorded dates</h3><ul>${dates}</ul>` : ""}
    ${assignments ? `<h3>Assignment history</h3><ul>${assignments}</ul>` : ""}
    <h3>Timeline through month end</h3>
    ${timeline ? `<ol>${timeline}</ol>` : "<p>No timestamped events recorded for this period.</p>"}
  </article>`;
}

function printDocument(month, generatedAt, tickets, count, part, totalParts) {
  const title = "KAIZEN Monthly Maintenance Report · " + reportMonthLabel(month);
  const partLabel = totalParts > 1 ? ` · Part ${part} of ${totalParts}` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escape(title + partLabel)}</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    * { box-sizing: border-box }
    body { font: 12px/1.5 system-ui, sans-serif; max-width: 1080px; margin: 20px auto; padding: 0 14px; color: #122d2a }
    header { border-bottom: 2px solid #176557; padding-bottom: 12px; margin-bottom: 16px }
    h1 { margin: 0 0 8px; font-size: 23px }
    article { border-top: 1px solid #b6d2cb; padding: 10px 0 16px; overflow-wrap: anywhere }
    h2, h3 { break-after: avoid; margin: 8px 0 5px }
    dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 20px }
    dl div, li { break-inside: avoid }
    dt { font-weight: 700 } dd { margin: 0 }
    p { white-space: pre-wrap; margin: 4px 0 }
    li { margin-bottom: 4px }
    ol strong { text-transform: capitalize }
    @media print { body { margin: 0; padding: 0 } }
  </style></head><body>
    <header><h1>${escape(title + partLabel)}</h1>
    <p>${count} complaint(s) total · Prepared ${escape(time(generatedAt))} IST</p>
    <p>Includes complaints filed this month and earlier complaints that were open at the start of the month or had activity during it. Dates are shown in IST. Descriptions, evidence counts, and fields marked “Current” reflect the records when the report was prepared.</p></header>
    ${tickets.join("") || "<p>No complaints matched this month.</p>"}
  </body></html>`;
}

export async function prepareMonthlyReport(month, { splitForAndroid = false, signal } = {}) {
  const tickets = [];
  let generatedAt;
  let after;
  do {
    const { data } = await api.get("/complaints/admin/reports/monthly", { params: { month, after }, signal });
    generatedAt ??= data.generatedAt;
    tickets.push(...data.tickets);
    after = data.next;
  } while (after);

  const groups = [[]];
  let size = 0;
  for (const ticket of tickets) {
    const section = ticketSection(ticket);
    if (splitForAndroid && section.length > 1_800_000) {
      throw new Error("A complaint’s full history is too large for Android printing. Open this report on a computer.");
    }
    if (splitForAndroid && size + section.length > 1_800_000) {
      groups.push([]);
      size = 0;
    }
    groups.at(-1).push(section);
    size += section.length;
  }
  return groups.map((group, index) => printDocument(month, generatedAt, group, tickets.length, index + 1, groups.length));
}
