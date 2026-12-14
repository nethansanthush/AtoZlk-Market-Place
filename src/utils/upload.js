const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const multer = require('multer');
const config = require('../config');

const ALLOWED_MIME = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif']
]);

function createUploader(subFolder = 'general') {
  const safeFolder = String(subFolder).replace(/[^a-z0-9_-]/gi, '') || 'general';
  const targetDir = path.join(config.uploadsDir, safeFolder);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const storage = multer.diskStorage({
    destination(_req, _file, cb) {
      cb(null, targetDir);
    },
    filename(_req, file, cb) {
      const ext = ALLOWED_MIME.get(file.mimetype) || '.jpg';
      const id = crypto.randomBytes(12).toString('hex');
      cb(null, `${Date.now()}-${id}${ext}`);
    }
  });

  return multer({
    storage,
    limits: {
      fileSize: 5 * 1024 * 1024, // 5 MB
      files: 6
    },
    fileFilter(_req, file, cb) {
      if (!ALLOWED_MIME.has(file.mimetype)) {
        const err = new Error('INVALID_IMAGE_TYPE');
        err.code = 'INVALID_IMAGE_TYPE';
        return cb(err);
      }
      cb(null, true);
    }
  });
}

function toUploadUrl(filePath) {
  if (!filePath) return '';
  const rel = path.relative(config.uploadsDir, filePath).split(path.sep).join('/');
  if (rel.startsWith('..')) return '';
  return `/uploads/${rel}`;
}

function deleteUploadedFile(publicUrl) {
  if (!publicUrl || typeof publicUrl !== 'string') return false;
  if (!publicUrl.startsWith('/uploads/')) return false;
  const rel = publicUrl.slice('/uploads/'.length);
  const fullPath = path.resolve(config.uploadsDir, rel);
  const baseResolved = path.resolve(config.uploadsDir);
  if (!fullPath.startsWith(baseResolved + path.sep)) return false;
  try {
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

module.exports = {
  createUploader,
  toUploadUrl,
  deleteUploadedFile
};
