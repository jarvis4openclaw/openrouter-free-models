// Standalone free-models server (Hono).
// One process: /api/free-models JSON endpoint + static dist/ with SPA fallback.
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { readFileSync, existsSync, statSync } from 'fs';
import { join, normalize, extname } from 'path';

import freeModelsRoutes from './server/api/free-models.mjs';

const PORT = Number(process.env.PORT || 3999);
const DIST = join(process.cwd(), 'dist');

const app = new Hono();

app.route('/api/free-models', freeModelsRoutes);

// --- Static file serving with SPA fallback ---
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  '.map': 'application/json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function sendFile(c, filePath, cacheable) {
  try {
    const data = readFileSync(filePath);
    c.header('Content-Type', MIME[extname(filePath)] || 'application/octet-stream');
    c.header('Cache-Control', cacheable ? 'public, max-age=31536000, immutable' : 'no-cache');
    return c.body(data);
  } catch {
    return null;
  }
}

app.get('*', (c) => {
  const urlPath = decodeURIComponent(new URL(c.req.url).pathname);
  const resolved = normalize(join(DIST, urlPath));
  if (!resolved.startsWith(DIST)) return c.text('Forbidden', 403); // traversal guard
  if (urlPath.startsWith('/assets/')) {
    const hit = sendFile(c, resolved, true);
    if (hit) return hit;
  } else if (resolved !== DIST && statSync(resolved, { throwIfNoEntry: false })?.isFile()) {
    const hit = sendFile(c, resolved, false);
    if (hit) return hit;
  }
  // SPA fallback
  const indexPath = join(DIST, 'index.html');
  if (!existsSync(indexPath)) {
    return c.text('dist/index.html missing — run `npm run build` first', 500);
  }
  return sendFile(c, indexPath, false) ?? c.text('Internal error', 500);
});

serve({ fetch: app.fetch, port: PORT, hostname: '0.0.0.0' }, () => {
  console.log(`[free-models] listening on http://0.0.0.0:${PORT}`);
});
