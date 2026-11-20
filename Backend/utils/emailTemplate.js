const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

const BRAND = {
  name: "KAIZEN",
  tagline: "Small Fixes, Better Campus.",
  product: "IIET Maintenance System",
  institution: "Indira Gandhi Institute of Engineering and Technology",
  teal: "#0B7F8C",
  aqua: "#27CFD2",
  green: "#5BE3A1",
  ink: "#152536",
  muted: "#617184",
  page: "#F2F6F8",
  border: "#E2EAF0",
};

const getLogoHtml = () => {
  const logoUrl = String(process.env.KAIZEN_LOGO_URL || "").trim();

  // For best email-client compatibility, set KAIZEN_LOGO_URL to a public HTTPS PNG.
  // The CSS tile fallback keeps the header branded if no image URL is configured.
  if (logoUrl && /^https:\/\/\S+$/i.test(logoUrl)) {
    return `<img src="${escapeHtml(logoUrl)}" width="48" height="48" alt="KAIZEN logo" style="display:block;width:48px;height:48px;border:0;border-radius:14px;" />`;
  }

  return `<div style="width:48px;height:48px;line-height:48px;text-align:center;border-radius:14px;background:#0B7F8C;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:25px;font-weight:800;">K</div>`;
};

const renderEmail = ({
  preheader = "",
  eyebrow = "IIET MAINTENANCE SYSTEM",
  title,
  introHtml = "",
  contentHtml = "",
  actionUrl = "",
  actionLabel = "",
  noteHtml = "",
}) => {
  const safePreheader = escapeHtml(preheader);
  const safeEyebrow = escapeHtml(eyebrow);
  const safeTitle = escapeHtml(title || BRAND.product);
  const safeActionLabel = escapeHtml(actionLabel);
  const safeActionUrl = String(actionUrl || "").trim();
  const actionHtml =
    safeActionUrl &&
    safeActionLabel &&
    /^https:\/\/\S+$/i.test(safeActionUrl)
      ? `<tr><td align="center" style="padding:8px 0 24px;"><a href="${escapeHtml(safeActionUrl)}" style="display:inline-block;padding:14px 24px;background:#0B7F8C;border:1px solid #0B7F8C;border-radius:9px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;text-decoration:none;">${safeActionLabel}</a></td></tr>`
      : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.page};font-family:Arial,Helvetica,sans-serif;color:${BRAND.ink};">
  <div style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden;mso-hide:all;">${safePreheader}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${BRAND.page};width:100%;">
    <tr><td align="center" style="padding:28px 12px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${BRAND.border};border-radius:16px;overflow:hidden;">
        <tr><td style="padding:24px 28px;background:#102A3A;border-bottom:4px solid ${BRAND.aqua};">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
            <tr>
              <td width="60" valign="middle">${getLogoHtml()}</td>
              <td valign="middle" style="padding-left:13px;">
                <div style="font-size:22px;line-height:1.2;font-weight:800;letter-spacing:1.8px;color:#ffffff;">${BRAND.name}</div>
                <div style="margin-top:5px;font-size:12px;line-height:1.4;color:#B9D7DE;">${BRAND.tagline}</div>
              </td>
            </tr>
          </table>
          <div style="padding-top:19px;font-size:11px;line-height:1.4;letter-spacing:1.2px;font-weight:700;color:#7FE4E3;">${safeEyebrow}</div>
          <div style="padding-top:5px;font-size:13px;line-height:1.5;color:#E5F0F3;">${BRAND.product}</div>
        </td></tr>
        <tr><td style="padding:30px 28px 12px;">
          <h1 style="margin:0 0 14px;font-size:25px;line-height:1.25;color:${BRAND.ink};font-weight:750;">${safeTitle}</h1>
          ${introHtml}
        </td></tr>
        <tr><td style="padding:0 28px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
            <tr><td>${contentHtml}</td></tr>
            ${actionHtml}
          </table>
          ${noteHtml ? `<div style="padding-top:6px;">${noteHtml}</div>` : ""}
        </td></tr>
        <tr><td style="padding:24px 28px 26px;">
          <div style="border-top:1px solid ${BRAND.border};padding-top:18px;font-size:12px;line-height:1.7;color:${BRAND.muted};">
            <strong style="color:${BRAND.ink};">${BRAND.name} · ${BRAND.product}</strong><br>
            ${BRAND.institution}<br>
            <span style="color:#8292A0;">This is an automated message. Please do not reply directly to this email.</span>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
};

module.exports = { BRAND, escapeHtml, renderEmail };
