const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const ROOT_DIR = path.join(__dirname, '..');
const envDataDir = (process.env.DATA_DIR || '').trim();
const envUploadsDir = (process.env.UPLOADS_DIR || '').trim();
const envDbPath = (process.env.DB_PATH || '').trim();

const dataDir = envDataDir ? path.resolve(envDataDir) : path.join(ROOT_DIR, 'data');
const dbPath = envDbPath ? path.resolve(envDbPath) : path.join(dataDir, 'atozlk.db');
const uploadsDir = envUploadsDir ? path.resolve(envUploadsDir) : path.join(ROOT_DIR, 'uploads');

module.exports = {
  rootDir: ROOT_DIR,
  port: Number(process.env.PORT) || 3000,
  baseUrl: process.env.BASE_URL || `http://localhost:${Number(process.env.PORT) || 3000}`,
  nodeEnv: process.env.NODE_ENV || 'development',
  dataDir,
  dbPath,
  uploadsDir,
  logsDir: path.join(ROOT_DIR, 'logs'),
  admin: {
    name: process.env.ADMIN_NAME || 'D.M.J.Nilanpriya',
    phone: process.env.ADMIN_PHONE || '0775554515',
    whatsapp: process.env.ADMIN_WHATSAPP || '0775554515',
    email: (process.env.ADMIN_EMAIL || 'nilan1616@gmail.com').toLowerCase(),
    initialPassword: process.env.ADMIN_INITIAL_PASSWORD || 'AtoZlk@Admin#2026'
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'AtoZlk Market Place <nilan1616@gmail.com>'
  },
  whatsapp: {
    webhookUrl: process.env.WHATSAPP_WEBHOOK_URL || '',
    apiToken: process.env.WHATSAPP_API_TOKEN || '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || ''
  },
  sessionTtlMs: 1000 * 60 * 60 * 24 * 7, // 7 days
  resetTokenTtlMs: 1000 * 60 * 30 // 30 minutes
};
