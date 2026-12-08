'use strict';

// Industrial Tools — Stage 1 server
// Zero-dependency Node.js http server (built-ins only).
//
// NOTE ON PASSWORDS: user passwords are stored in plain text at this stage
// ONLY because this is Stage 1 scaffolding. The seeded admin password below
// ("changeme123") is a TEMPORARY first-login password and MUST be changed
// immediately after first login. Password hashing and a real database are
// planned for a later stage — do not treat this as production-ready auth.

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// ---------------------------------------------------------------------------
// In-memory data store (Stage 1 only — data resets when the server restarts)
// ---------------------------------------------------------------------------

const users = [
  // TEMPORARY first-login admin password — change immediately after login.
  { username: 'augus', password: 'changeme123', name: 'Augus Barasa', role: 'admin' },
];

const sessions = new Map(); // token -> username
const quotations = []; // {id, createdAt, salesman, company, model, price, status}
let nextQuotationId = 1;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e6) req.destroy(); // basic safety cap
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        resolve(null); // malformed JSON
      }
    });
    req.on('error', () => resolve(null));
  });
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      cookies[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return cookies;
}

function currentUser(req) {
  const token = parseCookies(req).session;
  if (!token) return null;
  const username = sessions.get(token);
  if (!username) return null;
  return users.find((u) => u.username === username) || null;
}

function serveStatic(req, res, urlPath) {
  let filePath = urlPath === '/' ? '/index.html' : urlPath;
  // Prevent path traversal
  const safePath = path.normalize(path.join(PUBLIC_DIR, filePath));
  if (!safePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(safePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const ext = path.extname(safePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // --- API routes ---
  if (pathname.startsWith('/api/')) {
    // POST /api/login
    if (pathname === '/api/login' && req.method === 'POST') {
      const body = await readJsonBody(req);
      if (!body) return sendJson(res, 400, { ok: false, error: 'Invalid JSON' });
      const user = users.find(
        (u) => u.username === body.username && u.password === body.password
      );
      if (!user) return sendJson(res, 401, { ok: false, error: 'Wrong username or password' });
      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, user.username);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': `session=${token}; HttpOnly; Path=/; SameSite=Lax`,
      });
      return res.end(JSON.stringify({ ok: true, name: user.name, role: user.role }));
    }

    // POST /api/logout
    if (pathname === '/api/logout' && req.method === 'POST') {
      const token = parseCookies(req).session;
      if (token) sessions.delete(token);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': 'session=; HttpOnly; Path=/; Max-Age=0',
      });
      return res.end(JSON.stringify({ ok: true }));
    }

    // GET /api/me
    if (pathname === '/api/me' && req.method === 'GET') {
      const user = currentUser(req);
      if (!user) return sendJson(res, 401, { ok: false, error: 'Not logged in' });
      return sendJson(res, 200, {
        ok: true,
        username: user.username,
        name: user.name,
        role: user.role,
      });
    }

    // Quotations — all require login
    if (pathname === '/api/quotations') {
      const user = currentUser(req);
      if (!user) return sendJson(res, 401, { ok: false, error: 'Not logged in' });

      if (req.method === 'GET') {
        return sendJson(res, 200, { ok: true, quotations });
      }

      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        if (!body) return sendJson(res, 400, { ok: false, error: 'Invalid JSON' });
        const quotation = {
          id: nextQuotationId++,
          createdAt: new Date().toISOString(),
          salesman: String(body.salesman || ''),
          company: String(body.company || '').toUpperCase(),
          model: String(body.model || ''),
          price: Number(body.price) || 0,
          status: String(body.status || 'Sent'),
        };
        quotations.push(quotation);
        return sendJson(res, 201, { ok: true, quotation });
      }
    }

    return sendJson(res, 404, { ok: false, error: 'Unknown API endpoint' });
  }

  // --- Static files ---
  if (req.method === 'GET') {
    return serveStatic(req, res, pathname);
  }

  res.writeHead(405);
  res.end('Method not allowed');
});

server.listen(PORT, () => {
  console.log(`Industrial Tools (Stage 1) listening on port ${PORT}`);
});
