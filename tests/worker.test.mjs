import assert from 'node:assert/strict';
import workerDefault, { DuelRoom } from '../worker/index.js';

// Mock Cloudflare Durable Object State & Env
class MockStorage {
  constructor() { this.map = new Map(); }
  async get(k) { return this.map.get(k); }
  async put(k, v) { this.map.set(k, JSON.parse(JSON.stringify(v))); }
}

class MockDONamespace {
  constructor() { this.instances = new Map(); }
  idFromName(name) { return name; }
  get(id) {
    if (!this.instances.has(id)) {
      this.instances.set(id, new DuelRoom({ storage: new MockStorage() }, {}));
    }
    return this.instances.get(id);
  }
}

async function run() {
  console.log('Testing Cloudflare Worker + DuelRoom Durable Object...\n');

  const env = {
    DUEL_ROOM: new MockDONamespace(),
    ASSETS: {
      fetch: async () => new Response('<html>static ok</html>', { status: 200 }),
    },
  };

  // 1. Health endpoint
  const healthRes = await workerDefault.fetch(new Request('https://ygo04.workers.dev/api/health'), env);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.equal(health.runtime, 'cloudflare-worker');
  assert.equal(health.deckStats.total, 40);
  console.log('  PASS: Worker /api/health returns runtime=cloudflare-worker & 40-card stats');

  // 2. Static asset fallback
  const htmlRes = await workerDefault.fetch(new Request('https://ygo04.workers.dev/'), env);
  assert.equal(htmlRes.status, 200);
  assert.match(await htmlRes.text(), /static ok/);
  console.log('  PASS: Worker falls through to ASSETS binding for static mobile UI');

  // 3. Create Room -> Join Room -> State -> Action -> Rematch
  const createRes = await workerDefault.fetch(new Request('https://ygo04.workers.dev/api/rooms', { method: 'POST' }), env);
  assert.equal(createRes.status, 200);
  const created = await createRes.json();
  assert.equal(created.code.length, 4);
  assert.equal(created.player, 0);
  assert.equal(created.status, 'waiting');

  const joinRes = await workerDefault.fetch(new Request(`https://ygo04.workers.dev/api/rooms/${created.code}/join`, { method: 'POST' }), env);
  assert.equal(joinRes.status, 200);
  const joined = await joinRes.json();
  assert.equal(joined.player, 1);
  assert.equal(joined.status, 'active');
  assert.ok(joined.view);
  assert.equal(joined.view.players[0].lp, 8000);
  assert.equal(joined.view.players[1].lp, 8000);

  // Check state for player 0
  const st0Res = await workerDefault.fetch(new Request(`https://ygo04.workers.dev/api/rooms/${created.code}/state?token=${created.token}`), env);
  const st0 = await st0Res.json();
  assert.equal(st0.status, 'active');
  assert.equal(st0.view.viewerPlayer, 0);

  // Active turn player ends turn via /action
  const activePlayer = st0.view.turnPlayer;
  const activeToken = activePlayer === 0 ? created.token : joined.token;
  const actRes = await workerDefault.fetch(
    new Request(`https://ygo04.workers.dev/api/rooms/${created.code}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: activeToken, action: { type: 'end_turn' } }),
    }),
    env
  );
  assert.equal(actRes.status, 200);
  const afterAct = await actRes.json();
  assert.equal(afterAct.ok, true);
  assert.equal(afterAct.view.turn, 2);

  // Rematch resets to Turn 1
  const remRes = await workerDefault.fetch(
    new Request(`https://ygo04.workers.dev/api/rooms/${created.code}/rematch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: created.token }),
    }),
    env
  );
  const rem = await remRes.json();
  assert.equal(rem.ok, true);
  assert.equal(rem.view.turn, 1);
  console.log('  PASS: Worker Durable Object DuelRoom create/join/state/action/rematch flow works end-to-end');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
