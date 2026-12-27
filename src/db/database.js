const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config');

let dbInstance = null;

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function getDb() {
  if (dbInstance) return dbInstance;
  ensureDir(config.dataDir);
  ensureDir(path.dirname(config.dbPath));
  ensureDir(config.uploadsDir);
  ensureDir(config.logsDir);

  const db = new DatabaseSync(config.dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK (role IN ('admin', 'owner')),
      user_id INTEGER NOT NULL,
      owner_email TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_si TEXT NOT NULL,
      name_ta TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS subcategories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      slug TEXT NOT NULL,
      name_en TEXT NOT NULL,
      name_si TEXT NOT NULL,
      name_ta TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (category_id, slug),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS provinces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_en TEXT NOT NULL UNIQUE,
      name_si TEXT NOT NULL,
      name_ta TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS districts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      province_id INTEGER NOT NULL,
      name_en TEXT NOT NULL,
      name_si TEXT NOT NULL,
      name_ta TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE (province_id, name_en),
      FOREIGN KEY (province_id) REFERENCES provinces(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ds_divisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      district_id INTEGER NOT NULL,
      name_en TEXT NOT NULL,
      name_si TEXT NOT NULL DEFAULT '',
      name_ta TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE (district_id, name_en),
      FOREIGN KEY (district_id) REFERENCES districts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS towns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ds_division_id INTEGER NOT NULL,
      name_en TEXT NOT NULL,
      name_si TEXT NOT NULL DEFAULT '',
      name_ta TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE (ds_division_id, name_en),
      FOREIGN KEY (ds_division_id) REFERENCES ds_divisions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS gn_divisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ds_division_id INTEGER NOT NULL,
      gn_code TEXT NOT NULL,
      name_en TEXT NOT NULL,
      name_si TEXT NOT NULL DEFAULT '',
      name_ta TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE (ds_division_id, gn_code),
      FOREIGN KEY (ds_division_id) REFERENCES ds_divisions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_gn_divisions_ds ON gn_divisions(ds_division_id, sort_order, name_en);

    CREATE TABLE IF NOT EXISTS businesses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      email TEXT NOT NULL,
      owner_password_hash TEXT NOT NULL,
      category_id INTEGER NOT NULL,
      subcategory_id INTEGER,
      business_name TEXT NOT NULL,
      description TEXT NOT NULL,
      province_id INTEGER NOT NULL,
      district_id INTEGER NOT NULL,
      ds_division_id INTEGER NOT NULL,
      town_id INTEGER NOT NULL,
      gn_division_id INTEGER,
      full_address TEXT NOT NULL,
      google_maps_url TEXT NOT NULL,
      website_url TEXT NOT NULL DEFAULT '',
      logo_url TEXT NOT NULL DEFAULT '',
      photo1_url TEXT NOT NULL DEFAULT '',
      photo2_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'hidden', 'suspended')),
      rejection_reason TEXT NOT NULL DEFAULT '',
      is_featured INTEGER NOT NULL DEFAULT 0,
      featured_order INTEGER NOT NULL DEFAULT 0,
      featured_image_url TEXT NOT NULL DEFAULT '',
      views_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      approved_at TEXT,
      FOREIGN KEY (category_id) REFERENCES categories(id),
      FOREIGN KEY (subcategory_id) REFERENCES subcategories(id) ON DELETE SET NULL,
      FOREIGN KEY (province_id) REFERENCES provinces(id),
      FOREIGN KEY (district_id) REFERENCES districts(id),
      FOREIGN KEY (ds_division_id) REFERENCES ds_divisions(id),
      FOREIGN KEY (town_id) REFERENCES towns(id),
      FOREIGN KEY (gn_division_id) REFERENCES gn_divisions(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_businesses_status ON businesses(status);
    CREATE INDEX IF NOT EXISTS idx_businesses_category ON businesses(category_id, subcategory_id);
    CREATE INDEX IF NOT EXISTS idx_businesses_location ON businesses(province_id, district_id, ds_division_id, town_id);
    CREATE INDEX IF NOT EXISTS idx_businesses_email ON businesses(email);

    CREATE TABLE IF NOT EXISTS business_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      category_id INTEGER NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE (business_id, category_id),
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS business_subcategories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      subcategory_id INTEGER NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE (business_id, subcategory_id),
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (subcategory_id) REFERENCES subcategories(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_biz_cats_biz ON business_categories(business_id);
    CREATE INDEX IF NOT EXISTS idx_biz_cats_cat ON business_categories(category_id);
    CREATE INDEX IF NOT EXISTS idx_biz_subs_biz ON business_subcategories(business_id);
    CREATE INDEX IF NOT EXISTS idx_biz_subs_sub ON business_subcategories(subcategory_id);

    INSERT OR IGNORE INTO business_categories (business_id, category_id, sort_order)
    SELECT id, category_id, 0
    FROM businesses
    WHERE category_id IS NOT NULL;

    INSERT OR IGNORE INTO business_subcategories (business_id, subcategory_id, sort_order)
    SELECT id, subcategory_id, 0
    FROM businesses
    WHERE subcategory_id IS NOT NULL;

    CREATE TABLE IF NOT EXISTS image_change_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      slot TEXT NOT NULL CHECK (slot IN ('logo', 'photo1', 'photo2')),
      new_image_url TEXT NOT NULL,
      old_image_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS site_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot_key TEXT NOT NULL UNIQUE,
      section TEXT NOT NULL CHECK (section IN ('hero', 'promo', 'about')),
      title_en TEXT NOT NULL DEFAULT '',
      title_si TEXT NOT NULL DEFAULT '',
      title_ta TEXT NOT NULL DEFAULT '',
      caption_en TEXT NOT NULL DEFAULT '',
      caption_si TEXT NOT NULL DEFAULT '',
      caption_ta TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      link_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS advertisements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      advertiser_name TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      target_url TEXT NOT NULL DEFAULT '',
      start_date TEXT NOT NULL DEFAULT '',
      end_date TEXT NOT NULL DEFAULT '',
      is_published INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      reviewer_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      reporter_name TEXT NOT NULL,
      reporter_contact TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      recipient_role TEXT NOT NULL CHECK (recipient_role IN ('admin', 'owner')),
      recipient_whatsapp TEXT NOT NULL DEFAULT '',
      recipient_email TEXT NOT NULL DEFAULT '',
      business_id INTEGER,
      message_text TEXT NOT NULL,
      whatsapp_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
      channel TEXT NOT NULL DEFAULT 'whatsapp_link',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      sent_at TEXT
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const businessColumns = db.prepare('PRAGMA table_info(businesses)').all().map((col) => col.name);
  if (!businessColumns.includes('gn_division_id')) {
    db.exec('ALTER TABLE businesses ADD COLUMN gn_division_id INTEGER REFERENCES gn_divisions(id) ON DELETE SET NULL');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_businesses_gn_division ON businesses(gn_division_id);');

  dbInstance = db;
  return dbInstance;
}

function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

module.exports = {
  getDb,
  closeDb
};
