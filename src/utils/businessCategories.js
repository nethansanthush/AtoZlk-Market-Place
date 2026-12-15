const { formatSriLankaWhatsApp } = require('./security');

const MAX_BUSINESS_CATEGORIES = 3;
const MAX_BUSINESS_SUBCATEGORIES = 3;

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function normalizeContactPhone(value) {
  if (!value) return '';
  const formatted = formatSriLankaWhatsApp(value);
  if (formatted) return formatted;
  return String(value).replace(/[^0-9]/g, '');
}

function parseIdList(primaryId, rawList) {
  const result = [];
  const seen = new Set();

  const pushId = (val) => {
    const num = Number(val);
    if (!Number.isInteger(num) || num <= 0 || seen.has(num)) return;
    seen.add(num);
    result.push(num);
  };

  if (Array.isArray(rawList)) {
    for (const item of rawList) pushId(item);
  } else if (typeof rawList === 'string') {
    const trimmed = rawList.trim();
    if (trimmed) {
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            for (const item of parsed) pushId(item);
          }
        } catch {
          for (const part of trimmed.split(',')) pushId(part);
        }
      } else {
        for (const part of trimmed.split(',')) pushId(part);
      }
    }
  } else if (rawList !== undefined && rawList !== null && rawList !== '') {
    pushId(rawList);
  }

  if (primaryId !== undefined && primaryId !== null && primaryId !== '') {
    pushId(primaryId);
  }

  return result;
}

/**
 * Resolve all business IDs linked to the same owner/business across
 * normalized Email, WhatsApp number, or Phone number (transitively).
 * Excludes only 'rejected' businesses so rejected attempts do not lock an owner out.
 */
function findIdentityClusterBusinessIds(db, { excludeBusinessId = null, email = '', whatsapp = '', phone = '' } = {}) {
  const targetEmail = normalizeEmail(email);
  const targetWa = normalizeContactPhone(whatsapp);
  const targetPhone = normalizeContactPhone(phone);

  const seedEmails = new Set(targetEmail ? [targetEmail] : []);
  const seedPhones = new Set();
  if (targetWa) seedPhones.add(targetWa);
  if (targetPhone) seedPhones.add(targetPhone);

  if (seedEmails.size === 0 && seedPhones.size === 0) {
    return [];
  }

  const rows = db
    .prepare("SELECT id, email, whatsapp, phone FROM businesses WHERE status != 'rejected'")
    .all()
    .map((r) => ({
      id: r.id,
      email: normalizeEmail(r.email),
      wa: normalizeContactPhone(r.whatsapp),
      phone: normalizeContactPhone(r.phone)
    }));

  const clusterIds = new Set();
  let changed = true;
  while (changed) {
    changed = false;
    for (const row of rows) {
      if (clusterIds.has(row.id)) continue;
      const matchesEmail = row.email && seedEmails.has(row.email);
      const matchesWa = row.wa && seedPhones.has(row.wa);
      const matchesPhone = row.phone && seedPhones.has(row.phone);
      if (matchesEmail || matchesWa || matchesPhone) {
        clusterIds.add(row.id);
        if (row.email) seedEmails.add(row.email);
        if (row.wa) seedPhones.add(row.wa);
        if (row.phone) seedPhones.add(row.phone);
        changed = true;
      }
    }
  }

  if (excludeBusinessId) {
    clusterIds.delete(Number(excludeBusinessId));
  }
  return Array.from(clusterIds);
}

function getBusinessesCategorySets(db, businessIds) {
  const categoryIds = new Set();
  const subcategoryIds = new Set();
  if (!businessIds || businessIds.length === 0) {
    return { categoryIds, subcategoryIds };
  }

  const placeholders = businessIds.map(() => '?').join(',');
  const baseRows = db
    .prepare(`SELECT category_id, subcategory_id FROM businesses WHERE id IN (${placeholders})`)
    .all(...businessIds);
  for (const r of baseRows) {
    if (r.category_id) categoryIds.add(Number(r.category_id));
    if (r.subcategory_id) subcategoryIds.add(Number(r.subcategory_id));
  }

  const catJoinRows = db
    .prepare(`SELECT category_id FROM business_categories WHERE business_id IN (${placeholders})`)
    .all(...businessIds);
  for (const r of catJoinRows) {
    if (r.category_id) categoryIds.add(Number(r.category_id));
  }

  const subJoinRows = db
    .prepare(`SELECT subcategory_id FROM business_subcategories WHERE business_id IN (${placeholders})`)
    .all(...businessIds);
  for (const r of subJoinRows) {
    if (r.subcategory_id) subcategoryIds.add(Number(r.subcategory_id));
  }

  return { categoryIds, subcategoryIds };
}

/**
 * Validate category & subcategory selection for registration / owner editing,
 * enforcing max 3 main categories and max 3 subcategories across ALL businesses
 * linked to the same Email, WhatsApp, or Phone identifier.
 */
function validateOwnerCategorySelection(
  db,
  { categoryIds = [], subcategoryIds = [], email = '', whatsapp = '', phone = '', excludeBusinessId = null }
) {
  if (!Array.isArray(categoryIds) || categoryIds.length === 0) {
    return {
      ok: false,
      error: 'CATEGORY_REQUIRED',
      message: 'Please select at least 1 category.'
    };
  }

  if (categoryIds.length > MAX_BUSINESS_CATEGORIES) {
    return {
      ok: false,
      error: 'MAX_CATEGORIES_EXCEEDED',
      message: 'You can select a maximum of 3 categories.'
    };
  }

  if (subcategoryIds.length > MAX_BUSINESS_SUBCATEGORIES) {
    return {
      ok: false,
      error: 'MAX_SUBCATEGORIES_EXCEEDED',
      message: 'You can select a maximum of 3 subcategories.'
    };
  }

  // Verify every selected category is active
  const catPlaceholders = categoryIds.map(() => '?').join(',');
  const activeCats = db
    .prepare(`SELECT id FROM categories WHERE id IN (${catPlaceholders}) AND is_active = 1`)
    .all(...categoryIds);
  if (activeCats.length !== categoryIds.length) {
    return {
      ok: false,
      error: 'INVALID_CATEGORY',
      message: 'Selected category is invalid.'
    };
  }

  // Verify every subcategory is active AND belongs to one of the selected main categories
  if (subcategoryIds.length > 0) {
    const subPlaceholders = subcategoryIds.map(() => '?').join(',');
    const activeSubs = db
      .prepare(`SELECT id, category_id FROM subcategories WHERE id IN (${subPlaceholders}) AND is_active = 1`)
      .all(...subcategoryIds);
    if (activeSubs.length !== subcategoryIds.length) {
      return {
        ok: false,
        error: 'INVALID_SUBCATEGORY',
        message: 'Selected subcategory is invalid.'
      };
    }
    const selectedCatSet = new Set(categoryIds.map(Number));
    const mismatched = activeSubs.find((s) => !selectedCatSet.has(Number(s.category_id)));
    if (mismatched) {
      return {
        ok: false,
        error: 'INVALID_SUBCATEGORY',
        message: 'Selected subcategory does not match selected categories.'
      };
    }
  }

  // Unified cross-identifier check (Email / WhatsApp / Phone) across other businesses
  const otherClusterIds = findIdentityClusterBusinessIds(db, {
    excludeBusinessId,
    email,
    whatsapp,
    phone
  });
  const otherSets = getBusinessesCategorySets(db, otherClusterIds);

  const combinedCats = new Set([...otherSets.categoryIds, ...categoryIds]);
  if (combinedCats.size > MAX_BUSINESS_CATEGORIES) {
    return {
      ok: false,
      error: 'MAX_CATEGORIES_EXCEEDED',
      message: 'You can select a maximum of 3 categories.'
    };
  }

  const combinedSubs = new Set([...otherSets.subcategoryIds, ...subcategoryIds]);
  if (combinedSubs.size > MAX_BUSINESS_SUBCATEGORIES) {
    return {
      ok: false,
      error: 'MAX_SUBCATEGORIES_EXCEEDED',
      message: 'You can select a maximum of 3 subcategories.'
    };
  }

  return { ok: true, categoryIds, subcategoryIds };
}

function saveBusinessCategories(db, businessId, categoryIds, subcategoryIds) {
  const id = Number(businessId);
  db.prepare('DELETE FROM business_categories WHERE business_id = ?').run(id);
  db.prepare('DELETE FROM business_subcategories WHERE business_id = ?').run(id);

  const insertCat = db.prepare(
    'INSERT OR IGNORE INTO business_categories (business_id, category_id, sort_order) VALUES (?, ?, ?)'
  );
  categoryIds.forEach((catId, idx) => {
    insertCat.run(id, catId, idx);
  });

  const insertSub = db.prepare(
    'INSERT OR IGNORE INTO business_subcategories (business_id, subcategory_id, sort_order) VALUES (?, ?, ?)'
  );
  subcategoryIds.forEach((subId, idx) => {
    insertSub.run(id, subId, idx);
  });

  const primaryCatId = categoryIds[0];
  const primarySubId = subcategoryIds.length > 0 ? subcategoryIds[0] : null;
  db.prepare("UPDATE businesses SET category_id = ?, subcategory_id = ?, updated_at = datetime('now') WHERE id = ?").run(
    primaryCatId,
    primarySubId,
    id
  );
}

function attachBusinessCategoryDetails(db, rows) {
  if (!Array.isArray(rows) || rows.length === 0) return rows;
  const ids = rows.map((r) => Number(r.id)).filter(Boolean);
  if (ids.length === 0) return rows;

  const placeholders = ids.map(() => '?').join(',');
  const catRows = db
    .prepare(`
      SELECT bc.business_id, c.id, c.slug, c.name_en, c.name_si, c.name_ta
      FROM business_categories bc
      JOIN categories c ON c.id = bc.category_id
      WHERE bc.business_id IN (${placeholders})
      ORDER BY bc.sort_order ASC, bc.id ASC
    `)
    .all(...ids);

  const subRows = db
    .prepare(`
      SELECT bsc.business_id, s.id, s.category_id, s.slug, s.name_en, s.name_si, s.name_ta
      FROM business_subcategories bsc
      JOIN subcategories s ON s.id = bsc.subcategory_id
      WHERE bsc.business_id IN (${placeholders})
      ORDER BY bsc.sort_order ASC, bsc.id ASC
    `)
    .all(...ids);

  const catsByBiz = new Map();
  for (const c of catRows) {
    if (!catsByBiz.has(c.business_id)) catsByBiz.set(c.business_id, []);
    catsByBiz.get(c.business_id).push({
      id: c.id,
      slug: c.slug,
      name_en: c.name_en,
      name_si: c.name_si,
      name_ta: c.name_ta
    });
  }

  const subsByBiz = new Map();
  for (const s of subRows) {
    if (!subsByBiz.has(s.business_id)) subsByBiz.set(s.business_id, []);
    subsByBiz.get(s.business_id).push({
      id: s.id,
      category_id: s.category_id,
      slug: s.slug,
      name_en: s.name_en,
      name_si: s.name_si,
      name_ta: s.name_ta
    });
  }

  return rows.map((row) => {
    let cats = catsByBiz.get(row.id) || [];
    if (cats.length === 0 && row.category_id && row.category_en) {
      cats = [
        {
          id: row.category_id,
          slug: row.category_slug || '',
          name_en: row.category_en,
          name_si: row.category_si || row.category_en,
          name_ta: row.category_ta || row.category_en
        }
      ];
    }

    let subs = subsByBiz.get(row.id) || [];
    if (subs.length === 0 && row.subcategory_id && row.subcategory_en) {
      subs = [
        {
          id: row.subcategory_id,
          category_id: row.category_id,
          slug: row.subcategory_slug || '',
          name_en: row.subcategory_en,
          name_si: row.subcategory_si || row.subcategory_en,
          name_ta: row.subcategory_ta || row.subcategory_en
        }
      ];
    }

    return {
      ...row,
      categories: cats,
      subcategories: subs,
      category_ids: cats.map((c) => c.id),
      subcategory_ids: subs.map((s) => s.id)
    };
  });
}

module.exports = {
  MAX_BUSINESS_CATEGORIES,
  MAX_BUSINESS_SUBCATEGORIES,
  normalizeEmail,
  normalizeContactPhone,
  parseIdList,
  findIdentityClusterBusinessIds,
  getBusinessesCategorySets,
  validateOwnerCategorySelection,
  saveBusinessCategories,
  attachBusinessCategoryDetails
};
