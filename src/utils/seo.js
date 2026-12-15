const PUBLIC_SITE_ORIGIN = 'https://atozlk.com';

function resolvePublicSiteOrigin() {
  const candidate = String(process.env.PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\/[^/]+$/i.test(candidate) && !/localhost|127\.0\.0\.1/i.test(candidate)) {
    return candidate;
  }
  return PUBLIC_SITE_ORIGIN;
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildRobotsTxt(siteOrigin = resolvePublicSiteOrigin()) {
  const origin = String(siteOrigin || PUBLIC_SITE_ORIGIN).replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin.html',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    ''
  ].join('\n');
}

function buildSitemapXml(db, siteOrigin = resolvePublicSiteOrigin()) {
  const origin = String(siteOrigin || PUBLIC_SITE_ORIGIN).replace(/\/+$/, '');
  const today = new Date().toISOString().slice(0, 10);

  const entries = [
    { loc: `${origin}/`, changefreq: 'daily', priority: '1.0', lastmod: today },
    { loc: `${origin}/search-results`, changefreq: 'daily', priority: '0.8', lastmod: today }
  ];

  const categories = db
    .prepare('SELECT id, name_en FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all();

  for (const cat of categories) {
    if (!cat.name_en) continue;
    entries.push({
      loc: `${origin}/search-results?category=${encodeURIComponent(cat.name_en)}`,
      changefreq: 'daily',
      priority: '0.8',
      lastmod: today
    });
  }

  const subcategories = db
    .prepare(`
      SELECT s.name_en AS sub_name, c.name_en AS cat_name
      FROM subcategories s
      JOIN categories c ON c.id = s.category_id
      WHERE s.is_active = 1 AND c.is_active = 1
      ORDER BY c.sort_order ASC, s.sort_order ASC, s.id ASC
    `)
    .all();

  for (const sub of subcategories) {
    if (!sub.cat_name || !sub.sub_name) continue;
    entries.push({
      loc: `${origin}/search-results?category=${encodeURIComponent(sub.cat_name)}&subcategory=${encodeURIComponent(sub.sub_name)}`,
      changefreq: 'weekly',
      priority: '0.7',
      lastmod: today
    });
  }

  const urlsXml = entries
    .map(
      (item) =>
        `  <url>\n` +
        `    <loc>${escapeXml(item.loc)}</loc>\n` +
        `    <lastmod>${escapeXml(item.lastmod)}</lastmod>\n` +
        `    <changefreq>${escapeXml(item.changefreq)}</changefreq>\n` +
        `    <priority>${escapeXml(item.priority)}</priority>\n` +
        `  </url>`
    )
    .join('\n');

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${urlsXml}\n` +
    `</urlset>\n`
  );
}

module.exports = {
  PUBLIC_SITE_ORIGIN,
  resolvePublicSiteOrigin,
  buildRobotsTxt,
  buildSitemapXml
};
