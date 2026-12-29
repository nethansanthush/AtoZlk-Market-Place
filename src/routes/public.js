const express = require('express');
const { getDb } = require('../db/database');
const {
  hashPassword,
  formatSriLankaWhatsApp,
  sanitizeHttpUrl,
  normalizeGoogleMapsLocation
} = require('../utils/security');
const { createUploader, toUploadUrl, deleteUploadedFile } = require('../utils/upload');
const { createWhatsAppNotification, buildWhatsAppUrl, getAdminWhatsAppContact } = require('../utils/whatsapp');
const { createRateLimiter, ADMIN_COOKIE, getValidSession } = require('../middleware/auth');
const {
  parseIdList,
  validateOwnerCategorySelection,
  saveBusinessCategories,
  attachBusinessCategoryDetails
} = require('../utils/businessCategories');

const router = express.Router();
const businessUploader = createUploader('businesses');

const registerLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 20, keyPrefix: 'reg' });
const feedbackLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 30, keyPrefix: 'fb' });

function sanitizeBusinessRow(row) {
  if (!row) return null;
  const { owner_password_hash, ...safe } = row;
  return {
    ...safe,
    whatsapp_url: buildWhatsAppUrl(
      safe.whatsapp,
      `Hello ${safe.business_name}, I found your business on AtoZlk Market Place.`
    )
  };
}

router.get('/bootstrap', (req, res) => {
  const db = getDb();
  const isAdmin = Boolean(getValidSession(req, ADMIN_COOKIE, 'admin'));
  const categories = db
    .prepare('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all();
  const subcategories = db
    .prepare('SELECT * FROM subcategories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all();

  const catCounts = db
    .prepare(`
      SELECT category_id, COUNT(DISTINCT business_id) AS cnt
      FROM (
        SELECT bc.category_id, bc.business_id
        FROM business_categories bc
        JOIN businesses b ON b.id = bc.business_id
        WHERE b.status = 'approved'
        UNION
        SELECT b.category_id, b.id AS business_id
        FROM businesses b
        WHERE b.status = 'approved'
      )
      GROUP BY category_id
    `)
    .all();
  const countMap = new Map(catCounts.map((r) => [r.category_id, r.cnt]));

  const subsByCat = new Map();
  for (const sub of subcategories) {
    if (!subsByCat.has(sub.category_id)) subsByCat.set(sub.category_id, []);
    subsByCat.get(sub.category_id).push(sub);
  }

  const enrichedCategories = categories.map((c) => ({
    ...c,
    business_count: countMap.get(c.id) || 0,
    subcategories: subsByCat.get(c.id) || []
  }));

  const provinces = db.prepare('SELECT * FROM provinces ORDER BY sort_order ASC, name_en ASC').all();
  const siteImages = db
    .prepare('SELECT * FROM site_images WHERE is_active = 1 ORDER BY section ASC, sort_order ASC, id ASC')
    .all();

  const today = new Date().toISOString().slice(0, 10);
  const advertisements = db
    .prepare(`
      SELECT * FROM advertisements
      WHERE is_published = 1
        AND (start_date = '' OR start_date <= ?)
        AND (end_date = '' OR end_date >= ?)
      ORDER BY sort_order ASC, id DESC
    `)
    .all(today, today);

  const featuredBusinesses = db
    .prepare(`
      SELECT b.id, b.business_name, b.description, b.owner_name, b.phone, b.whatsapp, b.email,
             b.category_id, b.subcategory_id, b.province_id, b.district_id, b.ds_division_id, b.town_id,
             b.full_address, b.google_maps_url, b.website_url, b.logo_url, b.photo1_url, b.photo2_url,
             b.is_featured, b.featured_order, b.featured_image_url, b.created_at,
             c.name_en AS category_en, c.name_si AS category_si, c.name_ta AS category_ta,
             sc.name_en AS subcategory_en, sc.name_si AS subcategory_si, sc.name_ta AS subcategory_ta,
             p.name_en AS province_en, p.name_si AS province_si, p.name_ta AS province_ta,
             d.name_en AS district_en, d.name_si AS district_si, d.name_ta AS district_ta,
             ds.name_en AS ds_division_en, t.name_en AS town_en,
             COALESCE((SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.business_id = b.id AND r.status = 'published'), 0) AS avg_rating,
             COALESCE((SELECT COUNT(*) FROM reviews r WHERE r.business_id = b.id AND r.status = 'published'), 0) AS review_count
      FROM businesses b
      JOIN categories c ON c.id = b.category_id
      LEFT JOIN subcategories sc ON sc.id = b.subcategory_id
      JOIN provinces p ON p.id = b.province_id
      JOIN districts d ON d.id = b.district_id
      JOIN ds_divisions ds ON ds.id = b.ds_division_id
      JOIN towns t ON t.id = b.town_id
      WHERE b.status = 'approved' AND b.is_featured = 1
      ORDER BY b.featured_order ASC, b.id DESC
      LIMIT 12
    `)
    .all()
    .map(sanitizeBusinessRow);

  const adminContact = getAdminWhatsAppContact();
  const adInquiryMessage =
    'Hello Admin (AtoZlk Market Place), I would like to request information about advertising my business on AtoZlk Market Place.';

  res.json({
    isAdmin,
    categories: enrichedCategories,
    provinces,
    siteImages,
    advertisements,
    featuredBusinesses: attachBusinessCategoryDetails(db, featuredBusinesses),
    adminContact: {
      name: adminContact.name,
      phone: adminContact.phone,
      whatsapp: adminContact.whatsapp,
      email: adminContact.email,
      adWhatsAppUrl: buildWhatsAppUrl(adminContact.whatsapp, adInquiryMessage)
    }
  });
});

// Dependent Location Endpoints
router.get('/locations/provinces', (_req, res) => {
  const db = getDb();
  res.json(db.prepare('SELECT * FROM provinces ORDER BY sort_order ASC, name_en ASC').all());
});

router.get('/locations/districts', (req, res) => {
  const db = getDb();
  const provinceId = Number(req.query.provinceId);
  if (!provinceId) return res.json([]);
  res.json(
    db.prepare('SELECT * FROM districts WHERE province_id = ? ORDER BY sort_order ASC, name_en ASC').all(provinceId)
  );
});

router.get('/locations/ds-divisions', (req, res) => {
  const db = getDb();
  const districtId = Number(req.query.districtId);
  if (!districtId) return res.json([]);
  res.json(
    db.prepare('SELECT * FROM ds_divisions WHERE district_id = ? ORDER BY sort_order ASC, name_en ASC').all(districtId)
  );
});

router.get('/locations/towns', (req, res) => {
  const db = getDb();
  const dsDivisionId = Number(req.query.dsDivisionId);
  if (!dsDivisionId) return res.json([]);
  res.json(
    db.prepare('SELECT * FROM towns WHERE ds_division_id = ? ORDER BY sort_order ASC, name_en ASC').all(dsDivisionId)
  );
});

router.get('/locations/gn-divisions', (req, res) => {
  const db = getDb();
  const dsDivisionId = Number(req.query.dsDivisionId);
  if (!dsDivisionId) return res.json([]);
  res.json(
    db
      .prepare('SELECT id, ds_division_id, gn_code, name_en, name_si, name_ta, sort_order FROM gn_divisions WHERE ds_division_id = ? ORDER BY sort_order ASC, name_en ASC')
      .all(dsDivisionId)
  );
});

router.get('/businesses', (req, res) => {
  const db = getDb();
  const { q, categoryId, subcategoryId, provinceId, districtId, dsDivisionId, townId, gnDivisionId, featured, sort } = req.query;

  const where = ["b.status = 'approved'"];
  const params = [];

  if (q && String(q).trim()) {
    const term = `%${String(q).trim()}%`;
    where.push(
      "(b.business_name LIKE ? OR b.description LIKE ? OR b.full_address LIKE ? OR t.name_en LIKE ? OR COALESCE(gn.name_en, '') LIKE ? OR c.name_en LIKE ? OR EXISTS (SELECT 1 FROM business_categories bc JOIN categories c2 ON c2.id = bc.category_id WHERE bc.business_id = b.id AND c2.name_en LIKE ?))"
    );
    params.push(term, term, term, term, term, term, term);
  }
  if (Number(categoryId)) {
    const cid = Number(categoryId);
    where.push(
      '(b.category_id = ? OR EXISTS (SELECT 1 FROM business_categories bc WHERE bc.business_id = b.id AND bc.category_id = ?))'
    );
    params.push(cid, cid);
  }
  if (Number(subcategoryId)) {
    const sid = Number(subcategoryId);
    where.push(
      '(b.subcategory_id = ? OR EXISTS (SELECT 1 FROM business_subcategories bsc WHERE bsc.business_id = b.id AND bsc.subcategory_id = ?))'
    );
    params.push(sid, sid);
  }
  if (Number(provinceId)) {
    where.push('b.province_id = ?');
    params.push(Number(provinceId));
  }
  if (Number(districtId)) {
    where.push('b.district_id = ?');
    params.push(Number(districtId));
  }
  if (Number(dsDivisionId)) {
    where.push('b.ds_division_id = ?');
    params.push(Number(dsDivisionId));
  }
  if (Number(townId)) {
    where.push('b.town_id = ?');
    params.push(Number(townId));
  }
  if (Number(gnDivisionId)) {
    where.push('b.gn_division_id = ?');
    params.push(Number(gnDivisionId));
  }
  if (featured === '1') {
    where.push('b.is_featured = 1');
  }

  let orderBy = 'b.is_featured DESC, b.featured_order ASC, b.created_at DESC';
  if (sort === 'rating') {
    orderBy = 'avg_rating DESC, review_count DESC, b.created_at DESC';
  } else if (sort === 'newest') {
    orderBy = 'b.created_at DESC';
  }

  const sql = `
    SELECT b.id, b.business_name, b.description, b.owner_name, b.phone, b.whatsapp, b.email,
           b.category_id, b.subcategory_id, b.province_id, b.district_id, b.ds_division_id, b.town_id, b.gn_division_id,
           b.full_address, b.google_maps_url, b.website_url, b.logo_url, b.photo1_url, b.photo2_url,
           b.is_featured, b.featured_order, b.featured_image_url, b.views_count, b.created_at,
           c.name_en AS category_en, c.name_si AS category_si, c.name_ta AS category_ta,
           sc.name_en AS subcategory_en, sc.name_si AS subcategory_si, sc.name_ta AS subcategory_ta,
           p.name_en AS province_en, p.name_si AS province_si, p.name_ta AS province_ta,
           d.name_en AS district_en, d.name_si AS district_si, d.name_ta AS district_ta,
           ds.name_en AS ds_division_en, ds.name_si AS ds_division_si, ds.name_ta AS ds_division_ta,
           t.name_en AS town_en,
           gn.gn_code AS gn_division_code, gn.name_en AS gn_division_en, gn.name_si AS gn_division_si, gn.name_ta AS gn_division_ta,
           COALESCE((SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.business_id = b.id AND r.status = 'published'), 0) AS avg_rating,
           COALESCE((SELECT COUNT(*) FROM reviews r WHERE r.business_id = b.id AND r.status = 'published'), 0) AS review_count
    FROM businesses b
    JOIN categories c ON c.id = b.category_id
    LEFT JOIN subcategories sc ON sc.id = b.subcategory_id
    JOIN provinces p ON p.id = b.province_id
    JOIN districts d ON d.id = b.district_id
    JOIN ds_divisions ds ON ds.id = b.ds_division_id
    JOIN towns t ON t.id = b.town_id
    LEFT JOIN gn_divisions gn ON gn.id = b.gn_division_id
    WHERE ${where.join(' AND ')}
    ORDER BY ${orderBy}
    LIMIT 100
  `;

  const rows = attachBusinessCategoryDetails(db, db.prepare(sql).all(...params).map(sanitizeBusinessRow));
  res.json(rows);
});

router.get('/businesses/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid business ID.' });

  const business = db
    .prepare(`
      SELECT b.id, b.business_name, b.description, b.owner_name, b.phone, b.whatsapp, b.email,
             b.category_id, b.subcategory_id, b.province_id, b.district_id, b.ds_division_id, b.town_id, b.gn_division_id,
             b.full_address, b.google_maps_url, b.website_url, b.logo_url, b.photo1_url, b.photo2_url,
             b.is_featured, b.featured_order, b.featured_image_url, b.views_count, b.created_at,
             c.name_en AS category_en, c.name_si AS category_si, c.name_ta AS category_ta,
             sc.name_en AS subcategory_en, sc.name_si AS subcategory_si, sc.name_ta AS subcategory_ta,
             p.name_en AS province_en, p.name_si AS province_si, p.name_ta AS province_ta,
             d.name_en AS district_en, d.name_si AS district_si, d.name_ta AS district_ta,
             ds.name_en AS ds_division_en, ds.name_si AS ds_division_si, ds.name_ta AS ds_division_ta,
             t.name_en AS town_en,
             gn.gn_code AS gn_division_code, gn.name_en AS gn_division_en, gn.name_si AS gn_division_si, gn.name_ta AS gn_division_ta
      FROM businesses b
      JOIN categories c ON c.id = b.category_id
      LEFT JOIN subcategories sc ON sc.id = b.subcategory_id
      JOIN provinces p ON p.id = b.province_id
      JOIN districts d ON d.id = b.district_id
      JOIN ds_divisions ds ON ds.id = b.ds_division_id
      JOIN towns t ON t.id = b.town_id
      LEFT JOIN gn_divisions gn ON gn.id = b.gn_division_id
      WHERE b.id = ? AND b.status = 'approved'
    `)
    .get(id);

  if (!business) {
    return res.status(404).json({ error: 'BUSINESS_NOT_FOUND', message: 'Approved business not found.' });
  }

  db.prepare('UPDATE businesses SET views_count = views_count + 1 WHERE id = ?').run(id);

  const reviews = db
    .prepare(`
      SELECT id, reviewer_name, rating, comment, created_at
      FROM reviews
      WHERE business_id = ? AND status = 'published'
      ORDER BY created_at DESC, id DESC
    `)
    .all(id);

  const stats = db
    .prepare("SELECT COALESCE(ROUND(AVG(rating), 1), 0) AS avg_rating, COUNT(*) AS review_count FROM reviews WHERE business_id = ? AND status = 'published'")
    .get(id);

  const [enriched] = attachBusinessCategoryDetails(db, [sanitizeBusinessRow(business)]);

  res.json({
    ...enriched,
    avg_rating: stats.avg_rating,
    review_count: stats.review_count,
    reviews
  });
});

router.post(
  '/businesses/register',
  registerLimiter,
  businessUploader.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'photo1', maxCount: 1 },
    { name: 'photo2', maxCount: 1 }
  ]),
  async (req, res) => {
    const db = getDb();
    const b = req.body || {};

    const requiredFields = [
      'owner_name',
      'phone',
      'whatsapp',
      'owner_password',
      'business_name',
      'description',
      'province_id',
      'district_id',
      'ds_division_id',
      'town_id',
      'full_address',
      'google_maps_location'
    ];

    const files = req.files || {};
    const cleanupUploadedFiles = () => {
      if (files.logo?.[0]) deleteUploadedFile(toUploadUrl(files.logo[0].path));
      if (files.photo1?.[0]) deleteUploadedFile(toUploadUrl(files.photo1[0].path));
      if (files.photo2?.[0]) deleteUploadedFile(toUploadUrl(files.photo2[0].path));
    };

    for (const field of requiredFields) {
      if (!b[field] || !String(b[field]).trim()) {
        cleanupUploadedFiles();
        return res.status(400).json({
          error: 'MISSING_REQUIRED_FIELDS',
          field,
          message: `Missing required field: ${field}`
        });
      }
    }

    if (String(b.owner_password).length < 6) {
      cleanupUploadedFiles();
      return res.status(400).json({
        error: 'WEAK_PASSWORD',
        message: 'Owner portal password must be at least 6 characters.'
      });
    }

    const email = b.email !== undefined && b.email !== null ? String(b.email).trim().toLowerCase() : '';
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      cleanupUploadedFiles();
      return res.status(400).json({ error: 'INVALID_EMAIL', message: 'Please enter a valid email address.' });
    }

    if (!files.logo?.[0] || !files.photo1?.[0] || !files.photo2?.[0]) {
      cleanupUploadedFiles();
      return res.status(400).json({
        error: 'IMAGES_REQUIRED',
        message: 'Business Logo, Shop Photo 1, and Shop Photo 2 are all required.'
      });
    }

    const categoryIds = parseIdList(b.category_id, b.category_ids);
    const subcategoryIds = parseIdList(b.subcategory_id, b.subcategory_ids);
    const catCheck = validateOwnerCategorySelection(db, {
      categoryIds,
      subcategoryIds,
      email,
      whatsapp: b.whatsapp,
      phone: b.phone
    });
    if (!catCheck.ok) {
      cleanupUploadedFiles();
      return res.status(400).json({
        error: catCheck.error,
        field: catCheck.error === 'CATEGORY_REQUIRED' ? 'category_id' : undefined,
        message: catCheck.message
      });
    }

    // Verify location hierarchy integrity
    const categoryId = categoryIds[0];
    const subcategoryId = subcategoryIds.length > 0 ? subcategoryIds[0] : null;
    const provinceId = Number(b.province_id);
    const districtId = Number(b.district_id);
    const dsDivisionId = Number(b.ds_division_id);
    const townId = Number(b.town_id);

    const validTownHierarchy = db
      .prepare(`
        SELECT t.id
        FROM towns t
        JOIN ds_divisions ds ON ds.id = t.ds_division_id
        JOIN districts d ON d.id = ds.district_id
        JOIN provinces p ON p.id = d.province_id
        WHERE t.id = ? AND ds.id = ? AND d.id = ? AND p.id = ?
      `)
      .get(townId, dsDivisionId, districtId, provinceId);

    if (!validTownHierarchy) {
      cleanupUploadedFiles();
      return res.status(400).json({
        error: 'INVALID_LOCATION_HIERARCHY',
        message: 'Selected Province, District, DS Division, and Town do not match.'
      });
    }

    const rawGnInput = b.gn_division_id !== undefined ? String(b.gn_division_id).trim() : '';
    const gnDivisionId = rawGnInput ? Number(rawGnInput) : null;
    if (rawGnInput) {
      const validGnHierarchy = gnDivisionId
        ? db.prepare('SELECT id FROM gn_divisions WHERE id = ? AND ds_division_id = ?').get(gnDivisionId, dsDivisionId)
        : null;
      if (!validGnHierarchy) {
        cleanupUploadedFiles();
        return res.status(400).json({
          error: 'INVALID_LOCATION_HIERARCHY',
          message: 'Selected Province, District, DS Division, and GN Division do not match.'
        });
      }
    }

    const mapsUrl = normalizeGoogleMapsLocation(b.google_maps_location);
    if (!mapsUrl) {
      cleanupUploadedFiles();
      return res.status(400).json({ error: 'INVALID_MAPS_URL', message: 'Please provide a valid Google Maps link or location.' });
    }

    const websiteUrl = b.website_url ? sanitizeHttpUrl(b.website_url) : '';
    if (b.website_url && String(b.website_url).trim() && !websiteUrl) {
      cleanupUploadedFiles();
      return res.status(400).json({ error: 'INVALID_WEBSITE_URL', message: 'Please provide a valid website URL.' });
    }

    const logoUrl = toUploadUrl(files.logo[0].path);
    const photo1Url = toUploadUrl(files.photo1[0].path);
    const photo2Url = toUploadUrl(files.photo2[0].path);

    let businessId;
    db.exec('BEGIN');
    try {
      const info = db
        .prepare(`
          INSERT INTO businesses (
            owner_name, phone, whatsapp, email, owner_password_hash,
            category_id, subcategory_id, business_name, description,
            province_id, district_id, ds_division_id, town_id, gn_division_id,
            full_address, google_maps_url, website_url,
            logo_url, photo1_url, photo2_url, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
        `)
        .run(
          String(b.owner_name).trim(),
          String(b.phone).trim(),
          formatSriLankaWhatsApp(b.whatsapp) || String(b.whatsapp).trim(),
          email,
          hashPassword(b.owner_password),
          categoryId,
          subcategoryId,
          String(b.business_name).trim(),
          String(b.description).trim(),
          provinceId,
          districtId,
          dsDivisionId,
          townId,
          gnDivisionId,
          String(b.full_address).trim(),
          mapsUrl,
          websiteUrl,
          logoUrl,
          photo1Url,
          photo2Url
        );

      businessId = Number(info.lastInsertRowid);
      saveBusinessCategories(db, businessId, categoryIds, subcategoryIds);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      cleanupUploadedFiles();
      throw err;
    }
    const admin = getAdminWhatsAppContact();
    try {
      const catPlaceholders = categoryIds.map(() => '?').join(',');
      const categoryNames = db
        .prepare(`SELECT name_en FROM categories WHERE id IN (${catPlaceholders}) ORDER BY id ASC`)
        .all(...categoryIds)
        .map((c) => c.name_en)
        .join(', ');
      const provRow = db.prepare('SELECT name_en FROM provinces WHERE id = ?').get(provinceId);
      const distRow = db.prepare('SELECT name_en FROM districts WHERE id = ?').get(districtId);
      const dsRow = db.prepare('SELECT name_en FROM ds_divisions WHERE id = ?').get(dsDivisionId);
      const townRow = townId ? db.prepare('SELECT name_en FROM towns WHERE id = ?').get(townId) : null;
      const gnRow = gnDivisionId ? db.prepare('SELECT name_en FROM gn_divisions WHERE id = ?').get(gnDivisionId) : null;
      const registeredWhatsapp = formatSriLankaWhatsApp(b.whatsapp) || String(b.whatsapp).trim();

      const msgLines = [
        'AtoZlk Market Place: NEW BUSINESS REGISTRATION waiting for Admin approval.',
        `Business: ${String(b.business_name).trim()}`,
        `Owner: ${String(b.owner_name).trim()}`,
        `WhatsApp: ${registeredWhatsapp}`,
        `Category: ${categoryNames || String(categoryId)}`,
        `Province: ${provRow?.name_en || ''}`,
        `District: ${distRow?.name_en || ''}`,
        `DS Division: ${dsRow?.name_en || ''}`
      ];
      if (gnRow?.name_en) msgLines.push(`GN Division: ${gnRow.name_en}`);
      if (townRow?.name_en) msgLines.push(`Town/Area: ${townRow.name_en}`);

      await createWhatsAppNotification({
        eventType: 'new_business_submission',
        recipientRole: 'admin',
        recipientPhone: admin.whatsapp,
        recipientEmail: admin.email,
        businessId,
        messageText: msgLines.join('\n')
      });
    } catch (notifyErr) {
      console.error('[WhatsApp Notification Failed]', {
        eventType: 'new_business_submission',
        businessId,
        reason: notifyErr?.message || 'UNEXPECTED_ERROR'
      });
    }

    res.status(201).json({
      ok: true,
      id: businessId,
      status: 'pending',
      message: 'Business submitted successfully and is pending Admin review.'
    });
  }
);

router.post('/businesses/:id/reviews', feedbackLimiter, async (req, res) => {
  const db = getDb();
  const businessId = Number(req.params.id);
  const { reviewer_name, rating, comment } = req.body || {};

  const biz = db.prepare("SELECT id, business_name FROM businesses WHERE id = ? AND status = 'approved'").get(businessId);
  if (!biz) {
    return res.status(404).json({ error: 'BUSINESS_NOT_FOUND', message: 'Business not found.' });
  }

  const numRating = Number(rating);
  if (!reviewer_name || !String(reviewer_name).trim() || !Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
    return res.status(400).json({ error: 'INVALID_REVIEW', message: 'Reviewer name and rating (1-5) are required.' });
  }

  const info = db
    .prepare(`
      INSERT INTO reviews (business_id, reviewer_name, rating, comment, status)
      VALUES (?, ?, ?, ?, 'published')
    `)
    .run(businessId, String(reviewer_name).trim(), numRating, String(comment || '').trim());

  const admin = getAdminWhatsAppContact();
  await createWhatsAppNotification({
    eventType: 'new_review',
    recipientRole: 'admin',
    recipientPhone: admin.whatsapp,
    recipientEmail: admin.email,
    businessId,
    messageText: `AtoZlk Market Place: New ${numRating}-star review for "${biz.business_name}" by ${String(reviewer_name).trim()}.`
  });

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.post('/businesses/:id/report', feedbackLimiter, async (req, res) => {
  const db = getDb();
  const businessId = Number(req.params.id);
  const { reporter_name, reporter_contact, reason, details } = req.body || {};

  const biz = db.prepare("SELECT id, business_name FROM businesses WHERE id = ? AND status = 'approved'").get(businessId);
  if (!biz) {
    return res.status(404).json({ error: 'BUSINESS_NOT_FOUND', message: 'Business not found.' });
  }

  if (!reporter_name || !String(reporter_name).trim() || !reason || !String(reason).trim()) {
    return res.status(400).json({ error: 'INVALID_REPORT', message: 'Name and reason are required.' });
  }

  const info = db
    .prepare(`
      INSERT INTO reports (business_id, reporter_name, reporter_contact, reason, details, status)
      VALUES (?, ?, ?, ?, ?, 'open')
    `)
    .run(
      businessId,
      String(reporter_name).trim(),
      String(reporter_contact || '').trim(),
      String(reason).trim(),
      String(details || '').trim()
    );

  const admin = getAdminWhatsAppContact();
  await createWhatsAppNotification({
    eventType: 'new_report',
    recipientRole: 'admin',
    recipientPhone: admin.whatsapp,
    recipientEmail: admin.email,
    businessId,
    messageText: `AtoZlk Market Place ALERT: Business "${biz.business_name}" was reported.\nReason: ${String(reason).trim()}\nReporter: ${String(reporter_name).trim()}`
  });

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

module.exports = router;
