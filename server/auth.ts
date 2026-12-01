import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AdminRole } from '../src/types/store.ts';
import { db } from './db.ts';

export interface AuthenticatedAdmin {
  userId: number;
  username: string;
  displayName: string;
  role: AdminRole;
}

declare global {
  namespace Express {
    interface Request {
      adminUser?: AuthenticatedAdmin;
    }
  }
}

const EPHEMERAL_SECRET = crypto.randomBytes(32);

function getSigningKey(): Buffer {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  return EPHEMERAL_SECRET;
}

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// In-memory rate limiters
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(bucketKey: string, maxAttempts = 12, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(bucketKey);
  if (!entry || entry.resetAt < now) {
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function resetRateLimit(bucketKey: string): void {
  rateBuckets.delete(bucketKey);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function getAdminAuthMode(): {
  configured: boolean;
  source: 'env' | 'database' | 'unclaimed';
} {
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (envPass && envPass.length > 0) {
    return { configured: true, source: 'env' };
  }
  const row = db.prepare('SELECT id FROM admin_users WHERE is_active = 1 LIMIT 1').get();
  if (row) {
    return { configured: true, source: 'database' };
  }
  return { configured: false, source: 'unclaimed' };
}

export function claimFirstRunAdmin(params: {
  username?: string;
  displayName?: string;
  password: string;
}): { ok: boolean; user?: AuthenticatedAdmin; error?: string } {
  const mode = getAdminAuthMode();
  if (mode.configured) {
    return { ok: false, error: 'Administrator account is already configured.' };
  }
  const username = (params.username || 'admin').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40) || 'admin';
  const displayName = (params.displayName || 'Store Administrator').trim().slice(0, 80) || 'Store Administrator';
  const password = params.password;

  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return { ok: false, error: 'Password must be between 8 and 128 characters.' };
  }

  const hashed = hashPassword(password);
  try {
    const res = db
      .prepare(
        `INSERT INTO admin_users (username, display_name, role, password_hash, is_active, created_at)
         VALUES (?, ?, 'super_admin', ?, 1, ?)`
      )
      .run(username, displayName, hashed, new Date().toISOString());

    return {
      ok: true,
      user: {
        userId: Number(res.lastInsertRowid),
        username,
        displayName,
        role: 'super_admin',
      },
    };
  } catch {
    return { ok: false, error: 'Administrator account was already claimed.' };
  }
}

export function authenticateAdmin(
  usernameInput: string | undefined,
  password: string
): AuthenticatedAdmin | null {
  if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
    return null;
  }

  const normalizedUsername = (usernameInput || 'admin').trim().toLowerCase();

  // Configured ADMIN_PASSWORD env var always overrides fallback credentials for super_admin
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (envPass && envPass.length > 0 && timingSafeCompareStrings(password, envPass)) {
    return {
      userId: 0,
      username: normalizedUsername || 'admin',
      displayName: 'Store Administrator',
      role: 'super_admin',
    };
  }

  // Look up active admin user by username (or first active user if username omitted)
  const row = (
    normalizedUsername
      ? db
          .prepare('SELECT * FROM admin_users WHERE username = ? AND is_active = 1')
          .get(normalizedUsername)
      : db.prepare('SELECT * FROM admin_users WHERE is_active = 1 ORDER BY id ASC LIMIT 1').get()
  ) as Record<string, unknown> | undefined;

  if (!row) return null;
  if (!verifyPasswordHash(password, String(row.password_hash))) return null;

  return {
    userId: Number(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    role: String(row.role) as AdminRole,
  };
}

export function issueAdminToken(user: AuthenticatedAdmin): {
  token: string;
  expiresAt: number;
  user: AuthenticatedAdmin;
} {
  const exp = Date.now() + TOKEN_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = Buffer.from(
    JSON.stringify({
      uid: user.userId,
      usr: user.username,
      name: user.displayName,
      role: user.role,
      exp,
      nonce,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningKey()).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt: exp, user };
}

export function verifyAdminToken(token: string): AuthenticatedAdmin | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!['super_admin', 'manager', 'staff'].includes(parsed.role)) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return {
      userId: Number(parsed.uid || 0),
      username: String(parsed.usr || 'admin'),
      displayName: String(parsed.name || 'Administrator'),
      role: parsed.role as AdminRole,
    };
  } catch {
    return null;
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const admin = verifyAdminToken(token);
  if (!admin) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  req.adminUser = admin;
  next();
}

export function requireRole(...allowedRoles: AdminRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.adminUser || !allowedRoles.includes(req.adminUser.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }
    next();
  };
}
