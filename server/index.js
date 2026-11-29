import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createSpeechRouter } from './routes/speech.js';
import { loadEnv } from './lib/load-env.js';

// Local convention only. In the container the environment comes from compose and
// .env is excluded from the image, so this finds nothing and does nothing.
loadEnv();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');

// Version from package.json or default
const APP_VERSION = '0.1.0';

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self';"
  );
  res.setHeader(
    'Permissions-Policy',
    'camera=(self), microphone=(self), geolocation=(self)'
  );
  next();
});

// Health check endpoint
app.get('/healthz', (req, res) => {
  res.json({
    ok: true,
    version: APP_VERSION,
    speech: {
      tts: Boolean(process.env.SARVAM_API_KEY),
      asr: Boolean(process.env.SARVAM_API_KEY),
    },
  });
});

// Speech routes. Mounted before the static handlers so /api never falls through
// to the SPA shell.
app.use('/api', createSpeechRouter({ dataDir: DATA_DIR, env: process.env }));

// Serve Vite build output
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));

// Serve verify page
const verifyPath = path.join(__dirname, '..', 'public', 'verify');
app.use('/verify', express.static(verifyPath));

// SPA fallback: serve index.html for all non-API GET requests
app.get('*', (req, res) => {
  // Skip API routes
  if (req.path.startsWith('/api/') || req.path === '/healthz') {
    return res.status(404).json({ error: 'Not found' });
  }
  res.sendFile(path.join(distPath, 'index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`SAAKSHI server listening on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/healthz`);
  console.log(`Verify page: http://localhost:${PORT}/verify/`);
});
