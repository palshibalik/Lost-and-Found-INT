import nodemailer from "nodemailer";

function getSmtpConfig() {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === "true" || port === 465;

  if (!user || !pass) {
    return null;
  }

  return {
    host,
    port,
    secure,
    auth: { user, pass },
  };
}

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;
  const config = getSmtpConfig();
  if (!config) return null;
  cachedTransporter = nodemailer.createTransport(config);
  return cachedTransporter;
}

/**
 * Send an email via Nodemailer.
 */
export async function sendEmail({ to, subject, html, text }) {
  const transporter = getTransporter();

  if (!transporter) {
    console.info(`[Email skipped - SMTP not configured] To: ${to} | Subject: ${subject}`);
    return { sent: false, skipped: true };
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER || "CampusFind <noreply@campusfind.edu>";

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html,
    });
    console.log(`[Email Sent successfully] To: ${to} | MessageId: ${info.messageId}`);
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error("[Email send error]:", err.message);
    return { sent: false, error: err.message };
  }
}

/**
 * Send a 6-digit verification OTP email.
 */
export async function sendOtpEmail({ to, name, otp }) {
  const safeName = name || "Campus User";
  const subject = `${otp} is your CampusFind verification code`;
  const text = `Hello ${safeName},\n\nYour CampusFind verification code is: ${otp}\nThis code will expire in 10 minutes.\n\nIf you did not request this code, please ignore this email.`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
      <div style="text-align: center; margin-bottom: 20px;">
        <h2 style="color: #14231b; margin: 0; font-size: 24px;">CampusFind</h2>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Account Verification</p>
      </div>
      <p style="color: #334155; font-size: 15px; line-height: 1.5;">Hello <strong>${safeName}</strong>,</p>
      <p style="color: #334155; font-size: 15px; line-height: 1.5;">Use the verification code below to verify your university account:</p>
      <div style="margin: 24px 0; padding: 18px; background: #f4efe6; border-radius: 8px; text-align: center;">
        <span style="font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #b93515;">${otp}</span>
      </div>
      <p style="color: #64748b; font-size: 13px; line-height: 1.5;">This code will expire in 10 minutes. If you did not make this request, you can safely ignore this email.</p>
    </div>
  `;

  return sendEmail({ to, subject, text, html });
}
