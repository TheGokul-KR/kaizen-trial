require("dotenv").config();

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";
const { renderEmail, escapeHtml, BRAND } = require("./emailTemplate");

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

const sendOTPEmail = async (email, otp) => {
  if (!email || !otp) throw new Error("Email and OTP are required");

  const safeOtp = escapeHtml(String(otp));
  const html = renderEmail({
    preheader: "Your KAIZEN password-reset verification code.",
    eyebrow: "ACCOUNT SECURITY",
    title: "Reset your password",
    introHtml: `<p style="margin:0 0 18px;font-size:15px;line-height:1.75;color:#617184;">We received a request to reset the password for your ${BRAND.product} account. Use the verification code below to continue.</p>`,
    contentHtml: `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:4px 0 18px;background:#F0FAFA;border:1px solid #C8EEEE;border-radius:12px;"><tr><td align="center" style="padding:22px 14px;"><div style="font-size:11px;line-height:1.4;letter-spacing:1.5px;font-weight:700;color:#47717A;">YOUR VERIFICATION CODE</div><div style="padding-top:12px;font-family:Arial,Helvetica,sans-serif;font-size:32px;line-height:1.3;letter-spacing:8px;font-weight:800;color:#102A3A;">${safeOtp}</div><div style="padding-top:10px;font-size:12px;line-height:1.5;color:#617184;">Expires in 5 minutes</div></td></tr></table>`,
    noteHtml: `<p style="margin:0 0 12px;font-size:13px;line-height:1.7;color:#617184;">If you didn't request a password reset, you can safely ignore this email. Never share this code with anyone.</p>`,
  });

  const text = [
    "KAIZEN | IIET Maintenance System",
    "Small Fixes, Better Campus.",
    "",
    "Reset your password",
    `Your password-reset verification code is: ${String(otp)}`,
    "This code expires in 5 minutes.",
    "If you didn't request a password reset, ignore this email. Never share this code.",
    "",
    "Indira Gandhi Institute of Engineering and Technology",
  ].join("\n");

  return sendEmail({
    to: email,
    subject: "Your password-reset code | KAIZEN · IIET Maintenance System",
    text,
    html,
  });
};

module.exports = { sendEmail, sendOTPEmail };
