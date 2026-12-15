const path = require('node:path');
const express = require('express');
const config = require('./src/config');
const { seedDatabase } = require('./src/db/seed');
const { getDb } = require('./src/db/database');
const { buildRobotsTxt, buildSitemapXml } = require('./src/utils/seo');
const publicRoutes = require('./src/routes/public');
const ownerRoutes = require('./src/routes/owner');
const adminRoutes = require('./src/routes/admin');

function createApp() {
  seedDatabase();

  const app = express();
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.use('/uploads', express.static(config.uploadsDir, { maxAge: '1d' }));
  app.use(
    express.static(path.join(config.rootDir, 'public'), {
      setHeaders(res, filePath) {
        if (/\.(html|js|css)$/i.test(filePath)) {
          res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        }
      }
    })
  );

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true, status: 'healthy' });
  });

  app.use('/api/public', publicRoutes);
  app.use('/api/owner', ownerRoutes);
  app.use('/api/admin', adminRoutes);

  app.get('/robots.txt', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.type('text/plain; charset=utf-8').send(buildRobotsTxt());
  });

  app.get('/sitemap.xml', (_req, res) => {
    const db = getDb();
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.type('application/xml; charset=utf-8').send(buildSitemapXml(db));
  });

  app.get('/admin', (_req, res) => {
    res.sendFile(path.join(config.rootDir, 'public', 'admin.html'));
  });

  app.get(['/search-results', '/search-results/'], (_req, res) => {
    res.sendFile(path.join(config.rootDir, 'public', 'index.html'));
  });

  app.use((err, _req, res, _next) => {
    if (err && err.code === 'INVALID_IMAGE_TYPE') {
      return res.status(400).json({
        error: 'INVALID_IMAGE_TYPE',
        message: 'Only JPG, PNG, WEBP, and GIF images are allowed.'
      });
    }
    if (err && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'FILE_TOO_LARGE',
        message: 'Each uploaded image must be 5 MB or smaller.'
      });
    }
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'SERVER_ERROR', message: 'An unexpected error occurred.' });
  });

  return app;
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || config.port || 3000;
  const app = createApp();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AtoZlk Market Place running on http://0.0.0.0:${PORT}`);
  });
}

module.exports = { createApp };
