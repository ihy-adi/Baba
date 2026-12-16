// Zero-dependency auth: scrypt password hashing + HMAC-signed tokens (JWT-like, HS256).
import { scryptSync, randomBytes, timingSafeEqual, createHmac } from 'node:crypto';

const SECRET = process.env.TOKEN_SECRET || 'dev-only-secret-change-me';
const b64 = (s) => Buffer.from(s).toString('base64url');

export function hashPassword(pw) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(pw, salt, 32).toString('hex')}`;
}
export function verifyPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  const a = Buffer.from(hash, 'hex'), b = scryptSync(pw, salt, 32);
  return a.length === b.length && timingSafeEqual(a, b);
}

// payload: { uid } for adults, { cid, pid } for a child session on a device
export function sign(payload, ttlSec = 60 * 60 * 24 * 30) {
  const body = b64(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec }));
  const sig = createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}
export function verify(token) {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expect = createHmac('sha256', SECRET).update(body).digest('base64url');
  if (sig.length !== expect.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  const p = JSON.parse(Buffer.from(body, 'base64url').toString());
  return p.exp > Date.now() / 1000 ? p : null;
}

export function authMiddleware(req, _res, next) {
  const h = req.headers.authorization || '';
  req.auth = verify(h.startsWith('Bearer ') ? h.slice(7) : null);
  next();
}
export const requireAdult = (req, res, next) => (req.auth?.uid ? next() : res.status(401).json({ error: 'Sign in as a parent' }));
export const requireChild = (req, res, next) => (req.auth?.cid ? next() : res.status(401).json({ error: 'Child session required' }));
