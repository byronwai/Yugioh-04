// Cloudflare Worker + Durable Object (DuelRoom) for Yu-Gi-Oh! 04 Format Duel
// Serves static mobile web assets via Workers Static Assets + edge PvP rooms!

import { createDuelState, applyAction, getPlayerView } from '../public/js/engine.js';
import { CARDS, DECK_STATS } from '../public/js/cards.js';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

function randomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[bytes[i] % chars.length];
  return out;
}

function randomToken() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return json({
        ok: true,
        runtime: 'cloudflare-worker',
        format: 'Yu-Gi-Oh! 04 Format (2004 New Expert Rules)',
        deckStats: DECK_STATS,
        lanUrls: [],
      });
    }

    if (url.pathname === '/api/deck' && request.method === 'GET') {
      return json({ stats: DECK_STATS, cards: CARDS });
    }

    // Create room -> allocate unique 4-letter Durable Object instance
    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      const code = randomCode();
      const id = env.DUEL_ROOM.idFromName(code);
      const stub = env.DUEL_ROOM.get(id);
      return stub.fetch(new Request(`https://room.internal/create?code=${code}`, { method: 'POST' }));
    }

    // Room routes -> forward to Durable Object keyed by room code
    const m = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]{4})\/(join|state|action|rematch)$/i);
    if (m) {
      const code = m[1].toUpperCase();
      const sub = m[2];
      const id = env.DUEL_ROOM.idFromName(code);
      const stub = env.DUEL_ROOM.get(id);
      const targetUrl = `https://room.internal/${sub}${url.search}`;
      return stub.fetch(new Request(targetUrl, {
        method: request.method,
        headers: request.headers,
        body: request.method === 'POST' ? await request.text() : undefined,
      }));
    }

    // Serve mobile-first web assets from Workers Static Assets binding
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};

// ==================== DURABLE OBJECT: DUEL ROOM ====================

export class DuelRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.room = null;
  }

  async load() {
    if (!this.room) {
      this.room = (await this.ctx.storage.get('room')) || null;
    }
    return this.room;
  }

  async save() {
    if (this.room) {
      this.room.updatedAt = Date.now();
      await this.ctx.storage.put('room', this.room);
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    const p = url.pathname;

    if (p === '/create' && request.method === 'POST') {
      const code = url.searchParams.get('code') || randomCode();
      const token0 = randomToken();
      this.room = {
        code,
        status: 'waiting',
        tokens: [token0, null],
        state: null,
        updatedAt: Date.now(),
      };
      await this.save();
      return json({ code, token: token0, player: 0, status: 'waiting' });
    }

    const room = await this.load();
    if (!room) return json({ error: 'Room not found' }, 404);

    if (p === '/join' && request.method === 'POST') {
      if (room.tokens[1]) return json({ error: 'Room is full' }, 409);
      const token1 = randomToken();
      room.tokens[1] = token1;
      room.status = 'active';
      room.state = createDuelState();
      await this.save();
      return json({
        code: room.code,
        token: token1,
        player: 1,
        status: 'active',
        view: getPlayerView(room.state, 1),
      });
    }

    if (p === '/state' && request.method === 'GET') {
      const token = url.searchParams.get('token');
      const player = room.tokens.indexOf(token);
      if (player === -1) return json({ error: 'Invalid token' }, 403);
      return json({
        code: room.code,
        status: room.status,
        player,
        view: room.state ? getPlayerView(room.state, player) : null,
      });
    }

    if (p === '/action' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const player = room.tokens.indexOf(body.token);
      if (player === -1) return json({ error: 'Invalid token' }, 403);
      if (!room.state) return json({ error: 'Game not started' }, 400);
      const result = applyAction(room.state, player, body.action || {});
      if (!result.ok) return json({ error: result.error }, 400);
      await this.save();
      return json({ ok: true, view: getPlayerView(room.state, player) });
    }

    if (p === '/rematch' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const player = room.tokens.indexOf(body.token);
      if (player === -1) return json({ error: 'Invalid token' }, 403);
      room.state = createDuelState();
      await this.save();
      return json({ ok: true, view: getPlayerView(room.state, player) });
    }

    return json({ error: 'Not found' }, 404);
  }
}
