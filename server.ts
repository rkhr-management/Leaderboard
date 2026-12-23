import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const RUNTIME_DIR = path.join(__dirname, '.runtime');
const ADMIN_AUTH_FILE = path.join(RUNTIME_DIR, 'admin-auth.json');
const MIN_PASSWORD_LEN = 6;
const MAX_PASSWORD_LEN = 128;

type AdminAuthMode = 'env' | 'claimed' | 'setup_required';

interface StoredAdminHash {
  salt: string;
  hash: string;
}

const attemptBuckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const bucket = attemptBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    attemptBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > 15;
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function readClaimedAdminHash(): StoredAdminHash | null {
  try {
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminHash>;
    if (
      typeof parsed.salt === 'string' &&
      /^[0-9a-f]{32}$/i.test(parsed.salt) &&
      typeof parsed.hash === 'string' &&
      /^[0-9a-f]{128}$/i.test(parsed.hash)
    ) {
      return { salt: parsed.salt, hash: parsed.hash };
    }
    return null;
  } catch {
    return null;
  }
}

function writeClaimedAdminHash(password: string): void {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  fs.mkdirSync(RUNTIME_DIR, { recursive: true, mode: 0o700 });
  const tmpFile = `${ADMIN_AUTH_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify({ salt, hash }), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, ADMIN_AUTH_FILE);
}

function getAdminAuthMode(): AdminAuthMode {
  if (getEnvAdminPassword().length > 0) return 'env';
  if (readClaimedAdminHash()) return 'claimed';
  return 'setup_required';
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyAgainstScrypt(password: string, stored: StoredAdminHash): boolean {
  const derived = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
    const mode = getAdminAuthMode();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: mode !== 'setup_required',
      mode,
    });
  });

  app.post('/api/auth/admin-setup', (req: Request, res: Response) => {
    const mode = getAdminAuthMode();
    if (mode !== 'setup_required') {
      res.status(409).json({
        ok: false,
        error: 'Admin password is already configured.',
      });
      return;
    }

    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    if (rawPassword.length < MIN_PASSWORD_LEN || rawPassword.length > MAX_PASSWORD_LEN) {
      res.status(400).json({
        ok: false,
        error: `Password must be between ${MIN_PASSWORD_LEN} and ${MAX_PASSWORD_LEN} characters.`,
      });
      return;
    }

    try {
      writeClaimedAdminHash(rawPassword);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ ok: false, error: 'Unable to save admin password.' });
    }
  });

  app.post('/api/auth/admin-verify', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(ip)) {
      res.status(429).json({
        ok: false,
        error: 'Too many attempts. Please wait a minute and try again.',
      });
      return;
    }

    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!rawPassword || rawPassword.length > 256) {
      res.status(400).json({ ok: false, error: 'Please enter the admin password.' });
      return;
    }

    const envPassword = getEnvAdminPassword();
    if (envPassword.length > 0) {
      if (safeEqualStrings(rawPassword, envPassword)) {
        res.json({ ok: true });
      } else {
        res.status(401).json({ ok: false, error: 'Incorrect admin password.' });
      }
      return;
    }

    const stored = readClaimedAdminHash();
    if (!stored) {
      res.status(409).json({
        ok: false,
        error: 'Admin password has not been set up yet.',
      });
      return;
    }

    if (verifyAgainstScrypt(rawPassword, stored)) {
      res.json({ ok: true });
    } else {
      res.status(401).json({ ok: false, error: 'Incorrect admin password.' });
    }
  });

  app.post('/api/auth/admin-change-password', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(ip)) {
      res.status(429).json({
        ok: false,
        error: 'Too many attempts. Please wait a minute and try again.',
      });
      return;
    }

    const mode = getAdminAuthMode();
    if (mode === 'env') {
      res.status(409).json({
        ok: false,
        error: 'The primary admin password is locked by the ADMIN_PASSWORD environment secret.',
      });
      return;
    }
    if (mode !== 'claimed') {
      res.status(409).json({
        ok: false,
        error: 'Admin password has not been set up yet.',
      });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword || currentPassword.length > 256) {
      res.status(400).json({ ok: false, error: 'Please enter your current password.' });
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LEN || newPassword.length > MAX_PASSWORD_LEN) {
      res.status(400).json({
        ok: false,
        error: `Password must be between ${MIN_PASSWORD_LEN} and ${MAX_PASSWORD_LEN} characters.`,
      });
      return;
    }

    const stored = readClaimedAdminHash();
    if (!stored || !verifyAgainstScrypt(currentPassword, stored)) {
      res.status(401).json({ ok: false, error: 'Current password is incorrect.' });
      return;
    }

    try {
      writeClaimedAdminHash(newPassword);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ ok: false, error: 'Unable to update admin password.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
