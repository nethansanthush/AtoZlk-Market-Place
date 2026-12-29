const config = require('../config');
const { getDb } = require('../db/database');
const { formatSriLankaWhatsApp } = require('./security');

function buildWhatsAppUrl(phone, messageText) {
  const formatted = formatSriLankaWhatsApp(phone);
  if (!formatted) return '';
  return `https://wa.me/${formatted}?text=${encodeURIComponent(messageText)}`;
}

function getSetting(db, key, fallback = '1') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

const WHATSAPP_REQUEST_TIMEOUT_MS = 8000;

function logSafeWhatsAppError(details) {
  console.error('[WhatsApp Notification Failed]', details);
}

/**
 * Record a WhatsApp notification in SQLite and optionally dispatch via Webhook or Cloud API.
 * Notification dispatch failures are caught and logged safely so caller workflows never fail.
 */
async function createWhatsAppNotification({
  eventType,
  recipientRole,
  recipientPhone,
  recipientEmail = '',
  businessId = null,
  messageText
}) {
  try {
    const db = getDb();
    const enabled = getSetting(db, 'whatsapp_notifications_enabled', '1') === '1';
    if (!enabled) return null;

    const formattedPhone = formatSriLankaWhatsApp(recipientPhone);
    const waUrl = buildWhatsAppUrl(formattedPhone, messageText);

    let status = 'pending';
    let channel = 'whatsapp_link';
    let sentAt = null;

    // Optional automated dispatch via Webhook or WhatsApp Cloud API if configured
    if (config.whatsapp.webhookUrl) {
      channel = 'webhook';
      try {
        const res = await fetch(config.whatsapp.webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(WHATSAPP_REQUEST_TIMEOUT_MS),
          body: JSON.stringify({
            eventType,
            recipientRole,
            to: formattedPhone,
            message: messageText,
            businessId,
            waUrl
          })
        });
        if (res.ok) {
          status = 'sent';
          sentAt = new Date().toISOString();
        } else {
          status = 'failed';
          logSafeWhatsAppError({ eventType, recipientRole, businessId, channel, reason: `HTTP_${res.status}` });
        }
      } catch (err) {
        status = 'failed';
        logSafeWhatsAppError({ eventType, recipientRole, businessId, channel, reason: err?.name || 'REQUEST_ERROR' });
      }
    } else if (config.whatsapp.apiToken && config.whatsapp.phoneNumberId && formattedPhone) {
      channel = 'cloud_api';
      try {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${config.whatsapp.phoneNumberId}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${config.whatsapp.apiToken}`,
              'Content-Type': 'application/json'
            },
            signal: AbortSignal.timeout(WHATSAPP_REQUEST_TIMEOUT_MS),
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: formattedPhone,
              type: 'text',
              text: { body: messageText }
            })
          }
        );
        if (res.ok) {
          status = 'sent';
          sentAt = new Date().toISOString();
        } else {
          status = 'failed';
          logSafeWhatsAppError({ eventType, recipientRole, businessId, channel, reason: `HTTP_${res.status}` });
        }
      } catch (err) {
        status = 'failed';
        logSafeWhatsAppError({ eventType, recipientRole, businessId, channel, reason: err?.name || 'REQUEST_ERROR' });
      }
    }

    const info = db.prepare(`
      INSERT INTO notifications
        (event_type, recipient_role, recipient_whatsapp, recipient_email, business_id, message_text, whatsapp_url, status, channel, sent_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      eventType,
      recipientRole,
      formattedPhone,
      recipientEmail,
      businessId,
      messageText,
      waUrl,
      status,
      channel,
      sentAt
    );

    return {
      id: Number(info.lastInsertRowid),
      eventType,
      recipientRole,
      recipientWhatsapp: formattedPhone,
      whatsappUrl: waUrl,
      status,
      channel
    };
  } catch (err) {
    logSafeWhatsAppError({
      eventType,
      recipientRole,
      businessId,
      reason: err?.message || 'UNEXPECTED_ERROR'
    });
    return null;
  }
}

function getAdminWhatsAppContact() {
  const db = getDb();
  const admin = db.prepare('SELECT name, phone, whatsapp, email FROM admins ORDER BY id ASC LIMIT 1').get();
  return admin || {
    name: config.admin.name,
    phone: config.admin.phone,
    whatsapp: config.admin.whatsapp,
    email: config.admin.email
  };
}

module.exports = {
  buildWhatsAppUrl,
  createWhatsAppNotification,
  getAdminWhatsAppContact
};
