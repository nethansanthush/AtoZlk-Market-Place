const { getDb } = require('../db/database');
const { hashToken, parseCookies } = require('../utils/security');
const config = require('../config');

const ADMIN_COOKIE = 'atozlk_admin_session';
const OWNER_COOKIE = 'atozlk_owner_session';

function createSession(role, userId, ownerEmail = null) {
  const db = getDb();
  const { generateTokenPair } = require('../utils/security');
  const { raw, hash } = generateTokenPair();
  const expiresAt = new Date(Date.now() + config.sessionTtlMs).toISOString();

  db.prepare(`
    INSERT INTO sessions (token_hash, role, user_id, owner_email, expires_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(hash, role, userId, ownerEmail, expiresAt);

  return { raw, expiresAt };
}

function deleteSessionByToken(rawToken) {
  if (!rawToken) return;
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken));
}

function setSessionCookie(res, cookieName, rawToken) {
  res.cookie(cookieName, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    maxAge: config.sessionTtlMs,
    path: '/'
  });
}

function clearSessionCookie(res, cookieName) {
  res.clearCookie(cookieName, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/'
  });
}

function getValidSession(req, cookieName, expectedRole) {
  const cookies = parseCookies(req.headers.cookie || '');
  const rawToken = cookies[cookieName];
  if (!rawToken) return null;

  const db = getDb();
  const session = db.prepare(`
    SELECT id, role, user_id, owner_email, expires_at
    FROM sessions
    WHERE token_hash = ? AND role = ?
  `).get(hashToken(rawToken), expectedRole);

  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(session.id);
    return null;
  }

  return { ...session, rawToken };
}

function requireAdmin(req, res, next) {
  const session = getValidSession(req, ADMIN_COOKIE, 'admin');
  if (!session) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Admin authentication required.' });
  }
  const db = getDb();
  const admin = db.prepare('SELECT id, name, phone, whatsapp, email FROM admins WHERE id = ?').get(session.user_id);
  if (!admin) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Admin account not found.' });
  }
  req.admin = admin;
  req.adminSession = session;
  next();
}

function requireOwner(req, res, next) {
  const session = getValidSession(req, OWNER_COOKIE, 'owner');
  if (!session) {
    return res.status(401).json({ error: 'OWNER_AUTH_REQUIRED', message: 'Business owner login required.' });
  }
  req.ownerSession = session;
  req.ownerEmail = session.owner_email;
  next();
}

// Simple sliding-window rate limiter
const rateBuckets = new Map();

function createRateLimiter({ windowMs = 60_000, max = 30, keyPrefix = 'rl' } = {}) {
  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const entry = rateBuckets.get(key);

    if (!entry || now - entry.start >= windowMs) {
      rateBuckets.set(key, { start: now, count: 1 });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many requests. Please wait a moment and try again.'
      });
    }
    next();
  };
}

module.exports = {
  ADMIN_COOKIE,
  OWNER_COOKIE,
  createSession,
  deleteSessionByToken,
  setSessionCookie,
  clearSessionCookie,
  getValidSession,
  requireAdmin,
  requireOwner,
  createRateLimiter
};
