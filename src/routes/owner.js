const express = require('express');
const { getDb } = require('../db/database');
const { verifyPassword } = require('../utils/security');
const { createUploader, toUploadUrl } = require('../utils/upload');
const { createWhatsAppNotification, getAdminWhatsAppContact } = require('../utils/whatsapp');
const {
  OWNER_COOKIE,
  createSession,
  deleteSessionByToken,
  setSessionCookie,
  clearSessionCookie,
  requireOwner,
  createRateLimiter
} = require('../middleware/auth');

const router = express.Router();
const ownerImageUploader = createUploader('businesses');
const loginLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 15, keyPrefix: 'owner_login' });

router.post('/login', loginLimiter, (req, res) => {
  const db = getDb();
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'MISSING_CREDENTIALS', message: 'Email and password are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const businesses = db
    .prepare('SELECT id, email, owner_name, owner_password_hash FROM businesses WHERE LOWER(email) = ?')
    .all(normalizedEmail);

  const matched = businesses.find((b) => verifyPassword(password, b.owner_password_hash));
  if (!matched) {
    return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid owner email or password.' });
  }

  const { raw } = createSession('owner', matched.id, normalizedEmail);
  setSessionCookie(res, OWNER_COOKIE, raw);

  res.json({
    ok: true,
    owner: {
      email: normalizedEmail,
      name: matched.owner_name
    }
  });
});

router.post('/logout', (req, res) => {
  const { parseCookies } = require('../utils/security');
  const cookies = parseCookies(req.headers.cookie || '');
  deleteSessionByToken(cookies[OWNER_COOKIE]);
  clearSessionCookie(res, OWNER_COOKIE);
  res.json({ ok: true });
});

router.get('/me', requireOwner, (req, res) => {
  const db = getDb();
  const businesses = db
    .prepare(`
      SELECT id, business_name, owner_name, email, phone, whatsapp, status, rejection_reason,
             logo_url, photo1_url, photo2_url, created_at
      FROM businesses
      WHERE LOWER(email) = ?
      ORDER BY id DESC
    `)
    .all(req.ownerEmail);

  const ids = businesses.map((b) => b.id);
  let imageRequests = [];
  if (ids.length > 0) {
    const placeholders = ids.map(() => '?').join(',');
    imageRequests = db
      .prepare(`
        SELECT r.*, b.business_name
        FROM image_change_requests r
        JOIN businesses b ON b.id = r.business_id
        WHERE r.business_id IN (${placeholders})
        ORDER BY r.created_at DESC, r.id DESC
      `)
      .all(...ids);
  }

  res.json({
    ownerEmail: req.ownerEmail,
    businesses,
    imageRequests
  });
});

/**
 * Business owners may ONLY submit image change requests for their own APPROVED business
 * and ONLY for slots: logo, photo1, photo2. Changes stay pending until Admin approves.
 */
router.post('/businesses/:id/image-request', requireOwner, ownerImageUploader.single('image'), async (req, res) => {
  const db = getDb();
  const businessId = Number(req.params.id);
  const slot = String(req.body?.slot || '').trim();

  if (!['logo', 'photo1', 'photo2'].includes(slot)) {
    return res.status(400).json({
      error: 'INVALID_IMAGE_SLOT',
      message: 'Owners can only update logo, photo1, or photo2.'
    });
  }

  if (!req.file) {
    return res.status(400).json({ error: 'IMAGE_REQUIRED', message: 'Please select an image file to upload.' });
  }

  const business = db
    .prepare('SELECT id, business_name, email, status, logo_url, photo1_url, photo2_url FROM businesses WHERE id = ?')
    .get(businessId);

  if (!business || business.email.toLowerCase() !== req.ownerEmail.toLowerCase()) {
    return res.status(403).json({
      error: 'OWNER_FORBIDDEN',
      message: 'You do not have permission to update images for this business.'
    });
  }

  if (business.status !== 'approved') {
    return res.status(403).json({
      error: 'BUSINESS_NOT_APPROVED',
      message: 'Only approved businesses can submit profile image updates.'
    });
  }

  const columnMap = { logo: 'logo_url', photo1: 'photo1_url', photo2: 'photo2_url' };
  const oldImageUrl = business[columnMap[slot]] || '';
  const newImageUrl = toUploadUrl(req.file.path);

  const info = db
    .prepare(`
      INSERT INTO image_change_requests (business_id, slot, new_image_url, old_image_url, status)
      VALUES (?, ?, ?, ?, 'pending')
    `)
    .run(businessId, slot, newImageUrl, oldImageUrl);

  const admin = getAdminWhatsAppContact();
  await createWhatsAppNotification({
    eventType: 'owner_image_update_request',
    recipientRole: 'admin',
    recipientPhone: admin.whatsapp,
    recipientEmail: admin.email,
    businessId,
    messageText: `AtoZlk Market Place: Business "${business.business_name}" submitted a new ${slot} image for Admin approval.`
  });

  res.status(201).json({
    ok: true,
    id: Number(info.lastInsertRowid),
    status: 'pending',
    new_image_url: newImageUrl,
    message: 'Image update submitted and is pending Admin approval.'
  });
});

module.exports = router;
