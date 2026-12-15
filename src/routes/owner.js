const express = require('express');
const { getDb } = require('../db/database');
const { verifyPassword, formatSriLankaWhatsApp } = require('../utils/security');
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
const {
  MAX_BUSINESS_CATEGORIES,
  MAX_BUSINESS_SUBCATEGORIES,
  parseIdList,
  findIdentityClusterBusinessIds,
  getBusinessesCategorySets,
  validateOwnerCategorySelection,
  saveBusinessCategories,
  attachBusinessCategoryDetails
} = require('../utils/businessCategories');

const router = express.Router();
const ownerImageUploader = createUploader('businesses');
const loginLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 15, keyPrefix: 'owner_login' });

function getOwnerAuthorizedBusinesses(db, req) {
  let rows = [];
  if (req.ownerEmail && req.ownerEmail.startsWith('wa:')) {
    const waDigits = req.ownerEmail.slice(3);
    const authBiz = db
      .prepare('SELECT id, email FROM businesses WHERE id = ?')
      .get(req.ownerSession.user_id);
    if (!authBiz) return [];
    const all = db
      .prepare(`
        SELECT b.id, b.business_name, b.owner_name, b.email, b.phone, b.whatsapp, b.status, b.rejection_reason,
               b.category_id, b.subcategory_id,
               c.name_en AS category_en, c.name_si AS category_si, c.name_ta AS category_ta,
               sc.name_en AS subcategory_en, sc.name_si AS subcategory_si, sc.name_ta AS subcategory_ta,
               b.logo_url, b.photo1_url, b.photo2_url, b.created_at
        FROM businesses b
        JOIN categories c ON c.id = b.category_id
        LEFT JOIN subcategories sc ON sc.id = b.subcategory_id
        WHERE b.whatsapp != ''
        ORDER BY b.id DESC
      `)
      .all();
    rows = all.filter(
      (b) =>
        formatSriLankaWhatsApp(b.whatsapp) === waDigits &&
        (b.id === authBiz.id || b.email.toLowerCase() === authBiz.email.toLowerCase())
    );
  } else {
    rows = db
      .prepare(`
        SELECT b.id, b.business_name, b.owner_name, b.email, b.phone, b.whatsapp, b.status, b.rejection_reason,
               b.category_id, b.subcategory_id,
               c.name_en AS category_en, c.name_si AS category_si, c.name_ta AS category_ta,
               sc.name_en AS subcategory_en, sc.name_si AS subcategory_si, sc.name_ta AS subcategory_ta,
               b.logo_url, b.photo1_url, b.photo2_url, b.created_at
        FROM businesses b
        JOIN categories c ON c.id = b.category_id
        LEFT JOIN subcategories sc ON sc.id = b.subcategory_id
        WHERE LOWER(b.email) = ?
        ORDER BY b.id DESC
      `)
      .all(req.ownerEmail);
  }
  return attachBusinessCategoryDetails(db, rows);
}

function getOwnerIdentityLimits(db, businesses) {
  const seed = businesses[0];
  if (!seed) {
    return {
      maxCategories: MAX_BUSINESS_CATEGORIES,
      maxSubcategories: MAX_BUSINESS_SUBCATEGORIES,
      usedCategoryIds: [],
      usedSubcategoryIds: [],
      clusterBusinessIds: []
    };
  }
  const clusterIds = findIdentityClusterBusinessIds(db, {
    email: seed.email,
    whatsapp: seed.whatsapp,
    phone: seed.phone
  });
  for (const b of businesses) {
    if (!clusterIds.includes(b.id)) clusterIds.push(b.id);
  }
  const sets = getBusinessesCategorySets(db, clusterIds);
  return {
    maxCategories: MAX_BUSINESS_CATEGORIES,
    maxSubcategories: MAX_BUSINESS_SUBCATEGORIES,
    usedCategoryIds: Array.from(sets.categoryIds),
    usedSubcategoryIds: Array.from(sets.subcategoryIds),
    clusterBusinessIds: clusterIds
  };
}

function isBusinessOwnedBySession(db, business, req) {
  if (!business) return false;
  if (req.ownerEmail && req.ownerEmail.startsWith('wa:')) {
    const waDigits = req.ownerEmail.slice(3);
    const authBiz = db
      .prepare('SELECT id, email FROM businesses WHERE id = ?')
      .get(req.ownerSession.user_id);
    if (!authBiz) return false;
    return (
      formatSriLankaWhatsApp(business.whatsapp) === waDigits &&
      (business.id === authBiz.id || business.email.toLowerCase() === authBiz.email.toLowerCase())
    );
  }
  return business.email.toLowerCase() === req.ownerEmail.toLowerCase();
}

router.post('/login', loginLimiter, (req, res) => {
  const db = getDb();
  const { identifier, email, whatsapp, password } = req.body || {};
  const rawLogin = String(identifier || email || whatsapp || '').trim();
  if (!rawLogin || !password) {
    return res.status(400).json({
      error: 'MISSING_CREDENTIALS',
      message: 'Business email or WhatsApp number and password are required.'
    });
  }

  let matched = null;
  let sessionIdentity = '';
  let displayIdentity = '';

  if (rawLogin.includes('@')) {
    const normalizedEmail = rawLogin.toLowerCase();
    const businesses = db
      .prepare('SELECT id, email, whatsapp, owner_name, owner_password_hash FROM businesses WHERE LOWER(email) = ?')
      .all(normalizedEmail);
    matched = businesses.find((b) => verifyPassword(password, b.owner_password_hash));
    sessionIdentity = normalizedEmail;
    displayIdentity = normalizedEmail;
  } else {
    const normalizedWa = formatSriLankaWhatsApp(rawLogin);
    if (!normalizedWa || normalizedWa.length < 9) {
      return res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid owner email / WhatsApp number or password.'
      });
    }
    const candidates = db
      .prepare("SELECT id, email, whatsapp, owner_name, owner_password_hash FROM businesses WHERE whatsapp != ''")
      .all();
    matched = candidates.find(
      (b) => formatSriLankaWhatsApp(b.whatsapp) === normalizedWa && verifyPassword(password, b.owner_password_hash)
    );
    sessionIdentity = `wa:${normalizedWa}`;
    displayIdentity = `+${normalizedWa}`;
  }

  if (!matched) {
    return res.status(401).json({
      error: 'INVALID_CREDENTIALS',
      message: 'Invalid owner email / WhatsApp number or password.'
    });
  }

  const { raw } = createSession('owner', matched.id, sessionIdentity);
  setSessionCookie(res, OWNER_COOKIE, raw);

  res.json({
    ok: true,
    owner: {
      email: matched.email,
      whatsapp: matched.whatsapp,
      display: displayIdentity,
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
  const businesses = getOwnerAuthorizedBusinesses(db, req);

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

  const ownerDisplay = req.ownerEmail.startsWith('wa:')
    ? `+${req.ownerEmail.slice(3)}`
    : req.ownerEmail;

  const identityLimits = getOwnerIdentityLimits(db, businesses);

  res.json({
    ownerEmail: req.ownerEmail.startsWith('wa:') ? businesses[0]?.email || '' : req.ownerEmail,
    ownerDisplay,
    businesses,
    imageRequests,
    identityLimits
  });
});

/**
 * Business owners may manage categories/subcategories for their own business,
 * strictly capped at MAX 3 main categories and MAX 3 subcategories across their
 * unified Email / WhatsApp / Phone identity.
 */
router.put('/businesses/:id/categories', requireOwner, (req, res) => {
  const db = getDb();
  const businessId = Number(req.params.id);
  const business = db
    .prepare('SELECT id, business_name, email, whatsapp, phone, status, category_id, subcategory_id FROM businesses WHERE id = ?')
    .get(businessId);

  if (!isBusinessOwnedBySession(db, business, req)) {
    return res.status(403).json({
      error: 'OWNER_FORBIDDEN',
      message: 'You do not have permission to update categories for this business.'
    });
  }

  if (business.status === 'rejected' || business.status === 'suspended') {
    return res.status(403).json({
      error: 'BUSINESS_NOT_EDITABLE',
      message: 'Categories cannot be updated for rejected or suspended businesses.'
    });
  }

  const categoryIds = parseIdList(req.body?.category_id, req.body?.category_ids);
  const subcategoryIds = parseIdList(req.body?.subcategory_id, req.body?.subcategory_ids);

  const check = validateOwnerCategorySelection(db, {
    categoryIds,
    subcategoryIds,
    email: business.email,
    whatsapp: business.whatsapp,
    phone: business.phone,
    excludeBusinessId: businessId
  });
  if (!check.ok) {
    return res.status(400).json({ error: check.error, message: check.message });
  }

  db.exec('BEGIN');
  try {
    saveBusinessCategories(db, businessId, categoryIds, subcategoryIds);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const updatedBusinesses = getOwnerAuthorizedBusinesses(db, req);
  const updated = updatedBusinesses.find((b) => b.id === businessId) || null;
  const identityLimits = getOwnerIdentityLimits(db, updatedBusinesses);

  res.json({
    ok: true,
    business: updated,
    identityLimits,
    message: 'Categories and subcategories updated successfully.'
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
    .prepare('SELECT id, business_name, email, whatsapp, status, logo_url, photo1_url, photo2_url FROM businesses WHERE id = ?')
    .get(businessId);

  if (!isBusinessOwnedBySession(db, business, req)) {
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
