const path = require('node:path');
const express = require('express');
const config = require('./src/config');
const { seedDatabase } = require('./src/db/seed');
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
  app.use(express.static(path.join(config.rootDir, 'public')));

  app.use('/api/public', publicRoutes);
  app.use('/api/owner', ownerRoutes);
  app.use('/api/admin', adminRoutes);

  app.get('/admin', (_req, res) => {
    res.sendFile(path.join(config.rootDir, 'public', 'admin.html'));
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
  const app = createApp();
  app.listen(config.port, () => {
    console.log(`AtoZlk Market Place running at ${config.baseUrl}`);
  });
}

module.exports = { createApp };
