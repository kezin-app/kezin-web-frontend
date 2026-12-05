// Production server: renders pages on the server (BRQ-12 FR-120) and serves the built files.
// Start with `npm run build` then `npm start`. No extra packages are needed (plain Node.js).
//
// - GET /v1/...      → forwarded to the backend (KEZIN_API_URL), so the browser talks to one domain
// - static files     → dist/client (scripts, styles, fonts, icons)
// - any other page   → rendered by dist/server/entry-server.js with the right HTTP status
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

// Read .env.local / .env (simple KEY=value lines) without extra packages.
for (const file of ['.env.local', '.env']) {
  const p = path.join(root, file);
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

const PORT = Number(process.env.PORT || 3000);
const API = (process.env.KEZIN_API_URL || 'http://localhost:8000').replace(/\/+$/, '');
const clientDir = path.join(root, 'dist', 'client');
const template = fs.readFileSync(path.join(clientDir, 'index.html'), 'utf8');
const { render } = await import(pathToFileURL(path.join(root, 'dist', 'server', 'entry-server.js')).href);

const TYPES = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
};

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (urlPath === '/' || urlPath.endsWith('.html')) return false;
  const file = path.normalize(path.join(clientDir, urlPath));
  if (!file.startsWith(clientDir) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return false;
  const immutable = urlPath.startsWith('/assets/');
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
  });
  fs.createReadStream(file).pipe(res);
  return true;
}

function proxyApi(req, res) {
  const target = new URL(req.url, API);
  const client = target.protocol === 'https:' ? https : http;
  const headers = { ...req.headers, host: target.host };
  const upstream = client.request(target, { method: req.method, headers }, (up) => {
    res.writeHead(up.statusCode || 502, up.headers);
    up.pipe(res);
  });
  upstream.on('error', () => {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Backend unavailable', code: 502, details: { type: 'snackbar', status_code: 502, error_code: 'BAD_GATEWAY' } }));
  });
  req.pipe(upstream);
}

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
};

http
  .createServer(async (req, res) => {
    try {
      if (req.url.startsWith('/v1/')) return proxyApi(req, res);
      if (req.method === 'GET' && serveStatic(req, res)) return;
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405);
        return res.end();
      }

      const proto = req.headers['x-forwarded-proto'] || 'http';
      const origin = `${proto}://${req.headers.host}`;
      const result = await render({
        url: req.url,
        origin,
        acceptLanguage: req.headers['accept-language'],
        cookie: req.headers.cookie,
        apiBase: API,
      });

      if (result.redirect) {
        res.writeHead(302, { Location: result.redirect, 'Cache-Control': 'no-store', Vary: 'Accept-Language, Cookie', ...securityHeaders });
        return res.end();
      }

      const lang = req.url.split('/')[1]?.slice(0, 2) || 'ru';
      const page = template
        .replace('<!--app-lang-->', ['kk', 'ru', 'en'].includes(lang) ? lang : 'ru')
        .replace('<!--app-head-->', result.head)
        .replace('<!--app-html-->', result.html)
        .replace('<!--app-data-->', result.data);
      res.writeHead(result.status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': result.cacheControl, ...securityHeaders });
      res.end(req.method === 'HEAD' ? undefined : page);
    } catch (e) {
      console.error(e);
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Server error');
    }
  })
  .listen(PORT, () => {
    console.log(`Kezin web: http://localhost:${PORT}  (API: ${API})`);
  });
