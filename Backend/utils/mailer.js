require("dotenv").config();

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";
const { BRAND, escapeHtml, getSiteUrl, renderDetails, renderEmail, renderParagraph } = require("./emailTemplate");

const getRequiredEnv = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured`);
  return value;
};

const sendEmail = async ({ to, subject, text, html, idempotencyKey }) => {
  try {
    if (!to) throw new Error("Recipient email is required");
    if (!subject) throw new Error("Email subject is required");
    if (!text && !html) throw new Error("Email text or HTML content is required");

    const trialRecipient = process.env.KAIZEN_TRIAL_EMAIL_RECIPIENT?.trim().toLowerCase();
    if (process.env.KAIZEN_TRIAL_WEB === "1" &&
        trialRecipient && to.trim().toLowerCase() !== trialRecipient) {
      throw new Error("Trial email delivery is limited to the configured test recipient");
    }

    const apiKey = getRequiredEnv("BREVO_API_KEY");
    const senderEmail = getRequiredEnv("BREVO_SENDER_EMAIL");
    const senderName =
      process.env.BREVO_SENDER_NAME || "KAIZEN | IIET Maintenance System";

    const response = await fetch(BREVO_API_URL, {
      method: "POST",
      signal: AbortSignal.timeout(15_000),
      headers: {
        accept: "application/json",
        "api-key": apiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: to }],
        subject,
        textContent: text || "",
        htmlContent: html || "",
        ...(idempotencyKey && { headers: { idempotencyKey } }),
      }),
    });

    const responseText = await response.text();
    let data = {};
    try {
      data = responseText ? JSON.parse(responseText) : {};
    } catch {
      data = { message: responseText };
    }

    if (!response.ok && idempotencyKey && data?.code === "duplicate_parameter") return true;

    if (!response.ok) {
      console.error("Brevo email error:", {
        status: response.status,
        message: data?.message || data?.code || "Request failed",
      });
      throw new Error(
        data?.message ||
          data?.code ||
          `Brevo email request failed with HTTP ${response.status}`
      );
    }

    console.log("Brevo email accepted:", data?.messageId || "Success");
    return true;
  } catch (error) {
    console.error("Email send error:", {
      message: error.message,
      cause: error.cause?.message,
      code: error.cause?.code,
    });
    throw error;
  }
};

const sendAccountActivationEmail = async ({ email, name, roleLabel, activationPath, activationToken, details = [] }) => {
  const site = getSiteUrl();
  if (!site || !activationToken) throw new Error("KAIZEN activation link is not configured");

  const activationUrl = new URL(activationPath, site);
  activationUrl.searchParams.set("token", activationToken);

  const trial = process.env.KAIZEN_TRIAL_WEB === "1";
  const productName = trial ? "KAIZEN Trial" : BRAND.name;
  const greeting = `Hello ${name},`;
  const introduction = `You’ve been invited to join ${productName} to use the IIET Maintenance System. Activate your account to set your password.`;
  const expiry = "This link expires in 24 hours and can be used once.";
  const note = "If you weren’t expecting an invitation, you can ignore this email.";
  const accountDetails = [["Role", roleLabel], ...details, ["Email", email]]
    .filter(([, value]) => value != null && value !== "");

  return sendEmail({
    to: email,
    subject: `Activate your ${productName} account · ${roleLabel}`,
    text: [
      productName, BRAND.tagline, "", greeting, "", introduction, "",
      ...accountDetails.map(([label, value]) => `${label}: ${value}`),
      "", activationUrl.href, "", expiry, note, "", BRAND.product, BRAND.institution,
    ].join("\n"),
    html: renderEmail({
      preheader: `Set your password to activate your ${productName} account.`,
      eyebrow: trial ? "Trial account invitation" : "Account invitation",
      title: "Activate your account",
      introHtml: renderParagraph(greeting) + renderParagraph(introduction),
      contentHtml: renderDetails(accountDetails),
      actionUrl: activationUrl.href,
      actionLabel: "Activate account",
      noteHtml: renderParagraph(expiry) + renderParagraph(note),
    }),
  });
};

const sendOTPEmail = async (email, otp) => {
  if (!email || !otp) throw new Error("Email and OTP are required");

  const safeOtp = escapeHtml(otp);
  const instructions = "Use this verification code to reset your KAIZEN password.";
  const expiry = "Expires in 5 minutes";
  const note = "If you didn’t request a password reset, you can ignore this email. Keep this code private.";
  const codeHtml = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${BRAND.cream}" style="margin:0 0 18px;border:1px solid ${BRAND.border};border-radius:12px;">
    <tr><td align="center" style="padding:17px 10px;">
      <div style="font-size:12px;line-height:1.4;font-weight:700;color:${BRAND.green};">Verification code</div>
      <div style="padding:8px 0;font-size:32px;line-height:1.2;letter-spacing:6px;font-weight:800;color:${BRAND.ink};">${safeOtp}</div>
      <div style="font-size:13px;line-height:1.4;color:${BRAND.muted};">${expiry}</div>
    </td></tr>
  </table>`;

  return sendEmail({
    to: email,
    subject: "Your KAIZEN password reset code",
    text: [
      BRAND.name, BRAND.tagline, "", instructions,
      `Your password-reset verification code is: ${otp}`,
      `${expiry}.`, "", note, "", BRAND.product, BRAND.institution,
    ].join("\n"),
    html: renderEmail({
      preheader: "Use your verification code within five minutes.",
      eyebrow: "Account security",
      title: "Reset your password",
      introHtml: renderParagraph(instructions),
      contentHtml: codeHtml,
      noteHtml: renderParagraph(note),
    }),
  });
};

module.exports = { sendAccountActivationEmail, sendEmail, sendOTPEmail };
