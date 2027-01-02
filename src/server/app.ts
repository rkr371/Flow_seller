import express from 'express';
import cookieParser from 'cookie-parser';
import { apiRouter } from './routes.ts';
import { handleOAuthPopupCallback } from './connections/routes.ts';
import { isAllowedOrigin } from './connections/oauthState.ts';
import { handleSupabaseCallback } from './supabaseAuth.ts';

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isServerless = Boolean(process.env['VERCEL'] || process.env['AWS_LAMBDA_FUNCTION_NAME']);
const uploadsDir = isServerless ? '/tmp/uploads' : path.resolve(__dirname, '../../uploads');
try {
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
} catch (err) {
  console.warn('[Server] Skipping uploads directory creation on read-only filesystem:', (err as Error).message);
}

export const app = express();

// Trust reverse proxies (Nginx / Vercel) so X-Forwarded-Proto: https enables Secure cookies
app.set('trust proxy', 1);

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use(cookieParser());

// Serve public assets (logos, videos, static media)
const publicDir = path.resolve(__dirname, '../../public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
}

// Serve hosted product images
app.use('/uploads', express.static(uploadsDir));

// Security headers & exact-origin-checked CORS
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  const requestOrigin = req.headers.origin;
  if (requestOrigin && isAllowedOrigin(requestOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', requestOrigin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  next();
});

// Unified OAuth 2.0 Popup Callback Routes (with and without trailing slash)
app.get(['/auth/callback', '/auth/callback/'], handleOAuthPopupCallback);
app.get(['/auth/supabase-callback', '/auth/supabase-callback/'], handleSupabaseCallback);

// Mount REST API endpoints
app.use('/api', apiRouter);

export default app;

