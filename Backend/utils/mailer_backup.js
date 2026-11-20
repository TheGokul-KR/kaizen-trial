require("dotenv").config();

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

const getRequiredEnv = (name) => {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is not configured`);
  }

  return value;
};

const sendEmail = async ({ to, subject, text, html }) => {
  try {
    if (!to) {
      throw new Error("Recipient email is required");
    }

    if (!subject) {
      throw new Error("Email subject is required");
    }

    const apiKey = getRequiredEnv("BREVO_API_KEY");
    const senderEmail = getRequiredEnv("BREVO_SENDER_EMAIL");
    const senderName =
      process.env.BREVO_SENDER_NAME ||
      "IIET Engineering Block Complaint System";

    const response = await fetch(BREVO_API_URL, {
      method: "POST",

      headers: {
        accept: "application/json",
        "api-key": apiKey,
        "content-type": "application/json",
      },

      body: JSON.stringify({
        sender: {
          name: senderName,
          email: senderEmail,
        },

        to: [
          {
            email: to,
          },
        ],

        subject,
        textContent: text,
        htmlContent: html,
      }),
    });

    const responseText = await response.text();

    let data = {};

    try {
      data = responseText ? JSON.parse(responseText) : {};
    } catch {
      data = { message: responseText };
    }

    if (!response.ok) {
      console.error("❌ Brevo email error:", {
        status: response.status,
        response: data,
      });

      throw new Error(
        data?.message ||
          data?.code ||
          `Brevo email request failed with HTTP ${response.status}`
      );
    }

    console.log(
      "📩 Brevo email sent successfully:",
      data?.messageId || "Success"
    );

    return true;
  } catch (error) {
    console.error("❌ Email send error:", {
      message: error.message,
      cause: error.cause?.message,
      code: error.cause?.code,
    });

    throw error;
  }
};


const sendOTPEmail = async (email, otp) => {
  if (!email || !otp) {
    throw new Error("Email and OTP are required");
  }

  return sendEmail({
    to: email,

    subject:
      "Password Reset OTP — IIET Engineering Block Complaint System",

    text: `
Your password reset OTP is: ${otp}

This OTP will expire in 5 minutes.

If you did not request a password reset, please ignore this email.

KAIZEN | Small Fixes, Better Campus.
`,

    html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Password Reset OTP</title>
</head>

<body style="
  margin: 0;
  padding: 0;
  background: #f4f6f8;
  font-family: Arial, Helvetica, sans-serif;
">

  <div style="
    max-width: 600px;
    margin: 40px auto;
    background: #ffffff;
    border-radius: 12px;
    padding: 32px;
    box-shadow: 0 4px 18px rgba(0,0,0,0.08);
  ">

    <h2 style="
      margin-top: 0;
      color: #111827;
    ">
      IIET Engineering Block Complaint System
    </h2>

    <p style="
      color: #4b5563;
      font-size: 15px;
      line-height: 1.6;
    ">
      We received a request to reset your password.
    </p>

    <p style="
      color: #4b5563;
      font-size: 15px;
    ">
      Your password reset OTP is:
    </p>

    <div style="
      margin: 25px 0;
      padding: 18px;
      text-align: center;
      background: #f3f4f6;
      border-radius: 10px;
    ">

      <span style="
        font-size: 32px;
        font-weight: bold;
        letter-spacing: 8px;
        color: #111827;
      ">
        ${otp}
      </span>

    </div>

    <p style="
      color: #6b7280;
      font-size: 14px;
      line-height: 1.6;
    ">
      This OTP will expire in <strong>5 minutes</strong>.
    </p>

    <p style="
      color: #6b7280;
      font-size: 14px;
      line-height: 1.6;
    ">
      If you did not request a password reset, you can safely ignore this
      email.
    </p>

    <hr style="
      border: none;
      border-top: 1px solid #e5e7eb;
      margin: 25px 0;
    " />

    <p style="
      color: #9ca3af;
      font-size: 12px;
      margin-bottom: 0;
    ">
      IIET Engineering Block Complaint Management System
    </p>

  </div>

</body>
</html>
`,
  });
};


module.exports = {
  sendEmail,
  sendOTPEmail,
};