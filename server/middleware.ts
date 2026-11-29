// ============================================================
// server/middleware.ts
// Security headers, dynamic CORS, rate limiters, and error handlers
// ============================================================

import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import type { Request, Response, NextFunction } from 'express';

const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3001',
  'http://localhost:4173',
  'https://aeroguard.web.app',
  'https://aeroguard.firebaseapp.com',
];

export const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'", 'https://*.googleapis.com', 'http://localhost:*'],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
});

const EXTRA_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

function isAllowedOrigin(origin: string): boolean {
  if (ALLOWED_ORIGINS.includes(origin) || EXTRA_ORIGINS.includes(origin)) return true;
  try {
    const { protocol, hostname } = new URL(origin);
    if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
    return protocol === 'https:' && (hostname.endsWith('.vercel.app') || hostname.endsWith('.onrender.com'));
  } catch {
    return false;
  }
}

export const corsMiddleware = cors((req, callback) => {
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  // No Origin header, or same-origin request (works for custom domains too)
  let sameOrigin = false;
  if (origin) {
    try {
      sameOrigin = new URL(origin).host === host;
    } catch {
      sameOrigin = false;
    }
  }
  if (!origin || sameOrigin || isAllowedOrigin(origin)) {
    return callback(null, { origin: true, methods: ['GET', 'POST'], allowedHeaders: ['Content-Type'], credentials: false });
  }
  return callback(Object.assign(new Error(`CORS policy violation: ${origin}`), { status: 403 }));
});

export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again in a minute.' },
});

export function safeErrorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if ((err as { status?: number })?.status === 403) {
    res.status(403).json({ error: 'Origin not allowed' });
    return;
  }
  console.error('[SECURITY AUDIT] Internal Server Error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
}