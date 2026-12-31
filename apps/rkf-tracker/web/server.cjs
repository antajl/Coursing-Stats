// Local Dev Server for my.coursing-stats.ru (apps/rkf-tracker/web)
// Zero external dependencies — runs on standard Node.js

const http = require('http');
const fs = require('fs');
const path = require('path');
const https = require('https');

const PORT = 4200;
const WEB_DIR = path.resolve(__dirname);
const SHARED_DIR = path.resolve(path.dirname(WEB_DIR), 'shared');
const ALLOWED_ORIGINS = new Set([`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`]);
const MAX_PROXY_BODY_BYTES = 1024 * 1024;
const PROXY_TIMEOUT_MS = 15_000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

const server = http.createServer((req, res) => {
  // Restrict CORS strictly to local dev server origins
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(ALLOWED_ORIGINS.has(origin) || !origin ? 204 : 403);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
  let pathname;
  try {
    pathname = decodeURIComponent(parsedUrl.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  // Local CORS proxy for RKF Online API
  if (pathname.startsWith('/api/rkf/')) {
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Forbidden origin' }));
      return;
    }
    const contentLength = Number(req.headers['content-length'] || 0);
    if (contentLength > MAX_PROXY_BODY_BYTES) {
      res.writeHead(413, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Payload too large' }));
      return;
    }
    const targetPath = pathname.replace(/^\/api\/rkf/, '/api') + parsedUrl.search;
    const authHeader = req.headers['authorization'] || '';

    const proxyReq = https.request({
      hostname: 'rkf.online',
      port: 443,
      path: targetPath,
      method: req.method,
      timeout: PROXY_TIMEOUT_MS,
      headers: {
        'authorization': authHeader,
        'accept': 'application/json',
        'content-type': req.headers['content-type'] || 'application/json',
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) CoursingStats-Tracker/1.0'
      }
    }, (proxyRes) => {
      const headers = {
        'Content-Type': proxyRes.headers['content-type'] || 'application/json',
      };
      if (ALLOWED_ORIGINS.has(origin)) {
        headers['Access-Control-Allow-Origin'] = origin;
        headers['Vary'] = 'Origin';
      }
      res.writeHead(proxyRes.statusCode, headers);
      proxyRes.pipe(res);
    });

    proxyReq.on('timeout', () => {
      proxyReq.destroy(new Error('Upstream timeout'));
    });

    proxyReq.on('error', (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Proxy error', details: err.message }));
      }
    });

    let received = 0;
    req.on('data', (chunk) => {
      received += chunk.length;
      if (received > MAX_PROXY_BODY_BYTES) {
        req.destroy();
        proxyReq.destroy();
        if (!res.headersSent) {
          res.writeHead(413, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Payload too large' }));
        }
        return;
      }
      proxyReq.write(chunk);
    });
    req.on('end', () => proxyReq.end());
    req.on('error', () => proxyReq.destroy());
    return;
  }

  // Serve static files with strict root containment
  if (pathname.includes('\\') || pathname.includes('\0')) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }
  if (pathname === '/') pathname = '/index.html';
  const baseDir = pathname.startsWith('/shared/') ? SHARED_DIR : WEB_DIR;
  const relPath = (pathname.startsWith('/shared/') ? pathname.slice('/shared/'.length) : pathname.slice(1));
  const filePath = path.resolve(baseDir, relPath);
  if (filePath !== baseDir && !filePath.startsWith(baseDir + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[my.coursing-stats.ru] Local test server running at http://localhost:${PORT}`);
  console.log(`[my.coursing-stats.ru] Web directory: ${WEB_DIR}`);
});
