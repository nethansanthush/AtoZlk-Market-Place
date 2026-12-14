const fs = require('node:fs');
const path = require('node:path');
const nodemailer = require('nodemailer');
const config = require('../config');

async function sendPasswordResetEmail({ toEmail, adminName, resetUrl, token }) {
  const subject = 'AtoZlk Market Place - Admin Password Reset';
  const text = [
    `Hello ${adminName},`,
    '',
    'We received a request to reset your AtoZlk Market Place Admin password.',
    `Open the link below within 30 minutes to set a new password:`,
    resetUrl,
    '',
    'If you did not request this reset, you can safely ignore this email.',
    '',
    'AtoZlk Market Place'
  ].join('\n');

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#065f46;margin-top:0;">AtoZlk Market Place</h2>
      <p>Hello <strong>${adminName}</strong>,</p>
      <p>We received a request to reset your Admin password.</p>
      <p style="margin:24px 0;">
        <a href="${resetUrl}" style="background:#065f46;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">Reset Admin Password</a>
      </p>
      <p style="font-size:13px;color:#475569;">Or copy this link into your browser (valid for 30 minutes):<br>${resetUrl}</p>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;">
      <p style="font-size:12px;color:#64748b;">If you did not request this password reset, please ignore this email.</p>
    </div>
  `;

  if (config.smtp.host && config.smtp.user && config.smtp.pass) {
    const transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass
      }
    });

    await transporter.sendMail({
      from: config.smtp.from,
      to: toEmail,
      subject,
      text,
      html
    });

    return { delivered: true, mode: 'smtp' };
  }

  // Safe local fallback when SMTP credentials are not yet configured in .env.
  // Never expose resetUrl or token in HTTP API responses.
  if (!fs.existsSync(config.logsDir)) {
    fs.mkdirSync(config.logsDir, { recursive: true });
  }
  const outboxPath = path.join(config.logsDir, 'mail-outbox.log');
  const entry = [
    `[${new Date().toISOString()}] PASSWORD RESET`,
    `To: ${toEmail}`,
    `Subject: ${subject}`,
    `Reset URL: ${resetUrl}`,
    `Token (expires in 30m): ${token}`,
    '----------------------------------------',
    ''
  ].join('\n');
  fs.appendFileSync(outboxPath, entry, 'utf8');

  return { delivered: false, mode: 'outbox_log' };
}

module.exports = {
  sendPasswordResetEmail
};
