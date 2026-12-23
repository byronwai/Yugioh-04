// Local Mobile-Access Web Server (Zero external dependencies, Node 18+)
// Binds to 0.0.0.0 so phones on the same Wi-Fi can open & duel immediately!

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createDuelState, applyAction, getPlayerView } from '../public/js/engine.js';
import { CARDS, DECK_STATS } from '../public/js/cards.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const PORT = Number(process.env.PORT || 8788);
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

// In-memory PvP room registry (same contract as Cloudflare Durable Object)
const rooms = new Map();

function randomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[crypto.randomInt(chars.length)];
  return out;
}

function randomToken() {
  return crypto.randomBytes(12).toString('hex');
}

function getLanUrls() {
  const urls = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${PORT}`);
      }
    }
  }
  return urls;
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(obj));
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return {};
  }
}

async function handleApi(req, res, url) {
  const p = url.pathname;

  if (p === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      runtime: 'local-node',
      format: 'Yu-Gi-Oh! 04 Format (2004 New Expert Rules)',
      deckStats: DECK_STATS,
      lanUrls: getLanUrls(),
    });
  }

  if (p === '/api/deck' && req.method === 'GET') {
    return sendJson(res, 200, { stats: DECK_STATS, cards: CARDS });
  }

  // Create PvP room
  if (p === '/api/rooms' && req.method === 'POST') {
    let code = randomCode();
    while (rooms.has(code)) code = randomCode();
    const token0 = randomToken();
    rooms.set(code, {
      code,
      status: 'waiting',
      tokens: [token0, null],
      state: null,
      updatedAt: Date.now(),
    });
    return sendJson(res, 200, { code, token: token0, player: 0, status: 'waiting' });
  }

  const m = p.match(/^\/api\/rooms\/([A-Z0-9]{4})\/(join|state|action|rematch)$/i);
  if (m) {
    const code = m[1].toUpperCase();
    const sub = m[2];
    const room = rooms.get(code);
    if (!room) return sendJson(res, 404, { error: 'Room not found' });

    if (sub === 'join' && req.method === 'POST') {
      if (room.tokens[1]) return sendJson(res, 409, { error: 'Room is full' });
      const token1 = randomToken();
      room.tokens[1] = token1;
      room.status = 'active';
      room.state = createDuelState();
      room.updatedAt = Date.now();
      return sendJson(res, 200, {
        code,
        token: token1,
        player: 1,
        status: 'active',
        view: getPlayerView(room.state, 1),
      });
    }

    if (sub === 'state' && req.method === 'GET') {
      const token = url.searchParams.get('token');
      const player = room.tokens.indexOf(token);
      if (player === -1) return sendJson(res, 403, { error: 'Invalid token' });
      return sendJson(res, 200, {
        code,
        status: room.status,
        player,
        view: room.state ? getPlayerView(room.state, player) : null,
      });
    }

    if (sub === 'action' && req.method === 'POST') {
      const body = await readBody(req);
      const player = room.tokens.indexOf(body.token);
      if (player === -1) return sendJson(res, 403, { error: 'Invalid token' });
      if (!room.state) return sendJson(res, 400, { error: 'Game not started' });
      const result = applyAction(room.state, player, body.action || {});
      if (!result.ok) return sendJson(res, 400, { error: result.error });
      room.updatedAt = Date.now();
      return sendJson(res, 200, {
        ok: true,
        view: getPlayerView(room.state, player),
      });
    }

    if (sub === 'rematch' && req.method === 'POST') {
      const body = await readBody(req);
      const player = room.tokens.indexOf(body.token);
      if (player === -1) return sendJson(res, 403, { error: 'Invalid token' });
      room.state = createDuelState();
      room.updatedAt = Date.now();
      return sendJson(res, 200, {
        ok: true,
        view: getPlayerView(room.state, player),
      });
    }
  }

  return sendJson(res, 404, { error: 'Not found' });
}

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const filePath = path.resolve(PUBLIC_DIR, `.${rel}`);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // Fallback to index.html for SPA routes
    const fallback = path.join(PUBLIC_DIR, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME['.html'] });
    fs.createReadStream(fallback).pipe(res);
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const noCache = ['.html', '.css', '.js', '.mjs'].includes(ext);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': noCache ? 'no-cache, no-store, must-revalidate' : 'public, max-age=300',
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) {
    await handleApi(req, res, url);
  } else {
    serveStatic(req, res, url);
  }
});

// Cleanup idle rooms (> 2 hours)
setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [k, r] of rooms) {
    if (r.updatedAt < cutoff) rooms.delete(k);
  }
}, 15 * 60 * 1000).unref();

server.listen(PORT, HOST, () => {
  console.log('\n======================================================');
  console.log('  Yu-Gi-Oh! 04 Format Mobile Web Server (ZH / EN / JA)');
  console.log('======================================================');
  console.log(`  Local Desktop : http://localhost:${PORT}`);
  const lans = getLanUrls();
  if (lans.length > 0) {
    for (const u of lans) console.log(`  Mobile (Wi-Fi): ${u}`);
  }
  console.log('======================================================\n');
});
