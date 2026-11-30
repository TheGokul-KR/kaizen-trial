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
  tagline: "Small fixes. Better campus.",
  product: "IIET Maintenance System",
  institution: "Indira Gandhi Institute of Engineering and Technology",
  forest: "#092F25",
  green: "#226045",
  lime: "#D9F876",
  cream: "#F6F8EF",
  ink: "#153C2E",
  muted: "#486357",
  border: "#DCE7DD",
};

const parseWebUrl = (value) => {
  const url = URL.parse(String(value || "").trim());
  if (!url || url.username || url.password) return null;
  if (url.protocol === "https:") return url;
  if (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    return url;
  }
  return null;
};

const getSiteUrl = () =>
  parseWebUrl(process.env.FRONTEND_URL || process.env.CLIENT_URL || "http://localhost:5173");

const getLogoHtml = () => {
  const site = getSiteUrl();
  const campusLogo = site?.protocol === "https:" ? new URL("/icons/campus-192.png", site) : null;
  const logo = parseWebUrl(process.env.KAIZEN_LOGO_URL);
  const source = logo?.protocol === "https:" ? logo : campusLogo;
  return source
    ? `<td valign="middle" width="58"><img src="${escapeHtml(source.href)}" width="44" height="44" alt="" style="display:block;width:44px;height:44px;border:0;border-radius:11px;" /></td>`
    : "";
};

const renderParagraph = (text) =>
  `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:${BRAND.muted};">${escapeHtml(text)}</p>`;

const renderDetails = (details) => {
  const rows = details.filter(([, value]) => value != null && value !== "").map(([label, value]) =>
    `<tr><td style="padding:7px 0;font-size:14px;line-height:1.45;word-break:break-word;">
      <strong style="color:${BRAND.muted};">${escapeHtml(label)}</strong><br>
      <span style="color:${BRAND.ink};">${escapeHtml(value)}</span>
    </td></tr>`
  );
  if (rows.length === 0) return "";

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 20px;background:${BRAND.cream};border:1px solid ${BRAND.border};border-radius:12px;">
    <tr><td style="padding:10px 16px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">${rows.join("")}</table>
    </td></tr>
  </table>`;
};

const renderEmail = ({
  preheader = "",
  eyebrow = BRAND.product,
  title,
  introHtml = "",
  contentHtml = "",
  actionUrl,
  actionLabel,
  noteHtml = "",
}) => {
  const safeTitle = escapeHtml(title || BRAND.product);
  const link = parseWebUrl(actionUrl);
  const actionHtml = link && actionLabel
    ? `<tr><td style="padding:1px 24px 20px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td bgcolor="${BRAND.green}" style="border-radius:9px;">
          <a href="${escapeHtml(link.href)}" style="display:inline-block;padding:13px 20px;border:1px solid ${BRAND.green};border-radius:9px;color:#ffffff;font-size:15px;line-height:1.4;font-weight:700;text-decoration:none;">${escapeHtml(actionLabel)}</a>
        </td>
      </tr></table>
    </td></tr>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.cream};font-family:Arial,Helvetica,sans-serif;color:${BRAND.ink};">
  <div style="display:none;visibility:hidden;opacity:0;height:0;width:0;overflow:hidden;mso-hide:all;">${escapeHtml(preheader)}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${BRAND.cream}">
    <tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#ffffff" style="width:100%;max-width:560px;border:1px solid ${BRAND.border};border-radius:14px;overflow:hidden;">
        <tr><td bgcolor="${BRAND.forest}" style="padding:18px 24px;border-bottom:3px solid ${BRAND.lime};">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            ${getLogoHtml()}
            <td valign="middle">
              <div style="font-size:21px;line-height:1.2;font-weight:800;letter-spacing:2.2px;color:#fafbf5;">${BRAND.name}</div>
              <div style="margin-top:4px;font-size:12px;line-height:1.4;color:#cde4d4;">${BRAND.tagline}</div>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:24px 24px 0;">
          <div style="margin:0 0 8px;font-size:11px;line-height:1.45;letter-spacing:1.5px;text-transform:uppercase;font-weight:700;color:${BRAND.green};">${escapeHtml(eyebrow)}</div>
          <h1 style="margin:0 0 14px;font-size:26px;line-height:1.2;font-weight:700;color:${BRAND.ink};">${safeTitle}</h1>
          ${introHtml}
          ${contentHtml}
        </td></tr>
        ${actionHtml}
        ${noteHtml ? `<tr><td style="padding:0 24px;">${noteHtml}</td></tr>` : ""}
        <tr><td bgcolor="${BRAND.cream}" style="padding:15px 24px;border-top:1px solid ${BRAND.border};font-size:12px;line-height:1.55;color:${BRAND.muted};">
          <strong style="color:${BRAND.ink};">${BRAND.product}</strong><br>
          ${BRAND.institution}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
};

module.exports = { BRAND, escapeHtml, getSiteUrl, renderDetails, renderEmail, renderParagraph };
