const express = require('express');
const config = require('../config');
const { getDb } = require('../db/database');
const {
  hashPassword,
  verifyPassword,
  generateTokenPair,
  hashToken,
  parseCookies,
  formatSriLankaWhatsApp,
  sanitizeHttpUrl,
  normalizeGoogleMapsLocation
} = require('../utils/security');
const { createUploader, toUploadUrl, deleteUploadedFile } = require('../utils/upload');
const { sendPasswordResetEmail } = require('../utils/mailer');
const { createWhatsAppNotification } = require('../utils/whatsapp');
const {
  ADMIN_COOKIE,
  createSession,
  deleteSessionByToken,
  setSessionCookie,
  clearSessionCookie,
  requireAdmin,
  createRateLimiter
} = require('../middleware/auth');
const { parseIdList, saveBusinessCategories, attachBusinessCategoryDetails } = require('../utils/businessCategories');

const router = express.Router();

const businessUploader = createUploader('businesses');
const categoryUploader = createUploader('categories');
const subcategoryUploader = createUploader('subcategories');
const siteImageUploader = createUploader('site');
const adUploader = createUploader('ads');

const authLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 15, keyPrefix: 'admin_auth' });
const resetLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 6, keyPrefix: 'admin_reset' });

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

// ---------- Authentication & Password Reset ----------

router.post('/login', authLimiter, (req, res) => {
  const db = getDb();
  const { identifier, email, password } = req.body || {};
  const loginId = String(email || identifier || '').trim().toLowerCase();

  if (!loginId || !password) {
    return res.status(400).json({ error: 'MISSING_CREDENTIALS', message: 'Email and password are required.' });
  }

  const admin = db
    .prepare('SELECT * FROM admins WHERE LOWER(email) = ? OR phone = ? LIMIT 1')
    .get(loginId, loginId);

  if (!admin || !verifyPassword(password, admin.password_hash)) {
    return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid admin credentials.' });
  }

  const { raw } = createSession('admin', admin.id);
  setSessionCookie(res, ADMIN_COOKIE, raw);

  res.json({
    ok: true,
    admin: {
      id: admin.id,
      name: admin.name,
      phone: admin.phone,
      whatsapp: admin.whatsapp,
      email: admin.email
    }
  });
});

router.post('/logout', (req, res) => {
  const cookies = parseCookies(req.headers.cookie || '');
  deleteSessionByToken(cookies[ADMIN_COOKIE]);
  clearSessionCookie(res, ADMIN_COOKIE);
  res.json({ ok: true });
});

router.post('/forgot-password', resetLimiter, async (req, res) => {
  const db = getDb();
  const submittedEmail = String(req.body?.email || '').trim().toLowerCase();
  if (!submittedEmail) {
    return res.status(400).json({ error: 'EMAIL_REQUIRED', message: 'Admin email is required.' });
  }

  const admin = db.prepare('SELECT * FROM admins ORDER BY id ASC LIMIT 1').get();
  if (admin && admin.email.toLowerCase() === submittedEmail) {
    const { raw, hash } = generateTokenPair();
    const expiresAt = new Date(Date.now() + config.resetTokenTtlMs).toISOString();

    db.prepare(`
      INSERT INTO password_resets (admin_id, token_hash, expires_at)
      VALUES (?, ?, ?)
    `).run(admin.id, hash, expiresAt);

    const resetUrl = `${config.baseUrl}/admin.html?resetToken=${encodeURIComponent(raw)}`;
    try {
      await sendPasswordResetEmail({
        toEmail: admin.email,
        adminName: admin.name,
        resetUrl,
        token: raw
      });
    } catch (err) {
      console.error('Password reset email error:', err.message);
      return res.status(500).json({ error: 'EMAIL_SEND_FAILED', message: 'Could not dispatch password reset email.' });
    }
  }

  res.json({
    ok: true,
    message: 'If the email matches the registered admin account, password reset instructions have been sent.'
  });
});

router.post('/reset-password', resetLimiter, (req, res) => {
  const db = getDb();
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword || String(newPassword).length < 8) {
    return res.status(400).json({
      error: 'INVALID_RESET_REQUEST',
      message: 'Valid reset token and a new password of at least 8 characters are required.'
    });
  }

  const row = db
    .prepare('SELECT * FROM password_resets WHERE token_hash = ? AND used_at IS NULL')
    .get(hashToken(token));

  if (!row || new Date(row.expires_at).getTime() <= Date.now()) {
    return res.status(400).json({
      error: 'EXPIRED_OR_INVALID_TOKEN',
      message: 'Reset token is invalid or has expired.'
    });
  }

  db.exec('BEGIN');
  try {
    db.prepare("UPDATE admins SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
      hashPassword(newPassword),
      row.admin_id
    );
    db.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE id = ?").run(row.id);
    db.prepare("DELETE FROM sessions WHERE role = 'admin' AND user_id = ?").run(row.admin_id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.json({ ok: true, message: 'Password updated successfully. You can now log in.' });
});

// Protect all routes below
router.use(requireAdmin);

router.get('/me', (req, res) => {
  res.json({ admin: req.admin });
});

// ---------- Dashboard ----------

router.get('/dashboard', (_req, res) => {
  const db = getDb();
  const counts = {
    totalBusinesses: db.prepare('SELECT COUNT(*) AS c FROM businesses').get().c,
    pendingBusinesses: db.prepare("SELECT COUNT(*) AS c FROM businesses WHERE status = 'pending'").get().c,
    approvedBusinesses: db.prepare("SELECT COUNT(*) AS c FROM businesses WHERE status = 'approved'").get().c,
    hiddenBusinesses: db.prepare("SELECT COUNT(*) AS c FROM businesses WHERE status = 'hidden'").get().c,
    suspendedBusinesses: db.prepare("SELECT COUNT(*) AS c FROM businesses WHERE status = 'suspended'").get().c,
    rejectedBusinesses: db.prepare("SELECT COUNT(*) AS c FROM businesses WHERE status = 'rejected'").get().c,
    pendingImageRequests: db.prepare("SELECT COUNT(*) AS c FROM image_change_requests WHERE status = 'pending'").get().c,
    featuredBusinesses: db.prepare("SELECT COUNT(*) AS c FROM businesses WHERE is_featured = 1 AND status = 'approved'").get().c,
    totalCategories: db.prepare('SELECT COUNT(*) AS c FROM categories').get().c,
    totalSubcategories: db.prepare('SELECT COUNT(*) AS c FROM subcategories').get().c,
    activeAds: db.prepare('SELECT COUNT(*) AS c FROM advertisements WHERE is_published = 1').get().c,
    totalReviews: db.prepare('SELECT COUNT(*) AS c FROM reviews').get().c,
    openReports: db.prepare("SELECT COUNT(*) AS c FROM reports WHERE status = 'open'").get().c,
    pendingNotifications: db.prepare("SELECT COUNT(*) AS c FROM notifications WHERE status = 'pending'").get().c
  };

  const recentBusinessesRaw = db
    .prepare(`
      SELECT b.id, b.business_name, b.owner_name, b.phone, b.status, b.created_at,
             b.category_id, b.subcategory_id,
             c.name_en AS category_en, sc.name_en AS subcategory_en, d.name_en AS district_en
      FROM businesses b
      LEFT JOIN categories c ON c.id = b.category_id
      LEFT JOIN subcategories sc ON sc.id = b.subcategory_id
      LEFT JOIN districts d ON d.id = b.district_id
      ORDER BY b.created_at DESC, b.id DESC
      LIMIT 8
    `)
    .all();
  const recentBusinesses = attachBusinessCategoryDetails(db, recentBusinessesRaw);

  const recentImageRequests = db
    .prepare(`
      SELECT r.*, b.business_name
      FROM image_change_requests r
      JOIN businesses b ON b.id = r.business_id
      WHERE r.status = 'pending'
      ORDER BY r.created_at DESC
      LIMIT 8
    `)
    .all();

  res.json({ counts, recentBusinesses, recentImageRequests });
});

// ---------- Businesses & Approvals ----------

router.get('/businesses', (req, res) => {
  const db = getDb();
  const { status, categoryId, q, featured } = req.query;
  const where = ['1=1'];
  const params = [];

  if (status && ['pending', 'approved', 'rejected', 'hidden', 'suspended'].includes(status)) {
    where.push('b.status = ?');
    params.push(status);
  }
  if (Number(categoryId)) {
    const cid = Number(categoryId);
    where.push(
      '(b.category_id = ? OR EXISTS (SELECT 1 FROM business_categories bc WHERE bc.business_id = b.id AND bc.category_id = ?))'
    );
    params.push(cid, cid);
  }
  if (featured === '1') {
    where.push('b.is_featured = 1');
  }
  if (q && String(q).trim()) {
    const term = `%${String(q).trim()}%`;
    where.push('(b.business_name LIKE ? OR b.owner_name LIKE ? OR b.phone LIKE ? OR b.email LIKE ? OR t.name_en LIKE ?)');
    params.push(term, term, term, term, term);
  }

  const rows = db
    .prepare(`
      SELECT b.id, b.owner_name, b.phone, b.whatsapp, b.email, b.category_id, b.subcategory_id,
             b.business_name, b.description, b.province_id, b.district_id, b.ds_division_id, b.town_id, b.gn_division_id,
             b.full_address, b.google_maps_url, b.website_url, b.logo_url, b.photo1_url, b.photo2_url,
             b.status, b.rejection_reason, b.is_featured, b.featured_order, b.featured_image_url,
             b.views_count, b.created_at, b.updated_at, b.approved_at,
             c.name_en AS category_en, sc.name_en AS subcategory_en,
             p.name_en AS province_en, d.name_en AS district_en, ds.name_en AS ds_division_en, t.name_en AS town_en,
             gn.gn_code AS gn_division_code, gn.name_en AS gn_division_en
      FROM businesses b
      LEFT JOIN categories c ON c.id = b.category_id
      LEFT JOIN subcategories sc ON sc.id = b.subcategory_id
      LEFT JOIN provinces p ON p.id = b.province_id
      LEFT JOIN districts d ON d.id = b.district_id
      LEFT JOIN ds_divisions ds ON ds.id = b.ds_division_id
      LEFT JOIN towns t ON t.id = b.town_id
      LEFT JOIN gn_divisions gn ON gn.id = b.gn_division_id
      WHERE ${where.join(' AND ')}
      ORDER BY CASE b.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, b.created_at DESC, b.id DESC
    `)
    .all(...params);

  res.json(attachBusinessCategoryDetails(db, rows));
});

router.get('/businesses/:id', (req, res) => {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT b.id, b.owner_name, b.phone, b.whatsapp, b.email, b.category_id, b.subcategory_id,
             b.business_name, b.description, b.province_id, b.district_id, b.ds_division_id, b.town_id, b.gn_division_id,
             b.full_address, b.google_maps_url, b.website_url, b.logo_url, b.photo1_url, b.photo2_url,
             b.status, b.rejection_reason, b.is_featured, b.featured_order, b.featured_image_url,
             b.views_count, b.created_at, b.updated_at, b.approved_at,
             c.name_en AS category_en, sc.name_en AS subcategory_en,
             p.name_en AS province_en, d.name_en AS district_en, ds.name_en AS ds_division_en, t.name_en AS town_en,
             gn.gn_code AS gn_division_code, gn.name_en AS gn_division_en
      FROM businesses b
      LEFT JOIN categories c ON c.id = b.category_id
      LEFT JOIN subcategories sc ON sc.id = b.subcategory_id
      LEFT JOIN provinces p ON p.id = b.province_id
      LEFT JOIN districts d ON d.id = b.district_id
      LEFT JOIN ds_divisions ds ON ds.id = b.ds_division_id
      LEFT JOIN towns t ON t.id = b.town_id
      LEFT JOIN gn_divisions gn ON gn.id = b.gn_division_id
      WHERE b.id = ?
    `)
    .get(Number(req.params.id));

  if (!row) return res.status(404).json({ error: 'BUSINESS_NOT_FOUND', message: 'Business not found.' });
  res.json(attachBusinessCategoryDetails(db, [row])[0]);
});

router.put(
  '/businesses/:id',
  businessUploader.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'photo1', maxCount: 1 },
    { name: 'photo2', maxCount: 1 },
    { name: 'featured_image', maxCount: 1 }
  ]),
  (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM businesses WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'BUSINESS_NOT_FOUND', message: 'Business not found.' });

    const b = req.body || {};
    const files = req.files || {};

    let logoUrl = existing.logo_url;
    let photo1Url = existing.photo1_url;
    let photo2Url = existing.photo2_url;
    let featuredImageUrl = existing.featured_image_url;

    if (files.logo?.[0]) {
      deleteUploadedFile(existing.logo_url);
      logoUrl = toUploadUrl(files.logo[0].path);
    }
    if (files.photo1?.[0]) {
      deleteUploadedFile(existing.photo1_url);
      photo1Url = toUploadUrl(files.photo1[0].path);
    }
    if (files.photo2?.[0]) {
      deleteUploadedFile(existing.photo2_url);
      photo2Url = toUploadUrl(files.photo2[0].path);
    }
    if (files.featured_image?.[0]) {
      deleteUploadedFile(existing.featured_image_url);
      featuredImageUrl = toUploadUrl(files.featured_image[0].path);
    }

    const mapsUrl = b.google_maps_url
      ? normalizeGoogleMapsLocation(b.google_maps_url)
      : existing.google_maps_url;
    const websiteUrl =
      b.website_url !== undefined ? sanitizeHttpUrl(b.website_url) : existing.website_url;

    const nextProvinceId = b.province_id ? Number(b.province_id) : existing.province_id;
    const nextDistrictId = b.district_id ? Number(b.district_id) : existing.district_id;
    const nextDsDivisionId = b.ds_division_id ? Number(b.ds_division_id) : existing.ds_division_id;
    const nextTownId = b.town_id ? Number(b.town_id) : existing.town_id;
    let nextGnDivisionId = existing.gn_division_id ?? null;
    if (b.gn_division_id !== undefined) {
      const rawGn = String(b.gn_division_id).trim();
      nextGnDivisionId = rawGn ? Number(rawGn) : null;
      if (rawGn) {
        const validGn = nextGnDivisionId
          ? db.prepare('SELECT id FROM gn_divisions WHERE id = ? AND ds_division_id = ?').get(nextGnDivisionId, nextDsDivisionId)
          : null;
        if (!validGn) {
          return res.status(400).json({
            error: 'INVALID_LOCATION_HIERARCHY',
            message: 'Selected DS Division and GN Division do not match.'
          });
        }
      }
    }

    db.prepare(`
      UPDATE businesses SET
        owner_name = ?, phone = ?, whatsapp = ?, email = ?,
        category_id = ?, subcategory_id = ?, business_name = ?, description = ?,
        province_id = ?, district_id = ?, ds_division_id = ?, town_id = ?, gn_division_id = ?,
        full_address = ?, google_maps_url = ?, website_url = ?,
        logo_url = ?, photo1_url = ?, photo2_url = ?, featured_image_url = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).run(
      b.owner_name !== undefined ? String(b.owner_name).trim() : existing.owner_name,
      b.phone !== undefined ? String(b.phone).trim() : existing.phone,
      b.whatsapp !== undefined ? formatSriLankaWhatsApp(b.whatsapp) || String(b.whatsapp).trim() : existing.whatsapp,
      b.email !== undefined ? String(b.email).trim().toLowerCase() : existing.email,
      b.category_id ? Number(b.category_id) : existing.category_id,
      b.subcategory_id !== undefined ? (b.subcategory_id ? Number(b.subcategory_id) : null) : existing.subcategory_id,
      b.business_name !== undefined ? String(b.business_name).trim() : existing.business_name,
      b.description !== undefined ? String(b.description).trim() : existing.description,
      nextProvinceId,
      nextDistrictId,
      nextDsDivisionId,
      nextTownId,
      nextGnDivisionId,
      b.full_address !== undefined ? String(b.full_address).trim() : existing.full_address,
      mapsUrl,
      websiteUrl,
      logoUrl,
      photo1Url,
      photo2Url,
      featuredImageUrl,
      id
    );

    if (
      b.category_ids !== undefined ||
      b.subcategory_ids !== undefined ||
      b.category_id !== undefined ||
      b.subcategory_id !== undefined
    ) {
      const existingCats = db
        .prepare('SELECT category_id FROM business_categories WHERE business_id = ? ORDER BY sort_order ASC, id ASC')
        .all(id)
        .map((r) => r.category_id);
      const existingSubs = db
        .prepare('SELECT subcategory_id FROM business_subcategories WHERE business_id = ? ORDER BY sort_order ASC, id ASC')
        .all(id)
        .map((r) => r.subcategory_id);

      const nextCats =
        b.category_ids !== undefined || b.category_id !== undefined
          ? parseIdList(b.category_id, b.category_ids)
          : existingCats.length > 0
            ? existingCats
            : [existing.category_id];
      const nextSubs =
        b.subcategory_ids !== undefined || b.subcategory_id !== undefined
          ? parseIdList(b.subcategory_id, b.subcategory_ids)
          : existingSubs;

      if (nextCats.length > 0) {
        const catSet = new Set(nextCats);
        const alignedSubs = nextSubs.filter((sid) => {
          const sRow = db.prepare('SELECT category_id FROM subcategories WHERE id = ?').get(sid);
          return sRow && catSet.has(sRow.category_id);
        });
        saveBusinessCategories(db, id, nextCats, alignedSubs);
      }
    }

    res.json({ ok: true });
  }
);

router.patch('/businesses/:id/status', async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { action, reason } = req.body || {};

  const business = db.prepare('SELECT * FROM businesses WHERE id = ?').get(id);
  if (!business) return res.status(404).json({ error: 'BUSINESS_NOT_FOUND', message: 'Business not found.' });

  const actionStatusMap = {
    approve: 'approved',
    reactivate: 'approved',
    reject: 'rejected',
    hide: 'hidden',
    unpublish: 'hidden',
    suspend: 'suspended'
  };

  const newStatus = actionStatusMap[action];
  if (!newStatus) {
    return res.status(400).json({ error: 'INVALID_ACTION', message: 'Invalid status action.' });
  }

  const rejectionReason = newStatus === 'rejected' ? String(reason || '').trim() : '';
  const approvedAt = newStatus === 'approved' ? new Date().toISOString() : business.approved_at;

  db.prepare(`
    UPDATE businesses
    SET status = ?, rejection_reason = ?, approved_at = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(newStatus, rejectionReason, approvedAt, id);

  const statusMessages = {
    approved: `Congratulations ${business.owner_name}! Your business "${business.business_name}" registration on AtoZlk Market Place has been APPROVED successfully.`,
    rejected: `Hello ${business.owner_name}, your business "${business.business_name}" registration on AtoZlk Market Place was not approved.${rejectionReason ? ` Reason: ${rejectionReason}` : ''}`,
    hidden: `Hello ${business.owner_name}, your business "${business.business_name}" has been temporarily hidden from AtoZlk Market Place.`,
    suspended: `Hello ${business.owner_name}, your business "${business.business_name}" on AtoZlk Market Place has been suspended. Please contact Admin.`
  };

  if (business.status !== newStatus) {
    try {
      await createWhatsAppNotification({
        eventType: `business_${newStatus}`,
        recipientRole: 'owner',
        recipientPhone: business.whatsapp || business.phone,
        recipientEmail: business.email,
        businessId: id,
        messageText: statusMessages[newStatus]
      });
    } catch (notifyErr) {
      console.error('[WhatsApp Notification Failed]', {
        eventType: `business_${newStatus}`,
        businessId: id,
        reason: notifyErr?.message || 'UNEXPECTED_ERROR'
      });
    }
  }

  res.json({ ok: true, status: newStatus });
});

router.patch('/businesses/:id/featured', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { is_featured, featured_order } = req.body || {};
  const business = db.prepare('SELECT id FROM businesses WHERE id = ?').get(id);
  if (!business) return res.status(404).json({ error: 'BUSINESS_NOT_FOUND', message: 'Business not found.' });

  db.prepare(`
    UPDATE businesses
    SET is_featured = ?, featured_order = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(is_featured ? 1 : 0, Number(featured_order) || 0, id);

  res.json({ ok: true });
});

router.post('/businesses/:id/image/:slot', businessUploader.single('image'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const slot = req.params.slot;
  const colMap = { logo: 'logo_url', photo1: 'photo1_url', photo2: 'photo2_url', featured: 'featured_image_url' };
  const col = colMap[slot];
  if (!col) return res.status(400).json({ error: 'INVALID_IMAGE_SLOT', message: 'Invalid image slot.' });
  if (!req.file) return res.status(400).json({ error: 'IMAGE_REQUIRED', message: 'Image file is required.' });

  const biz = db.prepare(`SELECT id, ${col} AS current_url FROM businesses WHERE id = ?`).get(id);
  if (!biz) return res.status(404).json({ error: 'BUSINESS_NOT_FOUND', message: 'Business not found.' });

  deleteUploadedFile(biz.current_url);
  const newUrl = toUploadUrl(req.file.path);
  db.prepare(`UPDATE businesses SET ${col} = ?, updated_at = datetime('now') WHERE id = ?`).run(newUrl, id);

  res.json({ ok: true, image_url: newUrl });
});

router.delete('/businesses/:id/image/:slot', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const slot = req.params.slot;
  const colMap = { logo: 'logo_url', photo1: 'photo1_url', photo2: 'photo2_url', featured: 'featured_image_url' };
  const col = colMap[slot];
  if (!col) return res.status(400).json({ error: 'INVALID_IMAGE_SLOT', message: 'Invalid image slot.' });

  const biz = db.prepare(`SELECT id, ${col} AS current_url FROM businesses WHERE id = ?`).get(id);
  if (!biz) return res.status(404).json({ error: 'BUSINESS_NOT_FOUND', message: 'Business not found.' });

  deleteUploadedFile(biz.current_url);
  db.prepare(`UPDATE businesses SET ${col} = '', updated_at = datetime('now') WHERE id = ?`).run(id);

  res.json({ ok: true });
});

router.delete('/businesses/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const biz = db.prepare('SELECT logo_url, photo1_url, photo2_url, featured_image_url FROM businesses WHERE id = ?').get(id);
  if (!biz) return res.status(404).json({ error: 'BUSINESS_NOT_FOUND', message: 'Business not found.' });

  deleteUploadedFile(biz.logo_url);
  deleteUploadedFile(biz.photo1_url);
  deleteUploadedFile(biz.photo2_url);
  deleteUploadedFile(biz.featured_image_url);
  db.prepare('DELETE FROM businesses WHERE id = ?').run(id);

  res.json({ ok: true });
});

// ---------- Owner Image Change Requests ----------

router.get('/image-requests', (req, res) => {
  const db = getDb();
  const status = req.query.status;
  const where = status && ['pending', 'approved', 'rejected'].includes(status) ? 'WHERE r.status = ?' : '';
  const rows = db
    .prepare(`
      SELECT r.*, b.business_name, b.owner_name, b.whatsapp, b.email
      FROM image_change_requests r
      JOIN businesses b ON b.id = r.business_id
      ${where}
      ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.created_at DESC, r.id DESC
    `)
    .all(...(where ? [status] : []));
  res.json(rows);
});

router.patch('/image-requests/:id', async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { action, admin_note } = req.body || {};

  if (!['approve', 'reject'].includes(action)) {
    return res.status(400).json({ error: 'INVALID_ACTION', message: 'Action must be approve or reject.' });
  }

  const reqRow = db
    .prepare(`
      SELECT r.*, b.business_name, b.owner_name, b.whatsapp, b.phone, b.email
      FROM image_change_requests r
      JOIN businesses b ON b.id = r.business_id
      WHERE r.id = ?
    `)
    .get(id);

  if (!reqRow) return res.status(404).json({ error: 'NOT_FOUND', message: 'Image change request not found.' });
  if (reqRow.status !== 'pending') {
    return res.status(400).json({ error: 'ALREADY_REVIEWED', message: 'This request has already been reviewed.' });
  }

  const colMap = { logo: 'logo_url', photo1: 'photo1_url', photo2: 'photo2_url' };
  const targetCol = colMap[reqRow.slot];

  if (action === 'approve') {
    db.exec('BEGIN');
    try {
      db.prepare(`UPDATE businesses SET ${targetCol} = ?, updated_at = datetime('now') WHERE id = ?`).run(
        reqRow.new_image_url,
        reqRow.business_id
      );
      db.prepare(`
        UPDATE image_change_requests
        SET status = 'approved', admin_note = ?, reviewed_at = datetime('now')
        WHERE id = ?
      `).run(String(admin_note || '').trim(), id);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    deleteUploadedFile(reqRow.old_image_url);
  } else {
    db.prepare(`
      UPDATE image_change_requests
      SET status = 'rejected', admin_note = ?, reviewed_at = datetime('now')
      WHERE id = ?
    `).run(String(admin_note || '').trim(), id);
    deleteUploadedFile(reqRow.new_image_url);
  }

  await createWhatsAppNotification({
    eventType: `owner_image_${action}d`,
    recipientRole: 'owner',
    recipientPhone: reqRow.whatsapp || reqRow.phone,
    recipientEmail: reqRow.email,
    businessId: reqRow.business_id,
    messageText:
      action === 'approve'
        ? `Hello ${reqRow.owner_name}, your ${reqRow.slot} image update for "${reqRow.business_name}" was APPROVED and is now live on AtoZlk Market Place.`
        : `Hello ${reqRow.owner_name}, your ${reqRow.slot} image update for "${reqRow.business_name}" was not approved.${admin_note ? ` Note: ${admin_note}` : ''}`
  });

  res.json({ ok: true, status: action === 'approve' ? 'approved' : 'rejected' });
});

// ---------- Categories & Subcategories ----------

router.get('/categories', (_req, res) => {
  const db = getDb();
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
  const subcategories = db.prepare('SELECT * FROM subcategories ORDER BY sort_order ASC, id ASC').all();
  res.json({ categories, subcategories });
});

router.post('/categories', categoryUploader.single('image'), (req, res) => {
  const db = getDb();
  const { name_en, name_si, name_ta, sort_order, is_active } = req.body || {};
  if (!name_en) return res.status(400).json({ error: 'NAME_REQUIRED', message: 'Category English name is required.' });

  const slug = slugify(name_en);
  const imageUrl = req.file ? toUploadUrl(req.file.path) : '';
  const info = db
    .prepare(`
      INSERT INTO categories (slug, name_en, name_si, name_ta, image_url, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      slug,
      String(name_en).trim(),
      String(name_si || name_en).trim(),
      String(name_ta || name_en).trim(),
      imageUrl,
      Number(sort_order) || 0,
      is_active === '0' || is_active === false ? 0 : 1
    );

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.put('/categories/:id', categoryUploader.single('image'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  if (!cat) return res.status(404).json({ error: 'NOT_FOUND', message: 'Category not found.' });

  const { name_en, name_si, name_ta, sort_order, is_active } = req.body || {};
  let imageUrl = cat.image_url;
  if (req.file) {
    deleteUploadedFile(cat.image_url);
    imageUrl = toUploadUrl(req.file.path);
  }

  db.prepare(`
    UPDATE categories
    SET name_en = ?, name_si = ?, name_ta = ?, image_url = ?, sort_order = ?, is_active = ?
    WHERE id = ?
  `).run(
    name_en !== undefined ? String(name_en).trim() : cat.name_en,
    name_si !== undefined ? String(name_si).trim() : cat.name_si,
    name_ta !== undefined ? String(name_ta).trim() : cat.name_ta,
    imageUrl,
    sort_order !== undefined ? Number(sort_order) : cat.sort_order,
    is_active !== undefined ? (is_active === '0' || is_active === false || is_active === 0 ? 0 : 1) : cat.is_active,
    id
  );

  res.json({ ok: true, image_url: imageUrl });
});

router.delete('/categories/:id/image', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  if (!cat) return res.status(404).json({ error: 'NOT_FOUND', message: 'Category not found.' });

  deleteUploadedFile(cat.image_url);
  db.prepare("UPDATE categories SET image_url = '' WHERE id = ?").run(id);
  res.json({ ok: true });
});

router.delete('/categories/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const used = db.prepare('SELECT COUNT(*) AS c FROM businesses WHERE category_id = ?').get(id).c;
  if (used > 0) {
    return res.status(400).json({
      error: 'CATEGORY_IN_USE',
      message: 'Cannot delete a category that still has businesses assigned.'
    });
  }
  const cat = db.prepare('SELECT image_url FROM categories WHERE id = ?').get(id);
  if (!cat) return res.status(404).json({ error: 'NOT_FOUND', message: 'Category not found.' });
  deleteUploadedFile(cat.image_url);
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Subcategories
router.get('/subcategories', (req, res) => {
  const db = getDb();
  const catId = Number(req.query.categoryId);
  if (catId) {
    return res.json(db.prepare('SELECT * FROM subcategories WHERE category_id = ? ORDER BY sort_order ASC, id ASC').all(catId));
  }
  res.json(db.prepare('SELECT * FROM subcategories ORDER BY category_id ASC, sort_order ASC, id ASC').all());
});

router.post('/subcategories', subcategoryUploader.single('image'), (req, res) => {
  const db = getDb();
  const { category_id, name_en, name_si, name_ta, sort_order, is_active } = req.body || {};
  if (!Number(category_id) || !name_en) {
    return res.status(400).json({ error: 'INVALID_INPUT', message: 'Category ID and subcategory name are required.' });
  }
  const imageUrl = req.file ? toUploadUrl(req.file.path) : '';
  const info = db
    .prepare(`
      INSERT INTO subcategories (category_id, slug, name_en, name_si, name_ta, image_url, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      Number(category_id),
      slugify(name_en),
      String(name_en).trim(),
      String(name_si || name_en).trim(),
      String(name_ta || name_en).trim(),
      imageUrl,
      Number(sort_order) || 0,
      is_active === '0' || is_active === false ? 0 : 1
    );
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.put('/subcategories/:id', subcategoryUploader.single('image'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid subcategory ID.' });
  }
  const sub = db.prepare('SELECT * FROM subcategories WHERE id = ?').get(id);
  if (!sub) return res.status(404).json({ error: 'NOT_FOUND', message: 'Subcategory not found.' });

  const { category_id, name_en, name_si, name_ta, sort_order, is_active } = req.body || {};
  let imageUrl = sub.image_url;
  if (req.file) {
    deleteUploadedFile(sub.image_url);
    imageUrl = toUploadUrl(req.file.path);
  }

  db.prepare(`
    UPDATE subcategories
    SET category_id = ?, name_en = ?, name_si = ?, name_ta = ?, image_url = ?, sort_order = ?, is_active = ?
    WHERE id = ?
  `).run(
    category_id ? Number(category_id) : sub.category_id,
    name_en !== undefined ? String(name_en).trim() : sub.name_en,
    name_si !== undefined ? String(name_si).trim() : sub.name_si,
    name_ta !== undefined ? String(name_ta).trim() : sub.name_ta,
    imageUrl,
    sort_order !== undefined ? Number(sort_order) : sub.sort_order,
    is_active !== undefined ? (is_active === '0' || is_active === false || is_active === 0 ? 0 : 1) : sub.is_active,
    id
  );
  res.json({ ok: true, image_url: imageUrl });
});

router.delete('/subcategories/:id/image', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid subcategory ID.' });
  }
  const sub = db.prepare('SELECT * FROM subcategories WHERE id = ?').get(id);
  if (!sub) return res.status(404).json({ error: 'NOT_FOUND', message: 'Subcategory not found.' });

  deleteUploadedFile(sub.image_url);
  db.prepare("UPDATE subcategories SET image_url = '' WHERE id = ?").run(id);
  res.json({ ok: true });
});

router.delete('/subcategories/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const sub = db.prepare('SELECT image_url FROM subcategories WHERE id = ?').get(id);
  if (!sub) return res.status(404).json({ error: 'NOT_FOUND', message: 'Subcategory not found.' });
  deleteUploadedFile(sub.image_url);
  db.prepare('DELETE FROM subcategories WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ---------- Location Management ----------

router.get('/locations', (_req, res) => {
  const db = getDb();
  res.json({
    provinces: db.prepare('SELECT * FROM provinces ORDER BY sort_order ASC, name_en ASC').all(),
    districts: db.prepare('SELECT * FROM districts ORDER BY province_id ASC, sort_order ASC, name_en ASC').all(),
    dsDivisions: db.prepare('SELECT * FROM ds_divisions ORDER BY district_id ASC, sort_order ASC, name_en ASC').all(),
    towns: db.prepare('SELECT * FROM towns ORDER BY ds_division_id ASC, sort_order ASC, name_en ASC').all(),
    gnDivisionsCount: db.prepare('SELECT COUNT(*) AS count FROM gn_divisions').get().count
  });
});

router.get('/locations/gn-divisions', (req, res) => {
  const db = getDb();
  const dsDivisionId = Number(req.query.dsDivisionId);
  if (!dsDivisionId) return res.json([]);
  res.json(
    db
      .prepare('SELECT * FROM gn_divisions WHERE ds_division_id = ? ORDER BY sort_order ASC, name_en ASC')
      .all(dsDivisionId)
  );
});

router.post('/locations/provinces', (req, res) => {
  const db = getDb();
  const { name_en, name_si, name_ta } = req.body || {};
  if (!name_en) return res.status(400).json({ error: 'NAME_REQUIRED' });
  const info = db
    .prepare('INSERT INTO provinces (name_en, name_si, name_ta) VALUES (?, ?, ?)')
    .run(String(name_en).trim(), String(name_si || name_en).trim(), String(name_ta || name_en).trim());
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.post('/locations/districts', (req, res) => {
  const db = getDb();
  const { province_id, name_en, name_si, name_ta } = req.body || {};
  if (!Number(province_id) || !name_en) return res.status(400).json({ error: 'INVALID_INPUT' });
  const info = db
    .prepare('INSERT INTO districts (province_id, name_en, name_si, name_ta) VALUES (?, ?, ?, ?)')
    .run(Number(province_id), String(name_en).trim(), String(name_si || name_en).trim(), String(name_ta || name_en).trim());
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.post('/locations/ds-divisions', (req, res) => {
  const db = getDb();
  const { district_id, name_en, name_si, name_ta } = req.body || {};
  if (!Number(district_id) || !name_en) return res.status(400).json({ error: 'INVALID_INPUT' });
  const info = db
    .prepare('INSERT INTO ds_divisions (district_id, name_en, name_si, name_ta) VALUES (?, ?, ?, ?)')
    .run(Number(district_id), String(name_en).trim(), String(name_si || name_en).trim(), String(name_ta || name_en).trim());
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.post('/locations/towns', (req, res) => {
  const db = getDb();
  const { ds_division_id, name_en, name_si, name_ta } = req.body || {};
  if (!Number(ds_division_id) || !name_en) return res.status(400).json({ error: 'INVALID_INPUT' });
  const info = db
    .prepare('INSERT INTO towns (ds_division_id, name_en, name_si, name_ta) VALUES (?, ?, ?, ?)')
    .run(Number(ds_division_id), String(name_en).trim(), String(name_si || name_en).trim(), String(name_ta || name_en).trim());
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.post('/locations/gn-divisions', (req, res) => {
  const db = getDb();
  const { ds_division_id, gn_code, name_en, name_si, name_ta } = req.body || {};
  if (!Number(ds_division_id) || !name_en) return res.status(400).json({ error: 'INVALID_INPUT' });
  const cleanName = String(name_en).trim();
  const code = String(gn_code || `CUSTOM-${Date.now()}`).trim();
  const info = db
    .prepare('INSERT INTO gn_divisions (ds_division_id, gn_code, name_en, name_si, name_ta) VALUES (?, ?, ?, ?, ?)')
    .run(Number(ds_division_id), code, cleanName, String(name_si || cleanName).trim(), String(name_ta || cleanName).trim());
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.delete('/locations/:type/:id', (req, res) => {
  const db = getDb();
  const tableMap = {
    provinces: 'provinces',
    districts: 'districts',
    'ds-divisions': 'ds_divisions',
    towns: 'towns',
    'gn-divisions': 'gn_divisions'
  };
  const table = tableMap[req.params.type];
  if (!table) return res.status(400).json({ error: 'INVALID_LOCATION_TYPE' });
  try {
    db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(Number(req.params.id));
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'LOCATION_IN_USE', message: 'Location is currently used by businesses.' });
  }
});

// ---------- Site Image Management (Hero, Promo, About) ----------

router.get('/site-images', (_req, res) => {
  const db = getDb();
  res.json(db.prepare('SELECT * FROM site_images ORDER BY section ASC, sort_order ASC, id ASC').all());
});

router.post('/site-images', siteImageUploader.single('image'), (req, res) => {
  const db = getDb();
  const { slot_key, section, title_en, title_si, title_ta, caption_en, caption_si, caption_ta, link_url, sort_order } =
    req.body || {};

  if (!['hero', 'promo', 'about'].includes(section) || !req.file) {
    return res.status(400).json({ error: 'INVALID_INPUT', message: 'Section (hero/promo/about) and image are required.' });
  }

  const key = slugify(slot_key || `${section}-${Date.now()}`);
  const imageUrl = toUploadUrl(req.file.path);

  const info = db
    .prepare(`
      INSERT INTO site_images
        (slot_key, section, title_en, title_si, title_ta, caption_en, caption_si, caption_ta, image_url, link_url, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `)
    .run(
      key,
      section,
      String(title_en || '').trim(),
      String(title_si || title_en || '').trim(),
      String(title_ta || title_en || '').trim(),
      String(caption_en || '').trim(),
      String(caption_si || caption_en || '').trim(),
      String(caption_ta || caption_en || '').trim(),
      imageUrl,
      String(link_url || '').trim(),
      Number(sort_order) || 0
    );

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), image_url: imageUrl });
});

router.put('/site-images/:id', siteImageUploader.single('image'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const item = db.prepare('SELECT * FROM site_images WHERE id = ?').get(id);
  if (!item) return res.status(404).json({ error: 'NOT_FOUND', message: 'Site image not found.' });

  const b = req.body || {};
  let imageUrl = item.image_url;
  if (req.file) {
    deleteUploadedFile(item.image_url);
    imageUrl = toUploadUrl(req.file.path);
  }

  db.prepare(`
    UPDATE site_images SET
      title_en = ?, title_si = ?, title_ta = ?,
      caption_en = ?, caption_si = ?, caption_ta = ?,
      image_url = ?, link_url = ?, sort_order = ?, is_active = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.title_en !== undefined ? String(b.title_en).trim() : item.title_en,
    b.title_si !== undefined ? String(b.title_si).trim() : item.title_si,
    b.title_ta !== undefined ? String(b.title_ta).trim() : item.title_ta,
    b.caption_en !== undefined ? String(b.caption_en).trim() : item.caption_en,
    b.caption_si !== undefined ? String(b.caption_si).trim() : item.caption_si,
    b.caption_ta !== undefined ? String(b.caption_ta).trim() : item.caption_ta,
    imageUrl,
    b.link_url !== undefined ? String(b.link_url).trim() : item.link_url,
    b.sort_order !== undefined ? Number(b.sort_order) : item.sort_order,
    b.is_active !== undefined ? (b.is_active === '0' || b.is_active === false || b.is_active === 0 ? 0 : 1) : item.is_active,
    id
  );

  res.json({ ok: true, image_url: imageUrl });
});

router.delete('/site-images/:id/image', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const item = db.prepare('SELECT * FROM site_images WHERE id = ?').get(id);
  if (!item) return res.status(404).json({ error: 'NOT_FOUND' });
  deleteUploadedFile(item.image_url);
  db.prepare("UPDATE site_images SET image_url = '', updated_at = datetime('now') WHERE id = ?").run(id);
  res.json({ ok: true });
});

router.delete('/site-images/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const item = db.prepare('SELECT * FROM site_images WHERE id = ?').get(id);
  if (!item) return res.status(404).json({ error: 'NOT_FOUND' });
  deleteUploadedFile(item.image_url);
  db.prepare('DELETE FROM site_images WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ---------- Advertisements ----------

router.get('/advertisements', (_req, res) => {
  const db = getDb();
  res.json(db.prepare('SELECT * FROM advertisements ORDER BY sort_order ASC, id DESC').all());
});

router.post('/advertisements', adUploader.single('image'), (req, res) => {
  const db = getDb();
  const { title, advertiser_name, description, target_url, start_date, end_date, is_published, sort_order } =
    req.body || {};

  if (!title || !req.file) {
    return res.status(400).json({ error: 'INVALID_AD', message: 'Advertisement title and image are required.' });
  }

  const imageUrl = toUploadUrl(req.file.path);
  const info = db
    .prepare(`
      INSERT INTO advertisements
        (title, advertiser_name, description, image_url, target_url, start_date, end_date, is_published, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      String(title).trim(),
      String(advertiser_name || '').trim(),
      String(description || '').trim(),
      imageUrl,
      target_url ? sanitizeHttpUrl(target_url) : '',
      String(start_date || '').trim(),
      String(end_date || '').trim(),
      is_published === '0' || is_published === false ? 0 : 1,
      Number(sort_order) || 0
    );

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), image_url: imageUrl });
});

router.put('/advertisements/:id', adUploader.single('image'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const ad = db.prepare('SELECT * FROM advertisements WHERE id = ?').get(id);
  if (!ad) return res.status(404).json({ error: 'NOT_FOUND', message: 'Advertisement not found.' });

  const b = req.body || {};
  let imageUrl = ad.image_url;
  if (req.file) {
    deleteUploadedFile(ad.image_url);
    imageUrl = toUploadUrl(req.file.path);
  }

  db.prepare(`
    UPDATE advertisements SET
      title = ?, advertiser_name = ?, description = ?, image_url = ?, target_url = ?,
      start_date = ?, end_date = ?, is_published = ?, sort_order = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.title !== undefined ? String(b.title).trim() : ad.title,
    b.advertiser_name !== undefined ? String(b.advertiser_name).trim() : ad.advertiser_name,
    b.description !== undefined ? String(b.description).trim() : ad.description,
    imageUrl,
    b.target_url !== undefined ? sanitizeHttpUrl(b.target_url) : ad.target_url,
    b.start_date !== undefined ? String(b.start_date).trim() : ad.start_date,
    b.end_date !== undefined ? String(b.end_date).trim() : ad.end_date,
    b.is_published !== undefined ? (b.is_published === '0' || b.is_published === false || b.is_published === 0 ? 0 : 1) : ad.is_published,
    b.sort_order !== undefined ? Number(b.sort_order) : ad.sort_order,
    id
  );

  res.json({ ok: true, image_url: imageUrl });
});

router.delete('/advertisements/:id/image', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const ad = db.prepare('SELECT * FROM advertisements WHERE id = ?').get(id);
  if (!ad) return res.status(404).json({ error: 'NOT_FOUND' });
  deleteUploadedFile(ad.image_url);
  db.prepare("UPDATE advertisements SET image_url = '', updated_at = datetime('now') WHERE id = ?").run(id);
  res.json({ ok: true });
});

router.delete('/advertisements/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const ad = db.prepare('SELECT * FROM advertisements WHERE id = ?').get(id);
  if (!ad) return res.status(404).json({ error: 'NOT_FOUND' });
  deleteUploadedFile(ad.image_url);
  db.prepare('DELETE FROM advertisements WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ---------- Reviews ----------

router.get('/reviews', (_req, res) => {
  const db = getDb();
  res.json(
    db
      .prepare(`
        SELECT r.*, b.business_name
        FROM reviews r
        JOIN businesses b ON b.id = r.business_id
        ORDER BY r.created_at DESC, r.id DESC
      `)
      .all()
  );
});

router.patch('/reviews/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const status = req.body?.status;
  if (!['published', 'hidden'].includes(status)) {
    return res.status(400).json({ error: 'INVALID_STATUS' });
  }
  db.prepare('UPDATE reviews SET status = ? WHERE id = ?').run(status, id);
  res.json({ ok: true });
});

router.delete('/reviews/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM reviews WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ---------- Reports ----------

router.get('/reports', (_req, res) => {
  const db = getDb();
  res.json(
    db
      .prepare(`
        SELECT rp.*, b.business_name, b.status AS business_status
        FROM reports rp
        JOIN businesses b ON b.id = rp.business_id
        ORDER BY CASE rp.status WHEN 'open' THEN 0 ELSE 1 END, rp.created_at DESC, rp.id DESC
      `)
      .all()
  );
});

router.patch('/reports/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { status, admin_note } = req.body || {};
  if (!['open', 'resolved', 'dismissed'].includes(status)) {
    return res.status(400).json({ error: 'INVALID_STATUS' });
  }
  const resolvedAt = status === 'open' ? null : new Date().toISOString();
  db.prepare('UPDATE reports SET status = ?, admin_note = ?, resolved_at = ? WHERE id = ?').run(
    status,
    String(admin_note || '').trim(),
    resolvedAt,
    id
  );
  res.json({ ok: true });
});

router.delete('/reports/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM reports WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ---------- Notifications ----------

router.get('/notifications', (_req, res) => {
  const db = getDb();
  res.json(
    db
      .prepare(`
        SELECT n.*, b.business_name
        FROM notifications n
        LEFT JOIN businesses b ON b.id = n.business_id
        ORDER BY n.created_at DESC, n.id DESC
        LIMIT 150
      `)
      .all()
  );
});

router.patch('/notifications/:id/mark-sent', (req, res) => {
  const db = getDb();
  db.prepare("UPDATE notifications SET status = 'sent', sent_at = datetime('now') WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
});

router.delete('/notifications/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM notifications WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ---------- Admin Settings ----------

router.get('/settings', (req, res) => {
  const db = getDb();
  const settingsRows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  for (const r of settingsRows) settings[r.key] = r.value;
  res.json({
    admin: req.admin,
    settings,
    smtpConfigured: Boolean(config.smtp.host && config.smtp.user && config.smtp.pass),
    whatsappWebhookConfigured: Boolean(config.whatsapp.webhookUrl || config.whatsapp.apiToken)
  });
});

router.put('/settings', (req, res) => {
  const db = getDb();
  const { name, phone, whatsapp, email, settings } = req.body || {};

  if (name || phone || whatsapp || email) {
    db.prepare(`
      UPDATE admins
      SET name = ?, phone = ?, whatsapp = ?, email = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name ? String(name).trim() : req.admin.name,
      phone ? String(phone).trim() : req.admin.phone,
      whatsapp ? String(whatsapp).trim() : req.admin.whatsapp,
      email ? String(email).trim().toLowerCase() : req.admin.email,
      req.admin.id
    );
  }

  if (settings && typeof settings === 'object') {
    const upsert = db.prepare(`
      INSERT INTO settings (key, value, updated_at)
      VALUES (?, ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
    `);
    for (const [k, v] of Object.entries(settings)) {
      if (/^[a-z0-9_]+$/i.test(k)) {
        upsert.run(k, String(v));
      }
    }
  }

  res.json({ ok: true });
});

router.put('/settings/password', (req, res) => {
  const db = getDb();
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || String(newPassword).length < 8) {
    return res.status(400).json({
      error: 'INVALID_PASSWORD',
      message: 'Current password and a new password (min 8 chars) are required.'
    });
  }

  const admin = db.prepare('SELECT id, password_hash FROM admins WHERE id = ?').get(req.admin.id);
  if (!admin || !verifyPassword(currentPassword, admin.password_hash)) {
    return res.status(401).json({ error: 'INVALID_CURRENT_PASSWORD', message: 'Current password is incorrect.' });
  }

  db.prepare("UPDATE admins SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
    hashPassword(newPassword),
    req.admin.id
  );
  res.json({ ok: true, message: 'Password updated successfully.' });
});

module.exports = router;
