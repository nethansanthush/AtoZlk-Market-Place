const fs = require('node:fs');
const path = require('node:path');
const config = require('../config');
const { getDb } = require('./database');
const { hashPassword } = require('../utils/security');
const categoriesData = require('./categories-data');
const locationsData = require('./locations-data');
const gnDivisionsData = require('./gn-divisions-data.json');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createCategorySvg(slug, title, emoji, color) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400">
  <defs>
    <linearGradient id="g-${slug}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${color}"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
  </defs>
  <rect width="640" height="400" rx="24" fill="url(#g-${slug})"/>
  <circle cx="540" cy="80" r="110" fill="rgba(255,255,255,0.08)"/>
  <circle cx="110" cy="340" r="90" fill="rgba(255,255,255,0.06)"/>
  <text x="56" y="165" font-size="88" font-family="Segoe UI Emoji, Apple Color Emoji, sans-serif">${emoji}</text>
  <text x="56" y="255" font-size="34" font-weight="700" fill="#ffffff" font-family="system-ui, -apple-system, Segoe UI, sans-serif">${escapeXml(title)}</text>
  <text x="56" y="298" font-size="18" fill="rgba(255,255,255,0.8)" font-family="system-ui, -apple-system, Segoe UI, sans-serif">AtoZlk Market Place • Sri Lanka</text>
</svg>`;
}

function createBannerSvg(filename, _title, _subtitle, bg1, bg2, accent) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 480" width="1200" height="480">
  <defs>
    <linearGradient id="bg-${filename}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="480" fill="url(#bg-${filename})"/>
  <circle cx="980" cy="140" r="240" fill="${accent}" opacity="0.18"/>
  <circle cx="840" cy="390" r="180" fill="#ffffff" opacity="0.08"/>
  <circle cx="240" cy="420" r="140" fill="${accent}" opacity="0.1"/>
  <g transform="translate(650,95)" opacity="0.92">
    <rect x="0" y="70" width="380" height="210" rx="22" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
    <path d="M-12 70 L392 70 L368 18 L12 18 Z" fill="${accent}" opacity="0.9"/>
    <rect x="34" y="110" width="140" height="105" rx="12" fill="rgba(255,255,255,0.2)"/>
    <rect x="206" y="110" width="140" height="170" rx="12" fill="rgba(255,255,255,0.16)"/>
    <circle cx="440" cy="70" r="46" fill="#ffffff" opacity="0.16"/>
    <path d="M440 42 C424 42 412 54 412 70 C412 91 440 116 440 116 C440 116 468 91 468 70 C468 54 456 42 440 42 Z" fill="${accent}"/>
    <circle cx="440" cy="70" r="10" fill="#ffffff"/>
  </g>
</svg>`;
}

function generateDefaultAssets() {
  const defaultsDir = path.join(config.rootDir, 'public', 'assets', 'defaults');
  const catDir = path.join(defaultsDir, 'categories');
  const subDir = path.join(defaultsDir, 'subcategories');
  const siteDir = path.join(defaultsDir, 'site');

  ensureDir(catDir);
  ensureDir(subDir);
  ensureDir(siteDir);

  for (const cat of categoriesData) {
    const catFile = path.join(catDir, `${cat.slug}.svg`);
    if (!fs.existsSync(catFile)) {
      fs.writeFileSync(catFile, createCategorySvg(cat.slug, cat.name_en, cat.emoji, cat.color), 'utf8');
    }
    for (const sub of cat.subcategories) {
      const subFile = path.join(subDir, `${cat.slug}--${sub.slug}.svg`);
      if (!fs.existsSync(subFile)) {
        fs.writeFileSync(subFile, createCategorySvg(`${cat.slug}-${sub.slug}`, sub.name_en, cat.emoji, cat.color), 'utf8');
      }
    }
  }

  const siteGraphics = [
    {
      file: 'hero-main.svg',
      title: 'Discover Trusted Sri Lankan Businesses',
      subtitle: 'Connect directly by phone, WhatsApp, website, and Google Maps across all 25 districts',
      bg1: '#064e3b',
      bg2: '#0f172a',
      accent: '#f59e0b'
    },
    {
      file: 'hero-secondary.svg',
      title: 'Promote Your Business Islandwide',
      subtitle: 'Register your shop, showcase photos, and reach customers in Sinhala, Tamil, and English',
      bg1: '#1e3a8a',
      bg2: '#0f172a',
      accent: '#34d399'
    },
    {
      file: 'promo-1.svg',
      title: 'Featured Sri Lankan Shops & Services',
      subtitle: 'Verified local businesses across all 9 provinces ready to serve you',
      bg1: '#7c2d12',
      bg2: '#1c1917',
      accent: '#fbbf24'
    },
    {
      file: 'promo-2.svg',
      title: 'Advertise on AtoZlk Market Place',
      subtitle: 'Reach thousands of Sri Lankan customers looking for local businesses',
      bg1: '#0f766e',
      bg2: '#134e4a',
      accent: '#fde047'
    },
    {
      file: 'about-main.svg',
      title: 'About AtoZlk Market Place',
      subtitle: 'Empowering Sri Lankan businesses with visibility, trust, and direct customer connections',
      bg1: '#065f46',
      bg2: '#1e293b',
      accent: '#f59e0b'
    },
    {
      file: 'about-community.svg',
      title: 'Connecting Communities Islandwide',
      subtitle: 'From Jaffna to Matara, discover trusted shops, trades, and local professionals',
      bg1: '#312e81',
      bg2: '#0f172a',
      accent: '#38bdf8'
    }
  ];

  for (const g of siteGraphics) {
    const filePath = path.join(siteDir, g.file);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, createBannerSvg(g.file.replace('.svg', ''), g.title, g.subtitle, g.bg1, g.bg2, g.accent), 'utf8');
    }
  }
}

function seedDatabase() {
  const db = getDb();
  generateDefaultAssets();

  // 1. Admin Account
  const adminCount = db.prepare('SELECT COUNT(*) AS cnt FROM admins').get().cnt;
  if (adminCount === 0) {
    db.prepare(`
      INSERT INTO admins (name, phone, whatsapp, email, password_hash)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      config.admin.name,
      config.admin.phone,
      config.admin.whatsapp,
      config.admin.email,
      hashPassword(config.admin.initialPassword)
    );
  }

  // 2. Categories & Subcategories (22 main categories + subcategories)
  const insertCat = db.prepare(`
    INSERT OR IGNORE INTO categories (slug, name_en, name_si, name_ta, image_url, sort_order, is_active)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `);
  const getCatId = db.prepare('SELECT id FROM categories WHERE slug = ?');
  const insertSub = db.prepare(`
    INSERT OR IGNORE INTO subcategories (category_id, slug, name_en, name_si, name_ta, image_url, sort_order, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `);

  db.exec('BEGIN');
  try {
    categoriesData.forEach((cat, idx) => {
      const catImg = `/assets/defaults/categories/${cat.slug}.svg`;
      insertCat.run(cat.slug, cat.name_en, cat.name_si, cat.name_ta, catImg, idx + 1);
      const row = getCatId.get(cat.slug);
      if (row) {
        cat.subcategories.forEach((sub, sIdx) => {
          const subImg = `/assets/defaults/subcategories/${cat.slug}--${sub.slug}.svg`;
          insertSub.run(row.id, sub.slug, sub.name_en, sub.name_si, sub.name_ta, subImg, sIdx + 1);
        });
      }
    });

    // 3. Locations: Province -> District -> DS Division -> Town
    const insertProvince = db.prepare(`
      INSERT OR IGNORE INTO provinces (name_en, name_si, name_ta, sort_order) VALUES (?, ?, ?, ?)
    `);
    const getProvince = db.prepare('SELECT id FROM provinces WHERE name_en = ?');
    const insertDistrict = db.prepare(`
      INSERT OR IGNORE INTO districts (province_id, name_en, name_si, name_ta, sort_order) VALUES (?, ?, ?, ?, ?)
    `);
    const getDistrict = db.prepare('SELECT id FROM districts WHERE province_id = ? AND name_en = ?');
    const insertDs = db.prepare(`
      INSERT OR IGNORE INTO ds_divisions (district_id, name_en, name_si, name_ta, sort_order) VALUES (?, ?, ?, ?, ?)
    `);
    const updateDsTranslations = db.prepare(`
      UPDATE ds_divisions
      SET name_si = ?, name_ta = ?
      WHERE id = ? AND (name_si = '' OR name_si = name_en OR name_ta = '' OR name_ta = name_en)
    `);
    const getDs = db.prepare('SELECT id FROM ds_divisions WHERE district_id = ? AND name_en = ?');
    const insertTown = db.prepare(`
      INSERT OR IGNORE INTO towns (ds_division_id, name_en, name_si, name_ta, sort_order) VALUES (?, ?, ?, ?, ?)
    `);
    const insertGn = db.prepare(`
      INSERT OR IGNORE INTO gn_divisions (ds_division_id, gn_code, name_en, name_si, name_ta, sort_order) VALUES (?, ?, ?, ?, ?, ?)
    `);

    // Build valid (ds_division_id, name_en) town set from canonical locationsData so legacy synthetic/misassigned towns can be safely reconciled without orphaned businesses
    const canonicalTownIdsByName = new Map(); // lowercase name_en -> [{ townId, dsId, distId, provId }]
    const canonicalTownKeySet = new Set(); // `${dsId}|${name_en}`
    const getTownRow = db.prepare('SELECT id FROM towns WHERE ds_division_id = ? AND name_en = ?');

    locationsData.forEach((prov, pIdx) => {
      insertProvince.run(prov.name_en, prov.name_si, prov.name_ta, pIdx + 1);
      const pRow = getProvince.get(prov.name_en);
      if (!pRow) return;

      prov.districts.forEach((dist, dIdx) => {
        insertDistrict.run(pRow.id, dist.name_en, dist.name_si, dist.name_ta, dIdx + 1);
        const dRow = getDistrict.get(pRow.id, dist.name_en);
        if (!dRow) return;

        dist.ds_divisions.forEach((ds, dsIdx) => {
          const dsTrans = gnDivisionsData.ds_translations?.[`${dist.name_en}|${ds.name_en}`];
          const dsNameSi = (dsTrans && dsTrans.si) || ds.name_en;
          const dsNameTa = (dsTrans && dsTrans.ta) || ds.name_en;
          insertDs.run(dRow.id, ds.name_en, dsNameSi, dsNameTa, dsIdx + 1);
          const dsRow = getDs.get(dRow.id, ds.name_en);
          if (!dsRow) return;
          if (dsTrans) {
            updateDsTranslations.run(dsNameSi, dsNameTa, dsRow.id);
          }

          ds.towns.forEach((townName, tIdx) => {
            insertTown.run(dsRow.id, townName, townName, townName, tIdx + 1);
            const tRow = getTownRow.get(dsRow.id, townName);
            if (tRow) {
              db.prepare('UPDATE towns SET sort_order = ? WHERE id = ?').run(tIdx + 1, tRow.id);
              canonicalTownKeySet.add(`${dsRow.id}|${townName}`);
              const lk = townName.toLowerCase();
              if (!canonicalTownIdsByName.has(lk)) canonicalTownIdsByName.set(lk, []);
              canonicalTownIdsByName.get(lk).push({
                townId: tRow.id,
                dsId: dsRow.id,
                distId: dRow.id,
                provId: pRow.id
              });
            }
          });
        });
      });
    });

    // Cleanly reconcile any stale/misassigned/synthetic towns from earlier seeds without breaking existing businesses
    const staleTownAliasMap = {
      'batapola road': 'batapola',
      'haburugala east': 'haburugala',
      'nildandahinna town': 'nildandahinna',
      'rathgama town': 'rathgama',
      'kamburupitiya town': 'kamburupitiya',
      'walasmulla town': 'walasmulla',
      'alawwa town': 'alawwa',
      'nikaweratiya town': 'nikaweratiya',
      'medirigiriya town': 'medirigiriya',
      'bibile town': 'bibile',
      'buttala town': 'buttala',
      'kataragama town': 'kataragama',
      'thanamalwila town': 'thanamalwila',
      'eheliyagoda town': 'eheliyagoda',
      'kuruwita town': 'kuruwita',
      'kahawatta town': 'kahawatta',
      'pelmadulla town': 'pelmadulla',
      'mawanella town': 'mawanella',
      'rambukkana town': 'rambukkana',
      'ruwanwella town': 'ruwanwella',
      'dehiowita town': 'dehiowita',
      'yatiyantota town': 'yatiyantota',
      'galle town': 'galle',
      'jaffna town': 'jaffna',
      'kattankudy town': 'kattankudy',
      'eravur town': 'eravur',
      'uhana town': 'uhana',
      'pothuvil town': 'pottuvil',
      'pottuvil': 'pottuvil',
      'ninthavur town': 'ninthavur',
      'nintavur': 'ninthavur',
      'seruvila town': 'seruvila',
      'mutur town': 'mutur',
      'welimada town': 'welimada',
      'hali-ela town': 'hali-ela',
      'haputale town': 'haputale',
      'passara town': 'passara',
      'dankotuwa town': 'dankotuwa',
      'kalpitiya town': 'kalpitiya',
      'madampe town': 'madampe',
      'marawila town': 'marawila',
      'nattandiya town': 'nattandiya'
    };

    const allDbTowns = db
      .prepare(`
        SELECT t.id, t.ds_division_id, t.name_en, ds.district_id, d.province_id
        FROM towns t
        JOIN ds_divisions ds ON ds.id = t.ds_division_id
        JOIN districts d ON d.id = ds.district_id
      `)
      .all();

    for (const row of allDbTowns) {
      if (canonicalTownKeySet.has(`${row.ds_division_id}|${row.name_en}`)) continue;
      const lowerName = row.name_en.toLowerCase();
      const targetNameKey = staleTownAliasMap[lowerName] || lowerName;
      const candidates = canonicalTownIdsByName.get(targetNameKey) || [];
      const preferred =
        candidates.find((c) => c.distId === row.district_id) ||
        candidates.find((c) => c.provId === row.province_id) ||
        candidates[0] ||
        null;

      if (preferred) {
        db.prepare('UPDATE businesses SET province_id = ?, district_id = ?, ds_division_id = ?, town_id = ? WHERE town_id = ?')
          .run(preferred.provId, preferred.distId, preferred.dsId, preferred.townId, row.id);
      }

      const stillUsed = db.prepare('SELECT COUNT(*) AS c FROM businesses WHERE town_id = ?').get(row.id).c;
      if (stillUsed === 0) {
        db.prepare('DELETE FROM towns WHERE id = ?').run(row.id);
      }
    }

    // Reconcile 5 legacy curated DS names from v1 seed into canonical 2024 Census DS Divisions without breaking businesses or towns
    const legacyTownOverrides = {
      'Nuwara Eliya|Kotmale|Ramboda': 'Kothmale East',
      'Nuwara Eliya|Kotmale|Pundaluoya': 'Kothmale East',
      'Nuwara Eliya|Kothmale West|Ramboda': 'Kothmale East',
      'Nuwara Eliya|Kothmale West|Pundaluoya': 'Kothmale East',
      'Ampara|Kalmunai|Sainthamaruthu': 'Sainthamaruthu',
      'Ampara|Kalmunai Muslim|Sainthamaruthu': 'Sainthamaruthu',
      'Kurunegala|Kuliyapitiya|Pannala': 'Pannala',
      'Kurunegala|Kuliyapitiya West|Pannala': 'Pannala'
    };
    const legacyDsRedirects = [
      ['Kandy', 'Gampola', 'Udapalatha'],
      ['Kandy', 'Nawalapitiya', 'Pasbage Korale'],
      ['Nuwara Eliya', 'Kotmale', 'Kothmale West'],
      ['Ampara', 'Kalmunai', 'Kalmunai Muslim'],
      ['Kurunegala', 'Kuliyapitiya', 'Kuliyapitiya West']
    ];
    for (const [distName, legacyName, targetName] of legacyDsRedirects) {
      const distRow = db.prepare('SELECT id FROM districts WHERE name_en = ?').get(distName);
      if (!distRow) continue;
      const legacyDs = getDs.get(distRow.id, legacyName);
      const targetDs = getDs.get(distRow.id, targetName);
      if (!legacyDs || !targetDs || legacyDs.id === targetDs.id) continue;

      const legacyTowns = db.prepare('SELECT id, name_en FROM towns WHERE ds_division_id = ?').all(legacyDs.id);
      for (const lt of legacyTowns) {
        const overrideDsName = legacyTownOverrides[`${distName}|${legacyName}|${lt.name_en}`];
        const destDs = overrideDsName ? getDs.get(distRow.id, overrideDsName) || targetDs : targetDs;
        const existingTargetTown = db
          .prepare('SELECT id FROM towns WHERE ds_division_id = ? AND name_en = ?')
          .get(destDs.id, lt.name_en);
        if (existingTargetTown) {
          db.prepare('UPDATE businesses SET ds_division_id = ?, town_id = ? WHERE town_id = ?').run(destDs.id, existingTargetTown.id, lt.id);
          db.prepare('DELETE FROM towns WHERE id = ?').run(lt.id);
        } else {
          db.prepare('UPDATE towns SET ds_division_id = ? WHERE id = ?').run(destDs.id, lt.id);
          db.prepare('UPDATE businesses SET ds_division_id = ? WHERE town_id = ?').run(destDs.id, lt.id);
        }
      }
      db.prepare('UPDATE businesses SET ds_division_id = ? WHERE ds_division_id = ?').run(targetDs.id, legacyDs.id);
      db.prepare('DELETE FROM ds_divisions WHERE id = ?').run(legacyDs.id);
    }

    // Reconcile the 4 cross-DS towns if a prior migration already moved them before town-level overrides
    for (const [key, destDsName] of Object.entries(legacyTownOverrides)) {
      const [distName, curDsName, townName] = key.split('|');
      if (curDsName === 'Kotmale' || curDsName === 'Kalmunai' || curDsName === 'Kuliyapitiya') continue;
      const distRow = db.prepare('SELECT id FROM districts WHERE name_en = ?').get(distName);
      if (!distRow) continue;
      const curDs = getDs.get(distRow.id, curDsName);
      const destDs = getDs.get(distRow.id, destDsName);
      if (!curDs || !destDs) continue;
      const curTown = db.prepare('SELECT id FROM towns WHERE ds_division_id = ? AND name_en = ?').get(curDs.id, townName);
      const destTown = db.prepare('SELECT id FROM towns WHERE ds_division_id = ? AND name_en = ?').get(destDs.id, townName);
      if (curTown && destTown) {
        db.prepare('UPDATE businesses SET ds_division_id = ?, town_id = ? WHERE town_id = ?').run(destDs.id, destTown.id, curTown.id);
        db.prepare('DELETE FROM towns WHERE id = ?').run(curTown.id);
      }
    }

    // Seed official 14,008 Grama Niladhari (GN) Divisions idempotently per canonical DS Division
    const existingGnCount = db.prepare('SELECT COUNT(*) AS count FROM gn_divisions').get().count;
    const expectedGnCount = gnDivisionsData.metadata?.total_gn_divisions || 0;
    if (existingGnCount < expectedGnCount && gnDivisionsData.gn_by_ds) {
      locationsData.forEach((prov) => {
        const pRow = getProvince.get(prov.name_en);
        if (!pRow) return;
        prov.districts.forEach((dist) => {
          const dRow = getDistrict.get(pRow.id, dist.name_en);
          if (!dRow) return;
          dist.ds_divisions.forEach((ds) => {
            const dsRow = getDs.get(dRow.id, ds.name_en);
            if (!dsRow) return;
            const gns = gnDivisionsData.gn_by_ds[`${dist.name_en}|${ds.name_en}`] || [];
            gns.forEach(([gnCode, nameEn, nameSi, nameTa], idx) => {
              insertGn.run(dsRow.id, gnCode, nameEn, nameSi || nameEn, nameTa || nameEn, idx + 1);
            });
          });
        });
      });
    }

    // 4. Default Site Images (Hero, Promo, About)
    const insertSiteImg = db.prepare(`
      INSERT OR IGNORE INTO site_images
        (slot_key, section, title_en, title_si, title_ta, caption_en, caption_si, caption_ta, image_url, link_url, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    const defaultSiteImages = [
      [
        'hero_main',
        'hero',
        'Discover Trusted Sri Lankan Businesses',
        'විශ්වාසනීය ශ්‍රී ලාංකික ව්‍යාපාර සොයා ගන්න',
        'நம்பகமான இலங்கை வணிகங்களைக் கண்டறியுங்கள்',
        'Search verified local shops, trades, and services across all 9 provinces.',
        'සියලුම පළාත් 9 තුළ ඇති විශ්වාසනීය දේශීය ව්‍යාපාර සහ සේවා සොයා ගන්න.',
        'அனைத்து 9 மாகாணங்களிலும் உள்ள உள்ளூர் வணிகங்கள் மற்றும் சேவைகளைத் தேடுங்கள்.',
        '/assets/defaults/site/hero-main.svg',
        '#directory',
        1
      ],
      [
        'hero_secondary',
        'hero',
        'Promote Your Business Across Sri Lanka',
        'ඔබේ ව්‍යාපාරය ලංකාව පුරා ප්‍රවර්ධනය කරන්න',
        'உங்கள் வணிகத்தை இலங்கை முழுவதும் விளம்பரப்படுத்துங்கள்',
        'Register your business and connect directly with customers via phone, WhatsApp, and Maps.',
        'ඔබේ ව්‍යාපාරය ලියාපදිංචි කර දුරකථන, WhatsApp සහ Google Maps හරහා පාරිභෝගිකයින් හා සම්බන්ධ වන්න.',
        'உங்கள் வணிகத்தைப் பதிவு செய்து தொலைபேசி, WhatsApp மற்றும் Maps மூலம் வாடிக்கையாளர்களை அடையுங்கள்.',
        '/assets/defaults/site/hero-secondary.svg',
        '#register',
        2
      ],
      [
        'promo_1',
        'promo',
        'Islandwide Business Promotion',
        'දීපව්‍යාප්ත ව්‍යාපාර ප්‍රවර්ධනය',
        'தீவு முழுவதும் வணிக மேம்பாடு',
        'Get featured on AtoZlk Market Place and stand out in your district and town.',
        'ඔබේ දිස්ත්‍රික්කයේ සහ නගරයේ ප්‍රමුඛ ව්‍යාපාරයක් ලෙස කැපී පෙනෙන්න.',
        'உங்கள் மாவட்டம் மற்றும் நகரத்தில் முன்னணி வணிகமாகத் தனித்து நில்லுங்கள்.',
        '/assets/defaults/site/promo-1.svg',
        '#featured',
        1
      ],
      [
        'promo_2',
        'promo',
        'Advertise With AtoZlk',
        'AtoZlk හි වෙළඳ දැන්වීම් පළ කරන්න',
        'AtoZlk இல் விளம்பரம் செய்யுங்கள்',
        'Contact Admin on WhatsApp to publish your promotional banner.',
        'ඔබේ ප්‍රවර්ධන දැන්වීම් පළ කිරීමට WhatsApp හරහා පරිපාලක සම්බන්ධ කරගන්න.',
        'உங்கள் விளம்பரங்களை வெளியிட WhatsApp மூலம் நிர்வாகியைத் தொடர்பு கொள்ளுங்கள்.',
        '/assets/defaults/site/promo-2.svg',
        '#ads',
        2
      ],
      [
        'about_main',
        'about',
        'About AtoZlk Market Place',
        'AtoZlk Market Place පිළිබඳව',
        'AtoZlk Market Place பற்றி',
        'Sri Lanka’s dedicated business discovery and promotion directory—connecting customers directly to local businesses.',
        'පාරිභෝගිකයින් සහ දේශීය ව්‍යාපාර සෘජුවම සම්බන්ධ කරන ශ්‍රී ලංකාවේ ව්‍යාපාර සොයාගැනීමේ සහ ප්‍රවර්ධන වේදිකාව.',
        'வாடிக்கையாளர்களையும் உள்ளூர் வணிகங்களையும் நேரடியாக இணைக்கும் இலங்கையின் வணிகக் கண்டுபிடிப்பு தளம்.',
        '/assets/defaults/site/about-main.svg',
        '',
        1
      ],
      [
        'about_community',
        'about',
        'Built for Every Province, District & Town',
        'සෑම පළාතක්, දිස්ත්‍රික්කයක් සහ නගරයක් සඳහාම',
        'ஒவ்வொரு மாகாணம், மாவட்டம் மற்றும் நகரத்திற்காகவும்',
        'Supporting trilingual discovery in English, Sinhala, and Tamil while keeping every business profile authentic.',
        'සිංහල, දෙමළ සහ ඉංග්‍රීසි භාෂා තුනෙන්ම පහසු සෙවුම් අත්දැකීමක්.',
        'ஆங்கிலம், சிங்களம் மற்றும் தமிழ் ஆகிய மூன்று மொழிகளிலும் எளிய தேடல் அனுபவம்.',
        '/assets/defaults/site/about-community.svg',
        '',
        2
      ]
    ];

    for (const img of defaultSiteImages) {
      insertSiteImg.run(...img);
    }

    // 5. Default Settings
    const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
    insertSetting.run('whatsapp_notifications_enabled', '1');
    insertSetting.run('whatsapp_notify_new_business', '1');
    insertSetting.run('whatsapp_notify_business_status', '1');
    insertSetting.run('whatsapp_notify_image_request', '1');
    insertSetting.run('whatsapp_notify_reviews_reports', '1');

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = {
  seedDatabase,
  generateDefaultAssets
};
