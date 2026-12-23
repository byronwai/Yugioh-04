// Yu-Gi-Oh! 04 Format — Pro-Gamer Master Duel Experience
// FLIP Card Flights · Drag-to-Place & Drag-to-Attack + Live Battle Math · AI Action Telegraphing
// On-Board Chain Link Medallions (C1/C2) · 04 Chaos GY Light/Dark Counter · Layered Foley SFX

import { CARDS, ATTRIBUTES, RACES, SPELL_SUBTYPES, TRAP_SUBTYPES } from './cards.js';
import { t } from './i18n.js';
import { createDuelState, applyAction, getPlayerView, opp } from './engine.js';
import { chooseAiAction } from './ai.js';
import { renderAuthenticCard, renderCardBackImage, getArtUrl } from './art.js';
import { ICONS } from './icons.js';
import { vfx } from './fx.js';
import { sfx } from './sound.js';

const appEl = document.getElementById('app');

const ui = {
  lang: localStorage.getItem('ygo04_lang') || detectDefaultLang(),
  screen: 'menu',
  mode: 'ai',
  aiDifficulty: localStorage.getItem('ygo04_diff') || 'duelist',
  localState: null,
  view: null,
  myPlayer: 0,
  roomCode: '',
  roomToken: '',
  roomPollTimer: null,
  roomStatus: null,
  selectedCardUid: null,
  placing: null, // { action, zoneType: 'monster'|'st', cardId }
  hoveredCardId: 'bls',
  inspectCardId: null,
  zoneModal: null,
  showLog: false,
  showGuide: false,
  guideTab: 'rules',
  showLanModal: false,
  lanUrls: [],
  passPrivacyFor: null,
  painfulPicked: [],
  kycooPicked: [],
  pickerPickedUid: null,
  pickerPreviewCardId: null,
  toastMsg: '',
  toastTimer: null,
  lastEventSeq: 0,
  lastPhaseKey: '',
  lastChainLen: 0,
  cutin: null,
  cutinTimer: null,
  aiReveal: null, // { cardId, verb, meta }
  aiRevealTimer: null,
  dmgPop: null,
  dmgTimer: null,
  aiTimer: null,
  displayLp: [8000, 8000],
  lpAnimRaf: null,
  lpHitSide: null,
  // FLIP animation tracking
  prevPosMap: new Map(),
};

// Active pointer drag state (kept outside re-render loop for 60fps zero-lag drag!)
const drag = {
  active: false,
  started: false,
  kind: null, // 'hand_play' | 'attack'
  cardUid: null,
  cardId: null,
  action: null,
  zoneType: null,
  startX: 0,
  startY: 0,
  originX: 0,
  originY: 0,
  ghostEl: null,
  tipEl: null,
  hoverSlot: null,
  hoverTargetUid: null,
  hoverDirect: false,
  suppressClickUntil: 0,
};

function detectDefaultLang() {
  const nav = (navigator.language || 'zh').toLowerCase();
  if (nav.startsWith('ja')) return 'ja';
  if (nav.startsWith('en')) return 'en';
  return 'zh';
}

function setLang(l) {
  ui.lang = l;
  localStorage.setItem('ygo04_lang', l);
  render();
}

function setDifficulty(d) {
  ui.aiDifficulty = d;
  localStorage.setItem('ygo04_diff', d);
  render();
}

function diffLabel(d) {
  if (d === 'novice') return t(ui.lang, 'aiNovice');
  if (d === 'master') return t(ui.lang, 'aiMaster');
  return t(ui.lang, 'aiDuelist');
}

function showToast(msg) {
  ui.toastMsg = msg;
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => {
    ui.toastMsg = '';
    render();
  }, 2200);
  render();
}

function triggerCutin(text, cardId = null, boss = false) {
  ui.cutin = { id: Date.now() + Math.random(), text, cardId, boss };
  clearTimeout(ui.cutinTimer);
  ui.cutinTimer = setTimeout(() => {
    ui.cutin = null;
    render();
  }, 1250);
}

function triggerAiReveal(cardId, verb) {
  if (!cardId || !CARDS[cardId]) return;
  const def = CARDS[cardId];
  const meta = def.kind === 'monster' ? `${def.atk} / ${def.def}` : (def.kind === 'spell' ? SPELL_SUBTYPES[def.subtype]?.[ui.lang] : TRAP_SUBTYPES[def.subtype]?.[ui.lang]);
  ui.aiReveal = { cardId, verb, meta };
  clearTimeout(ui.aiRevealTimer);
  ui.aiRevealTimer = setTimeout(() => {
    ui.aiReveal = null;
    const el = document.querySelector('.ai-reveal-card');
    if (el) el.remove();
  }, 1450);
}

function triggerDmgPop(delta) {
  if (!delta) return;
  ui.dmgPop = { id: Date.now() + Math.random(), text: delta > 0 ? `+${delta}` : `${delta}`, heal: delta > 0 };
  clearTimeout(ui.dmgTimer);
  ui.dmgTimer = setTimeout(() => {
    ui.dmgPop = null;
    const el = document.querySelector('.md-dmg-pop');
    if (el) el.remove();
  }, 1100);
}

function animateLpCounters(target0, target1) {
  cancelAnimationFrame(ui.lpAnimRaf);
  const start0 = ui.displayLp[0];
  const start1 = ui.displayLp[1];
  if (start0 === target0 && start1 === target1) return;

  if (target0 < start0) ui.lpHitSide = 0;
  else if (target1 < start1) ui.lpHitSide = 1;

  const t0 = performance.now();
  const dur = 440;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    const ease = 1 - Math.pow(1 - k, 3);
    ui.displayLp[0] = Math.round(start0 + (target0 - start0) * ease);
    ui.displayLp[1] = Math.round(start1 + (target1 - start1) * ease);

    const el0 = document.querySelector('[data-lp-player="0"]');
    const el1 = document.querySelector('[data-lp-player="1"]');
    if (el0) el0.textContent = String(ui.displayLp[0]);
    if (el1) el1.textContent = String(ui.displayLp[1]);

    if (k < 1) {
      ui.lpAnimRaf = requestAnimationFrame(step);
    } else {
      ui.lpHitSide = null;
    }
  };
  ui.lpAnimRaf = requestAnimationFrame(step);
}

function cardName(cardId, short = false) {
  const d = CARDS[cardId];
  if (!d) return cardId;
  return (short ? d.shortName?.[ui.lang] : d.name?.[ui.lang]) || d.name.en;
}

function getChaosInfo(gy = []) {
  let light = 0, dark = 0, serpent = false;
  for (const c of gy) {
    const d = CARDS[c.cardId];
    if (!d) continue;
    if (d.kind === 'monster') {
      if (d.attribute === 'LIGHT') light++;
      if (d.attribute === 'DARK') dark++;
    }
    if (c.cardId === 'serpent') serpent = true;
  }
  return { light, dark, serpent, blsLive: light > 0 && dark > 0 };
}

function getElementCenter(selector, fallbackX, fallbackY) {
  const el = document.querySelector(selector);
  if (el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  return { x: fallbackX, y: fallbackY };
}

// ==================== FLIP SNAPSHOT & FLIGHT ANIMATION ====================

function captureSnapshot() {
  const rects = new Map();
  const handDock = document.querySelector('.md-hand-dock');
  const handScroll = handDock ? handDock.scrollLeft : 0;

  document.querySelectorAll('[data-card-uid]').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      rects.set(el.dataset.cardUid, { left: r.left, top: r.top, width: r.width, height: r.height, isHand: el.classList.contains('hand-card') });
    }
  });

  const deckEl = document.querySelector('.my-deck-anchor');
  const deckRect = deckEl ? deckEl.getBoundingClientRect() : null;
  return { rects, handScroll, deckRect };
}

function playFlipFlights(snap) {
  if (!snap) return;
  const handDock = document.querySelector('.md-hand-dock');
  if (handDock && snap.handScroll) handDock.scrollLeft = snap.handScroll;

  const myDeckCenter = snap.deckRect
    ? { x: snap.deckRect.left + snap.deckRect.width / 2, y: snap.deckRect.top + snap.deckRect.height / 2 }
    : { x: window.innerWidth - 40, y: window.innerHeight - 160 };

  document.querySelectorAll('[data-card-uid]').forEach((el) => {
    const uid = el.dataset.cardUid;
    const nowR = el.getBoundingClientRect();
    if (nowR.width === 0) return;

    const prev = snap.rects.get(uid);
    if (prev) {
      const dx = prev.left + prev.width / 2 - (nowR.left + nowR.width / 2);
      const dy = prev.top + prev.height / 2 - (nowR.top + nowR.height / 2);
      if (Math.hypot(dx, dy) > 16) {
        const sx = Math.max(0.55, Math.min(1.6, prev.width / nowR.width));
        const sy = Math.max(0.55, Math.min(1.6, prev.height / nowR.height));
        el.classList.add('flip-flying');
        el.style.transition = 'none';
        el.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
        void el.offsetWidth;
        el.style.transition = 'transform 330ms cubic-bezier(0.2, 0.88, 0.28, 1.04)';
        el.style.transform = '';
        setTimeout(() => {
          el.classList.remove('flip-flying');
          el.style.transition = '';
        }, 350);
      }
    } else if (el.classList.contains('hand-card') && snap.rects.size > 0) {
      // Newly drawn card flies smoothly out of the Deck pile into Hand!
      const dx = myDeckCenter.x - (nowR.left + nowR.width / 2);
      const dy = myDeckCenter.y - (nowR.top + nowR.height / 2);
      el.classList.add('flip-flying');
      el.style.transition = 'none';
      el.style.transform = `translate(${dx}px, ${dy}px) scale(0.5) rotate(14deg)`;
      el.style.opacity = '0.35';
      void el.offsetWidth;
      el.style.transition = 'transform 340ms cubic-bezier(0.18, 0.89, 0.32, 1.15), opacity 220ms ease-out';
      el.style.transform = '';
      el.style.opacity = '1';
      setTimeout(() => {
        el.classList.remove('flip-flying');
        el.style.transition = '';
        el.style.opacity = '';
      }, 360);
    }
  });
}

// ==================== GAME LIFECYCLE ====================

function startSoloAi() {
  stopTimers();
  ui.mode = 'ai';
  ui.myPlayer = 0;
  ui.localState = createDuelState();
  ui.displayLp = [8000, 8000];
  ui.selectedCardUid = null;
  ui.placing = null;
  ui.lastPhaseKey = '';
  ui.lastChainLen = 0;
  ui.screen = 'duel';
  syncLocalView();
  scheduleAiIfNeeded();
}

function startPassPlay() {
  stopTimers();
  ui.mode = 'pass';
  ui.localState = createDuelState();
  ui.displayLp = [8000, 8000];
  ui.myPlayer = ui.localState.turnPlayer;
  ui.selectedCardUid = null;
  ui.placing = null;
  ui.lastPhaseKey = '';
  ui.lastChainLen = 0;
  ui.screen = 'duel';
  ui.passPrivacyFor = ui.myPlayer;
  syncLocalView();
}

function stopTimers() {
  clearTimeout(ui.aiTimer);
  clearInterval(ui.roomPollTimer);
  cancelAnimationFrame(ui.lpAnimRaf);
  ui.aiTimer = null;
  ui.roomPollTimer = null;
}

function syncLocalView() {
  if (!ui.localState) return;
  if (ui.mode === 'pass') {
    const active = ui.localState.pending ? ui.localState.pending.player : ui.localState.turnPlayer;
    if (active !== ui.myPlayer && ui.localState.winner === null) {
      ui.myPlayer = active;
      ui.passPrivacyFor = active;
      ui.selectedCardUid = null;
      ui.placing = null;
    }
  }
  ui.view = getPlayerView(ui.localState, ui.myPlayer);
  const vfxAction = prepareViewEvents(ui.view);
  renderWithFlip();
  firePostRenderVfx(vfxAction, ui.view);
  animateLpCounters(ui.view.players[0].lp, ui.view.players[1].lp);
}

function prepareViewEvents(view) {
  if (!view) return null;
  vfx.setContext('duel', view.turnPlayer === ui.myPlayer ? 'cyan' : 'crimson');

  // Chain link sound when chain grows
  const curChainLen = (view.chain || []).length;
  if (curChainLen > ui.lastChainLen) {
    sfx.chain(curChainLen);
  }
  ui.lastChainLen = curChainLen;

  const phaseKey = `${view.turn}_${view.turnPlayer}_${view.phase}`;
  if (phaseKey !== ui.lastPhaseKey && view.winner === null) {
    ui.lastPhaseKey = phaseKey;
    if (view.phase === 'MP1') {
      const who = view.turnPlayer === ui.myPlayer ? t(ui.lang, 'you') : t(ui.lang, 'opponent');
      triggerCutin(`TURN ${view.turn} · ${who}`);
    } else if (view.phase === 'BP') {
      triggerCutin(t(ui.lang, 'BP'));
    }
  }

  const ev = view.lastEvent;
  if (!ev || ev.seq === ui.lastEventSeq) return null;
  ui.lastEventSeq = ev.seq;

  const isEnemyEvent = ev.player !== undefined && ev.player !== ui.myPlayer;

  if (ev.type === 'draw') sfx.draw();
  else if (ev.type === 'summon') {
    const isBoss = ['bls', 'jinzo', 'parshath'].includes(ev.cardId);
    sfx.summon(isBoss);
    if (isBoss) triggerCutin(cardName(ev.cardId, true), ev.cardId, true);
    else if (isEnemyEvent && ev.cardId) triggerAiReveal(ev.cardId, 'SUMMON');
    if (ev.cardId) ui.hoveredCardId = ev.cardId;
  } else if (ev.type === 'set') {
    sfx.set();
  } else if (ev.type === 'activate') {
    sfx.activate();
    if (ev.cardId) {
      ui.hoveredCardId = ev.cardId;
      if (isEnemyEvent) triggerAiReveal(ev.cardId, 'ACTIVATE');
      if (['heavy_storm', 'pot_of_greed', 'torrential', 'ring', 'bottomless', 'sakuretsu', 'change_of_heart', 'lightning_vortex', 'swords', 'painful_choice'].includes(ev.cardId)) {
        triggerCutin(cardName(ev.cardId, true), ev.cardId, false);
      }
    }
  } else if (ev.type === 'attack') sfx.attack();
  else if (ev.type === 'lp') {
    sfx.lpDrop();
    triggerDmgPop(ev.delta);
  } else if (ev.type === 'lp_both') {
    sfx.lpDrop();
    triggerDmgPop(ev.p0Delta);
  } else if (ev.type === 'fiber_jar') {
    sfx.fiberJar();
    triggerCutin(cardName('fiber_jar', true), 'fiber_jar', true);
  }

  if (view.winner !== null) {
    if (view.winner === ui.myPlayer) sfx.win();
    else if (view.winner !== 'draw') sfx.lose();
  }
  return ev;
}

function firePostRenderVfx(ev, view) {
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight * 0.48;

  // Draw live chain targeting arcs for any active chain links with targets!
  if (view?.chain?.length) {
    for (const cl of view.chain) {
      if (cl.cardUid && cl.targetUid) {
        const p1 = getElementCenter(`[data-card-uid="${cl.cardUid}"]`, cx, cy);
        const p2 = getElementCenter(`[data-card-uid="${cl.targetUid}"]`, cx, cy);
        vfx.addTargetArc(p1.x, p1.y, p2.x, p2.y, '#e5482b');
      }
    }
  }

  if (!ev) return;

  if (ev.type === 'summon') {
    const isBoss = ['bls', 'jinzo', 'parshath'].includes(ev.cardId);
    const pos = getElementCenter(`[data-hover-id="${ev.cardId}"]`, cx, ev.player === ui.myPlayer ? cy + 80 : cy - 80);
    vfx.spawnSummon(pos.x, pos.y, isBoss);
  } else if (ev.type === 'activate') {
    const isTrap = CARDS[ev.cardId]?.kind === 'trap';
    vfx.spawnActivate(cx, ev.player === ui.myPlayer ? cy + 90 : cy - 90, isTrap);
  } else if (ev.type === 'attack') {
    const isMyAtk = ev.player === ui.myPlayer;
    const atkEl = document.querySelector(`[data-card-uid="${ev.attackerUid}"]`);
    const targetSel = ev.targetUid
      ? `[data-card-uid="${ev.targetUid}"]`
      : (isMyAtk ? '.lp-plate.opp' : '.lp-plate:not(.opp)');
    const defEl = document.querySelector(targetSel);
    const p1 = getElementCenter(`[data-card-uid="${ev.attackerUid}"]`, cx, isMyAtk ? cy + 80 : cy - 80);
    const p2 = getElementCenter(targetSel, cx, isMyAtk ? 90 : window.innerHeight - 130);

    // Physical card lunge toward defender + recoil on impact!
    if (atkEl) {
      const dx = (p2.x - p1.x) * 0.34;
      const dy = (p2.y - p1.y) * 0.34;
      atkEl.classList.add('vfx-lunge');
      atkEl.style.transform = `translate(${dx}px, ${dy}px) scale(1.12)`;
      setTimeout(() => {
        atkEl.style.transform = '';
        setTimeout(() => atkEl.classList.remove('vfx-lunge'), 180);
      }, 160);
    }
    if (defEl && ev.targetUid) {
      setTimeout(() => {
        defEl.classList.add('vfx-recoil');
        setTimeout(() => defEl.classList.remove('vfx-recoil'), 300);
      }, 150);
    }

    vfx.spawnAttack(p1.x, p1.y, p2.x, p2.y, isMyAtk);
  } else if (ev.type === 'wipe') {
    vfx.spawnBurst(cx, cy, 'destroy');
  } else if (ev.type === 'fiber_jar') {
    vfx.spawnFiberJar();
  }
}

async function dispatchAction(action) {
  ui.selectedCardUid = null;
  ui.placing = null;
  ui.painfulPicked = [];
  ui.kycooPicked = [];
  ui.pickerPickedUid = null;
  ui.pickerPreviewCardId = null;

  if (ui.mode === 'pvp') {
    try {
      const res = await fetch(`/api/rooms/${ui.roomCode}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: ui.roomToken, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Action failed');
        return;
      }
      if (data.view) {
        ui.view = data.view;
        const ev = prepareViewEvents(ui.view);
        renderWithFlip();
        firePostRenderVfx(ev, ui.view);
        animateLpCounters(ui.view.players[0].lp, ui.view.players[1].lp);
      }
    } catch {
      showToast('Network error');
    }
    return;
  }

  const res = applyAction(ui.localState, ui.myPlayer, action);
  if (!res.ok) {
    showToast(res.error || 'Illegal move');
    return;
  }
  syncLocalView();
  if (ui.mode === 'ai') scheduleAiIfNeeded();
}

function scheduleAiIfNeeded() {
  clearTimeout(ui.aiTimer);
  if (ui.mode !== 'ai' || !ui.localState || ui.localState.winner !== null) return;
  const aiPlayer = 1;
  const needsAi = ui.localState.pending
    ? ui.localState.pending.player === aiPlayer
    : ui.localState.turnPlayer === aiPlayer;
  if (!needsAi) return;

  // Readable pacing: give player time to read major AI plays (summon/activate/attack), stay snappy on phase shifts!
  const lastEv = ui.localState.lastEvent?.type;
  const dramatic = ['summon', 'activate', 'attack', 'fiber_jar', 'wipe'].includes(lastEv);
  const delay = dramatic ? 920 : 480;

  ui.aiTimer = setTimeout(() => {
    const act = chooseAiAction(ui.localState, aiPlayer, ui.aiDifficulty);
    if (act) {
      const r = applyAction(ui.localState, aiPlayer, act);
      if (!r.ok) {
        applyAction(ui.localState, aiPlayer, ui.localState.pending ? { pass: true } : { type: 'end_turn' });
      }
      syncLocalView();
      scheduleAiIfNeeded();
    }
  }, delay);
}

// ==================== ONLINE / LAN PVP ROOMS ====================

async function createPvpRoom() {
  stopTimers();
  try {
    const res = await fetch('/api/rooms', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed');
    ui.mode = 'pvp';
    ui.roomCode = data.code;
    ui.roomToken = data.token;
    ui.myPlayer = data.player;
    ui.roomStatus = data.status;
    ui.displayLp = [8000, 8000];
    ui.screen = 'lobby';
    render();
    startRoomPolling();
  } catch {
    showToast('Server unavailable');
  }
}

async function joinPvpRoom(codeInput) {
  const code = (codeInput || '').trim().toUpperCase();
  if (code.length !== 4) return;
  stopTimers();
  try {
    const res = await fetch(`/api/rooms/${code}/join`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      showToast(t(ui.lang, 'roomNotFound'));
      return;
    }
    ui.mode = 'pvp';
    ui.roomCode = code;
    ui.roomToken = data.token;
    ui.myPlayer = data.player;
    ui.roomStatus = data.status;
    ui.displayLp = [8000, 8000];
    if (data.view) {
      ui.view = data.view;
      ui.screen = 'duel';
    } else {
      ui.screen = 'lobby';
    }
    render();
    startRoomPolling();
  } catch {
    showToast(t(ui.lang, 'roomNotFound'));
  }
}

function startRoomPolling() {
  clearInterval(ui.roomPollTimer);
  ui.roomPollTimer = setInterval(async () => {
    if (!ui.roomCode || !ui.roomToken) return;
    try {
      const res = await fetch(`/api/rooms/${ui.roomCode}/state?token=${encodeURIComponent(ui.roomToken)}`);
      if (!res.ok) return;
      const data = await res.json();
      ui.roomStatus = data.status;
      if (data.status === 'active' && data.view) {
        const changed = !ui.view || JSON.stringify(ui.view.lastEvent) !== JSON.stringify(data.view.lastEvent) ||
          ui.view.turn !== data.view.turn || ui.view.phase !== data.view.phase ||
          Boolean(ui.view.pending) !== Boolean(data.view.pending) ||
          ui.view.winner !== data.view.winner ||
          ui.view.log.length !== data.view.log.length;
        ui.view = data.view;
        if (ui.screen === 'lobby') {
          ui.screen = 'duel';
          render();
        } else if (changed) {
          const ev = prepareViewEvents(ui.view);
          renderWithFlip();
          firePostRenderVfx(ev, ui.view);
          animateLpCounters(ui.view.players[0].lp, ui.view.players[1].lp);
        }
      }
    } catch {}
  }, 900);
}

async function requestPvpRematch() {
  if (ui.mode !== 'pvp') {
    if (ui.mode === 'ai') startSoloAi();
    else startPassPlay();
    return;
  }
  await fetch(`/api/rooms/${ui.roomCode}/rematch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: ui.roomToken }),
  });
}

async function fetchLanInfo() {
  try {
    const res = await fetch('/api/health');
    if (res.ok) {
      const data = await res.json();
      if (data.lanUrls) ui.lanUrls = data.lanUrls;
    }
  } catch {}
}

// ==================== RENDERING ====================

function renderWithFlip() {
  const snap = ui.screen === 'duel' ? captureSnapshot() : null;
  render();
  if (snap) playFlipFlights(snap);
}

function render() {
  if (ui.screen !== 'duel') vfx.setContext('menu', 'cyan');

  // Preserve hand scroll & modal scroll even on non-FLIP UI-only renders (like tapping a hand/picker card!)
  const prevDock = document.querySelector('.md-hand-dock');
  const savedScroll = prevDock ? prevDock.scrollLeft : 0;
  const prevModalBody = document.querySelector('.modal-body');
  const savedModalScroll = prevModalBody ? prevModalBody.scrollTop : 0;

  let html = '';
  if (ui.screen === 'menu') html = renderMenu();
  else if (ui.screen === 'lobby') html = renderLobby();
  else html = renderDuel();

  if (ui.aiReveal && ui.screen === 'duel') {
    html += `<div class="ai-reveal-card">
      <div class="ai-reveal-art">${renderAuthenticCard(ui.aiReveal.cardId, ui.lang, 'thumb')}</div>
      <div style="min-width:0">
        <div class="ai-reveal-verb">OPPONENT · ${escapeHtml(ui.aiReveal.verb)}</div>
        <div class="ai-reveal-name">${escapeHtml(cardName(ui.aiReveal.cardId))}</div>
        <div class="ai-reveal-meta">${escapeHtml(ui.aiReveal.meta)}</div>
      </div>
    </div>`;
  }

  if (ui.cutin) {
    html += `<div class="md-cutin ${ui.cutin.boss ? 'boss' : ''}">
      ${ui.cutin.cardId ? `<div class="md-cutin-art"><img src="${getArtUrl(ui.cutin.cardId)}" class="ygo-art-img" alt="" /></div>` : ''}
      <div class="md-cutin-text">${escapeHtml(ui.cutin.text)}</div>
    </div>`;
  }
  if (ui.dmgPop) {
    html += `<div class="md-dmg-pop ${ui.dmgPop.heal ? 'heal' : ''}">${escapeHtml(ui.dmgPop.text)}</div>`;
  }

  if (ui.inspectCardId) html += renderInspectModal(ui.inspectCardId);
  if (ui.zoneModal) html += renderZoneModal();
  if (ui.showLog && ui.view) html += renderLogModal();
  if (ui.showGuide) html += renderGuideModal();
  if (ui.showLanModal) html += renderLanModal();
  if (ui.passPrivacyFor !== null && ui.mode === 'pass' && ui.view && ui.view.winner === null) {
    html += renderPrivacyOverlay();
  }
  if (ui.toastMsg) html += `<div class="toast">${escapeHtml(ui.toastMsg)}</div>`;

  appEl.innerHTML = html;
  const newDock = document.querySelector('.md-hand-dock');
  if (newDock && savedScroll) newDock.scrollLeft = savedScroll;
  const newModalBody = document.querySelector('.modal-body');
  if (newModalBody && savedModalScroll) newModalBody.scrollTop = savedModalScroll;
  bindEvents();
}

function renderLangPill() {
  return `<div class="lang-pill">
    <button class="lang-btn ${ui.lang === 'zh' ? 'active' : ''}" data-lang="zh">中文</button>
    <button class="lang-btn ${ui.lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
    <button class="lang-btn ${ui.lang === 'ja' ? 'active' : ''}" data-lang="ja">日本語</button>
  </div>`;
}

function renderChaosBadge(gy) {
  const c = getChaosInfo(gy);
  const lChar = ui.lang === 'en' ? 'L' : '光';
  const dChar = ui.lang === 'en' ? 'D' : '闇';
  return `<span class="chaos-pill ${c.blsLive ? 'bls-live' : ''}" title="BLS Chaos GY (LIGHT / DARK)">
    <span class="c-l">${lChar}${c.light}</span><span class="c-d">${dChar}${c.dark}</span>${c.serpent ? '<span class="c-serp" title="Sinister Serpent"></span>' : ''}
  </span>`;
}

function renderMenu() {
  const showcase = ['jinzo', 'pot_of_greed', 'bls', 'ddwl', 'ring'];
  const diffHintKey = ui.aiDifficulty === 'novice' ? 'aiNoviceDesc' : ui.aiDifficulty === 'master' ? 'aiMasterDesc' : 'aiDuelistDesc';

  return `<div class="lobby-shell">
    <header class="lobby-nav">
      <div class="brand-mark">
        <span class="brand-prism">${ICONS.prism}</span>
        <span>YGO · 04 FORMAT</span>
      </div>
      <div style="display:flex;align-items:center;gap:6px">
        ${renderLangPill()}
        ${ui.lanUrls.length > 0 ? `<button class="icon-btn" id="btnShowLan" title="${t(ui.lang, 'showQr')}">${ICONS.wifi}</button>` : ''}
        <button class="icon-btn" id="btnToggleMute" title="${sfx.muted ? t(ui.lang, 'soundOff') : t(ui.lang, 'soundOn')}">${sfx.muted ? ICONS.soundOff : ICONS.soundOn}</button>
      </div>
    </header>

    <section class="lobby-hero">
      <div class="hero-fan-stage">
        ${showcase.map((id) => `<div class="hero-showcase-card" data-inspect="${id}">${renderAuthenticCard(id, ui.lang, 'hand', { foil: true })}</div>`).join('')}
      </div>
      <div class="hero-copy">
        <span class="hero-eyebrow">${ICONS.bolt} ${t(ui.lang, 'priorityBadge')}</span>
        <h1 class="hero-title">${t(ui.lang, 'appTitle')}</h1>
        <p class="hero-sub">${t(ui.lang, 'appSubtitle')} · ${t(ui.lang, 'statsSummary')}</p>
      </div>
    </section>

    <section class="lobby-grid">
      <div class="solo-panel">
        <div class="panel-head">
          <div class="panel-title-wrap">
            <div class="panel-ico gold">${ICONS.swords}</div>
            <div>
              <div class="panel-title">${t(ui.lang, 'menuVsAi')}</div>
              <div class="panel-desc">${t(ui.lang, 'menuVsAiDesc')}</div>
            </div>
          </div>
          <span class="badge">${t(ui.lang, 'aiDifficulty')}</span>
        </div>

        <div class="diff-selector">
          <button class="diff-card tier-novice ${ui.aiDifficulty === 'novice' ? 'active' : ''}" data-diff="novice">
            <div class="diff-stars">${ICONS.star}</div>
            <div class="diff-name">${t(ui.lang, 'aiNovice')}</div>
          </button>
          <button class="diff-card tier-duelist ${ui.aiDifficulty === 'duelist' ? 'active' : ''}" data-diff="duelist">
            <div class="diff-stars">${ICONS.star}${ICONS.star}</div>
            <div class="diff-name">${t(ui.lang, 'aiDuelist')}</div>
          </button>
          <button class="diff-card tier-master ${ui.aiDifficulty === 'master' ? 'active' : ''}" data-diff="master">
            <div class="diff-stars">${ICONS.star}${ICONS.star}${ICONS.star}</div>
            <div class="diff-name">${t(ui.lang, 'aiMaster')}</div>
          </button>
        </div>

        <div class="diff-hint">${escapeHtml(t(ui.lang, diffHintKey))}</div>

        <button class="cta-duel-btn" id="btnSoloAi">
          ${ICONS.swords} <span>${t(ui.lang, 'startDuelBtn')} · ${escapeHtml(diffLabel(ui.aiDifficulty))}</span>
        </button>
      </div>

      <div class="lobby-side-col">
        <div class="glass-panel">
          <div class="panel-title-wrap">
            <div class="panel-ico violet">${ICONS.globe}</div>
            <div>
              <div class="panel-title" style="font-size:14.5px">${t(ui.lang, 'menuPvpRoom')}</div>
              <div class="panel-desc">${t(ui.lang, 'menuPvpRoomDesc')}</div>
            </div>
          </div>
          <div class="room-row">
            <button class="btn gold" id="btnCreateRoom" style="flex:1">${ICONS.spark} ${t(ui.lang, 'createRoom')}</button>
          </div>
          <div class="room-row">
            <input class="text-input" id="roomCodeInput" maxlength="4" placeholder="${t(ui.lang, 'roomCodePlaceholder')}" />
            <button class="btn cyan" id="btnJoinRoom">${t(ui.lang, 'joinRoom')}</button>
          </div>
        </div>

        <div class="secondary-actions">
          <button class="mini-mode-btn" id="btnPassPlay">
            <div class="panel-ico">${ICONS.users}</div>
            <div class="mini-mode-title">${t(ui.lang, 'menuPassPlay')}</div>
            <div class="mini-mode-desc">${t(ui.lang, 'menuPassPlayDesc')}</div>
          </button>
          <button class="mini-mode-btn" id="btnOpenGuide">
            <div class="panel-ico gold">${ICONS.book}</div>
            <div class="mini-mode-title">${t(ui.lang, 'menuRules')}</div>
            <div class="mini-mode-desc">${t(ui.lang, 'menuRulesDesc')}</div>
          </button>
        </div>
      </div>
    </section>
  </div>`;
}

function renderLobby() {
  const inviteUrl = `${location.origin}/?room=${ui.roomCode}`;
  return `<div class="lobby-shell" style="justify-content:center;max-width:520px">
    <div class="glass-panel" style="text-align:center;padding:24px;border-top:3px solid var(--shu-58)">
      <div class="panel-ico violet" style="margin:0 auto">${ICONS.globe}</div>
      <h2 class="hero-title" style="font-size:20px">${t(ui.lang, 'roomCodeLabel')}</h2>
      <div style="font-size:48px;font-weight:900;letter-spacing:10px;color:var(--bone);margin:8px 0">${ui.roomCode}</div>
      <p class="hero-sub">${t(ui.lang, 'roomWaiting')}</p>
      <div style="font-size:11.5px;color:var(--ochre-78);word-break:break-all;background:var(--g-10);padding:9px;border-radius:2px;border:1px solid var(--g-32)">${escapeHtml(inviteUrl)}</div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:8px">
        <button class="btn gold" id="btnCopyInvite">${ICONS.copy} ${t(ui.lang, 'copyLink')}</button>
        <button class="btn" id="btnLobbyBackMenu" data-back-menu="1">${t(ui.lang, 'backHome')}</button>
      </div>
    </div>
  </div>`;
}

function renderSideInspector() {
  const id = ui.hoveredCardId || 'bls';
  const def = CARDS[id] || CARDS.bls;
  return `<aside class="md-side-inspector" id="sideInspector">
    <div class="side-card-stage">${renderAuthenticCard(def.id, ui.lang, 'full')}</div>
    <div class="side-card-tip"><strong>04 TIP:</strong> ${escapeHtml(def.tip[ui.lang])}</div>
  </aside>`;
}

function renderDuel() {
  const v = ui.view;
  if (!v) return '';
  const me = ui.myPlayer;
  const enemy = opp(me);
  const myPl = v.players[me];
  const oppPl = v.players[enemy];

  const myLabel = ui.mode === 'pass' ? t(ui.lang, me === 0 ? 'player1' : 'player2') : t(ui.lang, 'you');
  const oppLabel = ui.mode === 'pass'
    ? t(ui.lang, enemy === 0 ? 'player1' : 'player2')
    : (ui.mode === 'ai' ? `AI · ${diffLabel(ui.aiDifficulty)}` : t(ui.lang, 'opponent'));

  const isMyTurn = v.turnPlayer === me;
  const isMyPrompt = v.pending && v.pending.player === me;
  const actionableUids = new Set(v.legalActions.map((a) => a.cardUid).filter(Boolean));
  const targetableUids = new Set(
    isMyPrompt && ['select_tribute', 'select_target_monster', 'select_target_st', 'select_attack_target', 'select_attack_target_replay', 'response_window', 'select_discard', 'hand_limit_discard'].includes(v.pending.type)
      ? v.pending.validUids || []
      : []
  );

  // Map cardUid -> Chain Link number (C1, C2, ...)
  const chainMap = new Map();
  for (const cl of v.chain || []) {
    if (cl.cardUid) chainMap.set(cl.cardUid, cl.link);
  }

  const oppSwords = oppPl.st.find((s) => s && !s.hidden && s.cardId === 'swords');
  const mySwords = myPl.st.find((s) => s && !s.hidden && s.cardId === 'swords');

  const canToBp = v.legalActions.some((a) => a.type === 'to_bp');
  const canToMp2 = v.legalActions.some((a) => a.type === 'to_mp2');
  const canEnd = v.legalActions.some((a) => a.type === 'end_turn');

  const oppTopGy = oppPl.gy[oppPl.gy.length - 1];
  const myTopGy = myPl.gy[myPl.gy.length - 1];
  const oppTopBan = oppPl.banished[oppPl.banished.length - 1];
  const myTopBan = myPl.banished[myPl.banished.length - 1];

  const phaseOrder = ['DP', 'SP', 'MP1', 'BP', 'MP2', 'EP'];
  const phaseShort = { DP: 'DP', SP: 'SP', MP1: 'M1', BP: 'BP', MP2: 'M2', EP: 'EP' };
  const cmdBarHtml = renderFloatingCommandBar();

  return `<div class="md-workspace">
    ${renderSideInspector()}

    <div class="md-stage">
      <div class="md-top-cluster">
        <div class="md-util-bar">
          <span class="md-brand-chip">${ICONS.prism} <span>04 ARENA ${ui.roomCode ? `· #${ui.roomCode}` : ''}</span></span>
          <div style="display:flex;gap:4px;align-items:center">
            <button class="icon-btn" id="btnToggleLog" title="${t(ui.lang, 'duelLog')}">${ICONS.log}</button>
            <button class="icon-btn" id="btnOpenGuideDuel" title="${t(ui.lang, 'menuRules')}">${ICONS.book}</button>
            <button class="icon-btn" id="btnToggleMute">${sfx.muted ? ICONS.soundOff : ICONS.soundOn}</button>
            <button class="icon-btn" id="btnCycleLang">${ui.lang.toUpperCase()}</button>
            ${v.winner === null ? `<button class="icon-btn" id="btnSurrender" title="${t(ui.lang, 'surrender')}">${ICONS.flag}</button>` : ''}
            <button class="icon-btn" id="btnBackMenu" data-back-menu="1" title="${t(ui.lang, 'backHome')}">${ICONS.close}</button>
          </div>
        </div>

        <div class="md-hud-row">
          <div class="lp-plate opp ${ui.lpHitSide === enemy ? 'lp-hit' : ''}">
            <div class="lp-crest">${ui.mode === 'ai' ? 'AI' : 'OP'}</div>
            <div class="lp-meta">
              <div class="lp-header-line">
                <span class="lp-label">${escapeHtml(oppLabel)}</span>
                <span class="lp-value ${oppPl.lp <= 2000 ? 'danger' : ''}" data-lp-player="${enemy}">${ui.displayLp[enemy]}</span>
              </div>
              <div class="lp-bar-bg"><div class="lp-bar-fill ${oppPl.lp <= 2000 ? 'danger' : ''}" style="width:${Math.min(100, (oppPl.lp / 8000) * 100)}%"></div></div>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:5px">
            ${renderChaosBadge(oppPl.gy)}
            <div class="mobile-piles">
              <span class="mobile-pile-chip">${t(ui.lang, 'deck')}<span>${oppPl.deckCount}</span></span>
              <button class="mobile-pile-chip" data-zone-view="opp_gy">${t(ui.lang, 'gy')}<span>${oppPl.gy.length}</span></button>
              <button class="mobile-pile-chip ban" data-zone-view="opp_ban">${t(ui.lang, 'banished')}<span>${oppPl.banished.length}</span></button>
            </div>
            <div class="opp-hand-fan opp-hand-desktop" title="${t(ui.lang, 'hand')}: ${oppPl.handCount}">
              ${Array.from({ length: Math.min(oppPl.handCount, 8) }, () => `<div class="opp-hand-back">${renderCardBackImage()}</div>`).join('')}
            </div>
          </div>
        </div>
        <div class="opp-hand-fan opp-hand-mobile" title="${t(ui.lang, 'hand')}: ${oppPl.handCount}">
          ${Array.from({ length: Math.min(oppPl.handCount, 10) }, () => `<div class="opp-hand-back">${renderCardBackImage()}</div>`).join('')}
        </div>
      </div>

      <!-- 3D Perspective Basalt Duel Mat -->
      <div class="md-field-viewport">
        <div class="md-mat-3d">
          <div class="mat-flank">
            <div class="flank-half">
              <div class="pile-slot deck-pile" title="${t(ui.lang, 'deck')}" style="max-height:46%">
                ${oppPl.deckCount > 0 ? renderCardBackImage() : ''}
                <span class="pile-label">${t(ui.lang, 'deck')}</span>
                <span class="pile-count">${oppPl.deckCount}</span>
              </div>
              <div class="pile-slot gy-pile" data-zone-view="opp_gy" title="${t(ui.lang, 'oppGy')}" style="max-height:46%">
                ${oppTopGy ? renderAuthenticCard(oppTopGy.cardId, ui.lang, 'thumb') : ''}
                <span class="pile-label">${t(ui.lang, 'gy')}</span>
                <span class="pile-count">${oppPl.gy.length}</span>
              </div>
            </div>
            <div class="flank-half">
              <div class="pile-slot ban-pile" data-zone-view="my_ban" title="${t(ui.lang, 'myBanished')}" style="max-height:52%">
                ${myTopBan ? renderAuthenticCard(myTopBan.cardId, ui.lang, 'thumb') : ''}
                <span class="pile-label">${t(ui.lang, 'banished')}</span>
                <span class="pile-count">${myPl.banished.length}</span>
              </div>
            </div>
          </div>

          <div class="mat-center">
            <div class="zone-row">
              ${[4, 3, 2, 1, 0].map((i) => renderFieldSlot(oppPl.st[i], true, true, actionableUids, targetableUids, chainMap, i)).join('')}
            </div>
            <div class="zone-row">
              ${[4, 3, 2, 1, 0].map((i) => renderFieldSlot(oppPl.monsters[i], true, false, actionableUids, targetableUids, chainMap, i)).join('')}
            </div>

            <div class="md-phase-seam">
              <div class="phase-track">
                <span class="turn-chip">T${v.turn}</span>
                ${phaseOrder.map((ph) => `<span class="phase-pip ${v.phase === ph ? 'active' : ''}">${phaseShort[ph]}</span>`).join('')}
                ${v.jinzoActive ? `<span class="badge red">${ICONS.bolt} ${t(ui.lang, 'jinzoActive')}</span>` : ''}
                ${oppSwords ? `<span class="badge cyan">${ICONS.shield} ${oppSwords.swordsTurnsLeft}</span>` : ''}
                ${mySwords ? `<span class="badge">${ICONS.shield} ${mySwords.swordsTurnsLeft}</span>` : ''}
              </div>
              <div class="phase-actions">
                ${v.turn === 1 && isMyTurn ? `<span class="badge">${t(ui.lang, 'firstTurnNoAtk')}</span>` : ''}
                ${canToBp ? `<button class="btn gold sm" data-open-act="to_bp">${ICONS.swords} ${t(ui.lang, 'toBP')}</button>` : ''}
                ${canToMp2 ? `<button class="btn cyan sm" data-open-act="to_mp2">${t(ui.lang, 'toMP2')}</button>` : ''}
                ${canEnd ? `<button class="btn danger sm" data-open-act="end_turn">${t(ui.lang, 'endTurn')}</button>` : ''}
                ${!isMyTurn && !isMyPrompt && v.winner === null ? `<span style="font-size:10.5px;color:var(--ochre-78);font-weight:800">${t(ui.lang, 'oppTurnWait')}</span>` : ''}
              </div>
            </div>

            <div class="zone-row">
              ${[0, 1, 2, 3, 4].map((i) => renderFieldSlot(myPl.monsters[i], false, false, actionableUids, targetableUids, chainMap, i)).join('')}
            </div>
            <div class="zone-row">
              ${[0, 1, 2, 3, 4].map((i) => renderFieldSlot(myPl.st[i], false, true, actionableUids, targetableUids, chainMap, i)).join('')}
            </div>
          </div>

          <div class="mat-flank">
            <div class="flank-half">
              <div class="pile-slot ban-pile" data-zone-view="opp_ban" title="${t(ui.lang, 'oppBanished')}" style="max-height:52%">
                ${oppTopBan ? renderAuthenticCard(oppTopBan.cardId, ui.lang, 'thumb') : ''}
                <span class="pile-label">${t(ui.lang, 'banished')}</span>
                <span class="pile-count">${oppPl.banished.length}</span>
              </div>
            </div>
            <div class="flank-half">
              <div class="pile-slot gy-pile" data-zone-view="my_gy" title="${t(ui.lang, 'myGy')}" style="max-height:46%">
                ${myTopGy ? renderAuthenticCard(myTopGy.cardId, ui.lang, 'thumb') : ''}
                <span class="pile-label">${t(ui.lang, 'gy')}</span>
                <span class="pile-count">${myPl.gy.length}</span>
              </div>
              <div class="pile-slot deck-pile my-deck-anchor" title="${t(ui.lang, 'deck')}" style="max-height:46%">
                ${myPl.deckCount > 0 ? renderCardBackImage() : ''}
                <span class="pile-label">${t(ui.lang, 'deck')}</span>
                <span class="pile-count">${myPl.deckCount}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Player LP Plate + Chaos GY Counter + Draggable Fanned Hand -->
      <div class="md-bottom-cluster">
        <div class="md-hud-row" style="padding-bottom:0">
          <div class="lp-plate ${ui.lpHitSide === me ? 'lp-hit' : ''}">
            <div class="lp-crest">04</div>
            <div class="lp-meta">
              <div class="lp-header-line">
                <span class="lp-label">${escapeHtml(myLabel)}</span>
                <span class="lp-value ${myPl.lp <= 2000 ? 'danger' : ''}" data-lp-player="${me}">${ui.displayLp[me]}</span>
              </div>
              <div class="lp-bar-bg"><div class="lp-bar-fill ${myPl.lp <= 2000 ? 'danger' : ''}" style="width:${Math.min(100, (myPl.lp / 8000) * 100)}%"></div></div>
            </div>
          </div>

          <div style="display:flex;gap:5px;align-items:center">
            ${renderChaosBadge(myPl.gy)}
            <div class="mobile-piles">
              <span class="mobile-pile-chip my-deck-anchor">${t(ui.lang, 'deck')}<span>${myPl.deckCount}</span></span>
              <button class="mobile-pile-chip" data-zone-view="my_gy">${t(ui.lang, 'gy')}<span>${myPl.gy.length}</span></button>
              <button class="mobile-pile-chip ban" data-zone-view="my_ban">${t(ui.lang, 'banished')}<span>${myPl.banished.length}</span></button>
            </div>
          </div>
        </div>

        <div class="md-hand-dock">
          ${myPl.hand.map((c) => {
            const isAct = actionableUids.has(c.uid);
            const isTgt = targetableUids.has(c.uid);
            const isSel = ui.selectedCardUid === c.uid;
            return `<div class="hand-card ${isAct || isTgt ? 'actionable' : ''} ${isSel ? 'selected' : ''}"
              data-card-uid="${c.uid}" data-hover-id="${c.cardId}">
              ${renderAuthenticCard(c.cardId, ui.lang, 'hand')}
            </div>`;
          }).join('')}
          ${myPl.hand.length === 0 ? `<div style="margin:auto;color:var(--g-68);font-size:12px">${t(ui.lang, 'emptyZone')}</div>` : ''}
        </div>
      </div>

      ${cmdBarHtml}
      ${v.winner !== null ? renderGameOverOverlay(v) : ''}
    </div>
  </div>`;
}

function renderFieldSlot(card, isOppSide, isStZone, actionableUids, targetableUids, chainMap, slotIdx = -1) {
  const isPlaceable = !isOppSide && !card && ui.placing && ui.placing.zoneType === (isStZone ? 'st' : 'monster');
  const zoneKey = isStZone ? 'st' : 'monster';
  const slotCls = `md-slot ${isOppSide ? 'opp-side' : ''} ${isStZone ? 'st-zone' : ''} ${isPlaceable ? 'placeable' : ''}`;
  const slotAttrs = !isOppSide ? `data-drop-zone="${zoneKey}" data-drop-slot="${slotIdx}"` : '';

  if (!card) {
    if (isPlaceable) {
      return `<div class="${slotCls}" ${slotAttrs} data-place-slot="${slotIdx}"><span class="place-plus">+</span></div>`;
    }
    return `<div class="${slotCls}" ${slotAttrs}></div>`;
  }

  const isTarget = targetableUids.has(card.uid);
  const isAct = !isTarget && actionableUids.has(card.uid);
  const isSel = ui.selectedCardUid === card.uid;
  const isDef = !isStZone && card.pos === 'DEF';
  const chainLink = chainMap.get(card.uid);

  if (card.hidden) {
    return `<div class="${slotCls}" ${slotAttrs}>
      <div class="field-card ${isDef ? 'def-pos' : ''} ${isTarget ? 'targetable' : ''}"
        data-card-uid="${card.uid}" data-opp-monster="${isOppSide && !isStZone ? '1' : ''}">
        <div class="field-card-visual">${renderCardBackImage()}</div>
        ${chainLink ? `<span class="chain-medallion">C${chainLink}</span>` : ''}
      </div>
    </div>`;
  }

  const def = CARDS[card.cardId];
  const isOwnFaceDown = !card.faceUp;
  const atk = card.effectiveAtk ?? def.atk;
  const df = card.effectiveDef ?? def.def;
  const isBoosted = def.kind === 'monster' && atk > def.atk;
  const isNerfed = def.kind === 'monster' && atk < def.atk;

  return `<div class="${slotCls}" ${slotAttrs}>
    <div class="field-card ${isDef ? 'def-pos' : ''} ${isAct ? 'actionable' : ''} ${isTarget ? 'targetable' : ''} ${isSel ? 'selected' : ''}"
      data-card-uid="${card.uid}" data-hover-id="${card.cardId}"
      data-opp-monster="${isOppSide && !isStZone ? '1' : ''}"
      data-my-attacker="${!isOppSide && !isStZone && actionableUids.has(card.uid) && ui.view?.phase === 'BP' ? '1' : ''}">
      <div class="field-card-visual">
        ${isOwnFaceDown ? renderCardBackImage() : renderAuthenticCard(card.cardId, ui.lang, 'field', { effectiveAtk: atk, effectiveDef: df })}
      </div>
      ${isOwnFaceDown ? `<span class="md-own-set-tag">${escapeHtml(cardName(card.cardId, true))}</span>` : ''}
      ${!isOwnFaceDown && def.kind === 'monster' ? `
        <span class="md-stat-pill ${isDef ? 'def-mode' : ''} ${isBoosted ? 'boosted' : ''} ${isNerfed ? 'nerfed' : ''}">
          ${isDef ? `${df}` : `${atk}`}
        </span>` : ''}
      ${card.counters > 0 ? `<span class="md-badge-float">${card.counters}</span>` : ''}
      ${card.cardId === 'swords' && card.swordsTurnsLeft > 0 ? `<span class="md-badge-float">${card.swordsTurnsLeft}T</span>` : ''}
      ${chainLink ? `<span class="chain-medallion">C${chainLink}</span>` : ''}
    </div>
  </div>`;
}

function renderChainStrip(chain) {
  if (!chain || chain.length === 0) return '';
  return `<div class="chain-strip">
    ${chain.map((cl) => `<span class="chain-tag"><b>C${cl.link}</b> ${escapeHtml(cardName(cl.cardId, true))}</span>`).join('<span>→</span>')}
  </div>`;
}

function renderFloatingCommandBar() {
  const v = ui.view;
  if (!v || v.winner !== null) return '';

  if (ui.placing) {
    return `<div class="md-command-bar top-dock">
      <div class="md-command-head">
        <div class="md-command-title">${ICONS.target} ${escapeHtml(t(ui.lang, 'promptSelectZone', { card: cardName(ui.placing.cardId, true) }))}</div>
        <button class="btn sm" id="btnCancelPlacing">${t(ui.lang, 'cancel')}</button>
      </div>
    </div>`;
  }

  if (v.pending && v.pending.player === ui.myPlayer) {
    return renderPendingPrompt(v.pending);
  }

  if (ui.selectedCardUid) {
    const acts = v.legalActions.filter((a) => a.cardUid === ui.selectedCardUid);
    const card = findCardInView(v, ui.selectedCardUid);
    if (!card || card.hidden) return '';
    const def = CARDS[card.cardId];
    const metaStr = def.kind === 'monster'
      ? `${ATTRIBUTES[def.attribute]?.[ui.lang]} · ${RACES[def.race]?.[ui.lang]} · Lv${def.level} · ${t(ui.lang, 'atkLabel')} ${card.effectiveAtk ?? def.atk} / ${t(ui.lang, 'defLabel')} ${card.effectiveDef ?? def.def}`
      : (def.kind === 'spell' ? SPELL_SUBTYPES[def.subtype]?.[ui.lang] : TRAP_SUBTYPES[def.subtype]?.[ui.lang]);

    return `<div class="md-command-bar">
      <div class="cmd-card-preview">
        <div class="cmd-thumb" data-inspect="${card.cardId}">${renderAuthenticCard(card.cardId, ui.lang, 'thumb')}</div>
        <div class="cmd-info">
          <div class="md-command-head">
            <div class="md-command-title">${escapeHtml(def.name[ui.lang])}</div>
            <div style="display:flex;gap:4px">
              <button class="btn sm" data-inspect="${card.cardId}">${ICONS.search}</button>
              <button class="btn sm" id="btnCancelSel">${ICONS.close}</button>
            </div>
          </div>
          <div class="md-command-meta">${escapeHtml(metaStr)}</div>
          <div class="md-command-desc">${escapeHtml(def.text[ui.lang])}</div>
        </div>
      </div>
      <div class="md-command-btns">
        ${acts.map((a) => `<button class="btn ${a.type === 'declare_attack' || a.type === 'special_summon_bls' ? 'gold' : 'cyan'} sm" data-card-action='${JSON.stringify(a)}'>${labelForAction(a, card)}</button>`).join('')}
        ${acts.length === 0 ? `<span class="md-command-sub">${escapeHtml(def.tip[ui.lang])}</span>` : ''}
      </div>
    </div>`;
  }

  return '';
}

function labelForAction(a, card) {
  switch (a.type) {
    case 'normal_summon': return `${ICONS.swords} ${t(ui.lang, 'normalSummon')}`;
    case 'set_monster': return `${ICONS.shield} ${t(ui.lang, 'setMonster')}`;
    case 'tribute_summon': return `${ICONS.crown} ${t(ui.lang, 'tributeSummon')}`;
    case 'tribute_set': return `${ICONS.crown} ${t(ui.lang, 'tributeSet')}`;
    case 'special_summon_bls': return `${ICONS.spark} ${t(ui.lang, 'specialSummon')}`;
    case 'flip_summon': return `${ICONS.refresh} ${t(ui.lang, 'flipSummon')}`;
    case 'change_pos': return card.pos === 'ATK' ? `${ICONS.shield} ${t(ui.lang, 'toDefense')}` : `${ICONS.swords} ${t(ui.lang, 'toAttack')}`;
    case 'activate_spell': return `${ICONS.spark} ${t(ui.lang, 'activateSpell')}`;
    case 'set_st': return `${ICONS.lock} ${t(ui.lang, 'setSpellTrap')}`;
    case 'activate_trap_free':
    case 'activate_bp_st':
    case 'activate_ignition': return `${ICONS.bolt} ${t(ui.lang, 'activate')}`;
    case 'declare_attack': return `${ICONS.swords} ${t(ui.lang, 'attack')}`;
    default: return a.type;
  }
}

function renderPendingPrompt(p) {
  const v = ui.view;
  const me = ui.myPlayer;
  const myPl = v.players[me];
  const oppPl = v.players[opp(me)];
  const chainStrip = renderChainStrip(v.chain);

  if (p.type === 'summon_priority') {
    return `<div class="md-command-bar top-dock">
      <div class="md-command-title">${ICONS.bolt} ${t(ui.lang, 'priorityBadge')}</div>
      <div class="md-command-sub">${t(ui.lang, 'promptPriority', { card: cardName(p.cardId) })}</div>
      <div class="md-command-btns">
        <button class="btn gold" data-pend='{"yes":true}'>${ICONS.bolt} ${t(ui.lang, 'yes')}</button>
        <button class="btn" data-pend='{"yes":false}'>${t(ui.lang, 'pass')}</button>
      </div>
    </div>`;
  }

  if (['exarion_pierce', 'lily_boost', 'ddwl_banish', 'serpent_return'].includes(p.type)) {
    const keyMap = { exarion_pierce: 'promptExarion', lily_boost: 'promptLily', ddwl_banish: 'promptDdwl', serpent_return: 'promptSerpent' };
    return `<div class="md-command-bar top-dock">
      <div class="md-command-title">${ICONS.bolt} ${t(ui.lang, keyMap[p.type])}</div>
      <div class="md-command-btns">
        <button class="btn gold" data-pend='{"yes":true}'>${t(ui.lang, 'yes')}</button>
        <button class="btn" data-pend='{"yes":false}'>${t(ui.lang, 'no')}</button>
      </div>
    </div>`;
  }

  if (p.type === 'don_choice') {
    return `<div class="md-command-bar top-dock">
      <div class="md-command-title">${t(ui.lang, 'promptDon')}</div>
      <div class="md-command-btns">
        <button class="btn gold sm" data-pend='{"choice":"discard"}'>${t(ui.lang, 'donOptDiscard')}</button>
        <button class="btn cyan sm" data-pend='{"choice":"mill"}'>${t(ui.lang, 'donOptMill')}</button>
      </div>
    </div>`;
  }

  if (p.type === 'select_tiv_race') {
    return `<div class="md-command-bar top-dock">
      <div class="md-command-title">${t(ui.lang, 'promptTivRace')}</div>
      <div class="md-command-btns">
        ${p.races.map((r) => `<button class="btn gold sm" data-pend='${JSON.stringify({ race: r })}'>${RACES[r]?.[ui.lang] || r}</button>`).join('')}
      </div>
    </div>`;
  }

  if (['response_window', 'select_tribute', 'select_target_monster', 'select_target_st', 'select_attack_target', 'select_attack_target_replay'].includes(p.type)) {
    let title = '';
    if (p.type === 'response_window') title = t(ui.lang, 'promptResponse', { event: p.timing.toUpperCase() });
    else if (p.type === 'select_tribute') title = t(ui.lang, 'promptTribute', { card: cardName(findCardInView(v, p.cardUid)?.cardId) });
    else if (p.type === 'select_target_monster') title = t(ui.lang, 'promptTargetMonster', { card: cardName(p.sourceCardId) });
    else if (p.type === 'select_target_st') title = t(ui.lang, 'promptTargetST', { card: cardName(p.sourceCardId) });
    else if (p.type === 'select_attack_target' || p.type === 'select_attack_target_replay') title = t(ui.lang, 'promptAttackTarget', { card: cardName(findCardInView(v, p.attackerUid)?.cardId) });

    const topDock = ['response_window', 'select_tribute'].includes(p.type);
    return `<div class="md-command-bar ${topDock ? 'top-dock' : ''}">
      ${chainStrip}
      <div class="md-command-title">${ICONS.target} ${escapeHtml(title)}</div>
      <div class="md-command-btns">
        ${p.type === 'response_window' ? `<button class="btn" data-pend='{"pass":true}'>${t(ui.lang, 'pass')}</button>` : ''}
        ${['select_tribute', 'select_attack_target'].includes(p.type) ? `<button class="btn" data-pend='{"cancel":true}'>${t(ui.lang, 'cancel')}</button>` : ''}
      </div>
    </div>`;
  }

  // Modal Pickers (ALL pickers now feature an inline Card Description Preview Panel + Confirm!)
  let modalTitle = '';
  let cards = [];
  let allowSkip = false;
  let cancelAction = '{"pass":true}';
  let pickedList = [];
  const isMultiPicker = p.type === 'painful_pick5' || p.type === 'kycoo_banish';
  const isDiscardModal = p.type === 'hand_limit_discard' || p.type === 'select_discard';

  if (p.type === 'hand_limit_discard') {
    modalTitle = t(ui.lang, 'promptHandLimit', { n: p.excess || Math.max(1, myPl.hand.length - 6) });
    cards = myPl.hand;
  } else if (p.type === 'select_discard') {
    modalTitle = t(ui.lang, 'promptDiscard', { card: cardName(p.sourceCardId) });
    const validSet = new Set(p.validUids || myPl.hand.map((c) => c.uid));
    cards = myPl.hand.filter((c) => validSet.has(c.uid));
    if (p.purpose === 'tiv' && !p.summonContext) {
      allowSkip = true;
      cancelAction = '{"cancel":true}';
    }
  } else if (p.type === 'select_bls_cost') {
    modalTitle = t(ui.lang, 'promptBlsCost', { attr: ATTRIBUTES[p.attr]?.[ui.lang] || p.attr });
    cards = p.validUids.map((u) => myPl.gy.find((c) => c.uid === u)).filter(Boolean);
    allowSkip = true;
    cancelAction = '{"cancel":true}';
  } else if (p.type === 'select_revive') {
    modalTitle = t(ui.lang, 'promptRevive', { card: cardName(p.sourceCardId) });
    cards = p.validUids.map((u) => myPl.gy.find((c) => c.uid === u)).filter(Boolean);
  } else if (p.type === 'select_mof_target' || p.type === 'select_mof_battle') {
    modalTitle = t(ui.lang, 'promptMof');
    cards = p.validUids.map((u) => myPl.gy.find((c) => c.uid === u)).filter(Boolean);
  } else if (p.type === 'select_rota') {
    modalTitle = t(ui.lang, 'promptRota');
    cards = p.validUids.map((u) => (myPl.deck || []).find((c) => c.uid === u)).filter(Boolean);
  } else if (p.type === 'select_opp_hand') {
    modalTitle = t(ui.lang, 'promptHandReveal', { card: cardName(p.sourceCardId) });
    cards = oppPl.hand.filter((c) => p.validUids.includes(c.uid));
  } else if (p.type === 'painful_pick5') {
    modalTitle = t(ui.lang, 'promptPainfulPick5', { n: ui.painfulPicked.length });
    cards = (myPl.deck || []).filter((c) => p.validUids.includes(c.uid));
    pickedList = ui.painfulPicked;
  } else if (p.type === 'painful_opp_pick1') {
    modalTitle = t(ui.lang, 'promptPainfulOpp');
    cards = p.painfulCards || [];
  } else if (p.type === 'kycoo_banish') {
    modalTitle = t(ui.lang, 'promptKycoo');
    cards = oppPl.gy.filter((c) => p.validUids.includes(c.uid));
    pickedList = ui.kycooPicked;
  } else if (p.type === 'dust_set') {
    modalTitle = t(ui.lang, 'promptDustSet');
    cards = myPl.hand.filter((c) => p.validUids.includes(c.uid));
    allowSkip = true;
  }

  const pickedSingleCard = !isMultiPicker && ui.pickerPickedUid
    ? cards.find((c) => c.uid === ui.pickerPickedUid) || null
    : null;
  if (!isMultiPicker && pickedSingleCard) {
    pickedList = [pickedSingleCard.uid];
  }
  const previewCardId = ui.pickerPreviewCardId || pickedSingleCard?.cardId || cards[0]?.cardId || null;
  if (previewCardId && CARDS[previewCardId]) ui.hoveredCardId = previewCardId;

  return `<div class="modal-backdrop duel-modal">
    <div class="modal-sheet">
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(modalTitle)}</h3>
        ${allowSkip ? `<button class="btn sm" data-pend='${cancelAction}'>${cancelAction.includes('cancel') ? t(ui.lang, 'cancel') : t(ui.lang, 'pass')}</button>` : ''}
      </div>
      <div class="modal-body">
        <div class="picker-grid">
          ${cards.map((c) => {
            const isPicked = pickedList.includes(c.uid);
            return `<div class="picker-item ${isPicked ? 'picked' : ''}" data-pick-uid="${c.uid}" data-pick-mode="${p.type}" data-pick-card-id="${c.cardId}" data-hover-id="${c.cardId}">
              ${isPicked ? '<div class="picker-check">✓</div>' : ''}
              ${renderAuthenticCard(c.cardId, ui.lang, 'hand')}
            </div>`;
          }).join('')}
        </div>
      </div>
      ${renderPickerPreviewPanel(previewCardId)}
      ${!isMultiPicker ? `<button class="btn ${isDiscardModal ? 'danger' : 'gold'}" id="btnConfirmPicker" ${!pickedSingleCard ? 'disabled style="opacity:0.45"' : ''}>${isDiscardModal ? t(ui.lang, 'confirmDiscard') : t(ui.lang, 'confirmSelect')}${pickedSingleCard ? ` · ${escapeHtml(cardName(pickedSingleCard.cardId, true))}` : ''}</button>` : ''}
      ${p.type === 'painful_pick5' ? `<button class="btn gold" id="btnConfirmPainful" ${ui.painfulPicked.length !== 5 ? 'disabled style="opacity:0.45"' : ''}>${t(ui.lang, 'confirm')} (${ui.painfulPicked.length}/5)</button>` : ''}
      ${p.type === 'kycoo_banish' ? `<button class="btn gold" id="btnConfirmKycoo">${t(ui.lang, 'confirm')} (${ui.kycooPicked.length}/2)</button>` : ''}
    </div>
  </div>`;
}

function renderPickerPreviewPanel(cardId) {
  const def = cardId ? CARDS[cardId] : null;
  if (!def) {
    return `<div class="picker-preview-panel empty" id="pickerPreviewPanel">${ICONS.search} <span>${escapeHtml(t(ui.lang, 'pickerPreviewHint'))}</span></div>`;
  }
  const metaStr = def.kind === 'monster'
    ? `${ATTRIBUTES[def.attribute]?.[ui.lang]} · ${RACES[def.race]?.[ui.lang]} · Lv${def.level} · ${t(ui.lang, 'atkLabel')} ${def.atk} / ${t(ui.lang, 'defLabel')} ${def.def}`
    : (def.kind === 'spell' ? SPELL_SUBTYPES[def.subtype]?.[ui.lang] : TRAP_SUBTYPES[def.subtype]?.[ui.lang]);

  return `<div class="picker-preview-panel" id="pickerPreviewPanel">
    <div class="picker-preview-thumb" data-inspect="${cardId}" title="${escapeHtml(def.name[ui.lang])}">
      ${renderAuthenticCard(cardId, ui.lang, 'thumb')}
    </div>
    <div class="picker-preview-info">
      <div class="picker-preview-head">
        <div class="picker-preview-name">${escapeHtml(def.name[ui.lang])}</div>
        <button class="btn sm" data-inspect="${cardId}" style="padding:3px 6px">${ICONS.search}</button>
      </div>
      <div class="picker-preview-meta">${escapeHtml(metaStr)}</div>
      <div class="picker-preview-text">${escapeHtml(def.text[ui.lang])}</div>
      <div class="picker-preview-tip"><strong>04 TIP:</strong> ${escapeHtml(def.tip[ui.lang])}</div>
    </div>
  </div>`;
}

function renderGameOverOverlay(v) {
  let heading = t(ui.lang, 'drawGame');
  if (v.winner !== 'draw') {
    if (ui.mode === 'pass') heading = t(ui.lang, v.winner === 0 ? 'p1Win' : 'p2Win');
    else heading = v.winner === ui.myPlayer ? t(ui.lang, 'youWin') : t(ui.lang, 'youLose');
  }
  const reasonKey = v.winReason === 'deckout' ? 'reasonDeckOut' : v.winReason === 'surrender' ? 'reasonSurrender' : 'reasonLp';
  const icon = v.winner === ui.myPlayer ? ICONS.trophy : ICONS.skull;
  return `<div class="modal-backdrop center">
    <div class="modal-sheet" style="text-align:center;max-width:390px">
      <div class="panel-ico ${v.winner === ui.myPlayer ? 'gold' : ''}" style="width:56px;height:56px;margin:0 auto">${icon}</div>
      <h2 class="hero-title">${heading}</h2>
      <p class="hero-sub">${t(ui.lang, reasonKey)}</p>
      <div style="display:flex;gap:8px;justify-content:center;margin-top:6px">
        <button class="btn gold" id="btnRematch">${ICONS.refresh} ${t(ui.lang, 'rematch')}</button>
        <button class="btn" id="btnGameOverBackMenu" data-back-menu="1">${t(ui.lang, 'backHome')}</button>
      </div>
    </div>
  </div>`;
}

function renderInspectModal(cardId) {
  const def = CARDS[cardId];
  if (!def) return '';
  return `<div class="modal-backdrop center inspect-top" data-close-modal="inspect">
    <div class="modal-sheet" style="max-width:580px" onclick="event.stopPropagation()">
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(def.name[ui.lang])}</h3>
        <button class="icon-btn" data-close-modal="inspect">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <div class="inspect-full-wrap">
          <div class="inspect-full-card">${renderAuthenticCard(cardId, ui.lang, 'full')}</div>
          <div class="inspect-side-details">
            <div style="display:flex;gap:5px;flex-wrap:wrap">
              ${def.count > 0 ? `<span class="badge">×${def.count}</span>` : ''}
              ${def.preErrata ? `<span class="badge red">${t(ui.lang, 'preErrataBadge')}</span>` : ''}
              ${def.isFlip ? `<span class="badge cyan">${t(ui.lang, 'flipBadge')}</span>` : ''}
            </div>
            <div style="background:var(--g-10);border:1px solid var(--g-32);border-radius:3px;padding:10px;white-space:pre-line;font-size:12.5px;line-height:1.55">${escapeHtml(def.text[ui.lang])}</div>
            <div class="side-card-tip"><strong>04 TIP:</strong> ${escapeHtml(def.tip[ui.lang])}</div>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

function renderZoneModal() {
  const zm = ui.zoneModal;
  return `<div class="modal-backdrop duel-modal" data-close-modal="zone">
    <div class="modal-sheet" onclick="event.stopPropagation()">
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(zm.title)} (${zm.cards.length})</h3>
        <button class="icon-btn" data-close-modal="zone">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        ${zm.cards.length === 0 ? `<p style="color:var(--g-68);text-align:center">${t(ui.lang, 'emptyZone')}</p>` : `
          <div class="picker-grid">
            ${zm.cards.slice().reverse().map((c) => `<div class="picker-item" data-inspect="${c.cardId}" data-hover-id="${c.cardId}">${renderAuthenticCard(c.cardId, ui.lang, 'hand')}</div>`).join('')}
          </div>
        `}
      </div>
    </div>
  </div>`;
}

function renderLogModal() {
  const logs = (ui.view?.log || []).slice().reverse();
  return `<div class="modal-backdrop" data-close-modal="log">
    <div class="modal-sheet" onclick="event.stopPropagation()">
      <div class="modal-header">
        <h3 class="modal-title">${ICONS.log} ${t(ui.lang, 'duelLog')}</h3>
        <button class="icon-btn" data-close-modal="log">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        ${logs.map((entry) => `<div class="log-item">${escapeHtml(formatLog(entry))}</div>`).join('')}
      </div>
    </div>
  </div>`;
}

function renderGuideModal() {
  const deckList = Object.values(CARDS).filter((c) => c.count > 0);
  return `<div class="modal-backdrop" data-close-modal="guide">
    <div class="modal-sheet" style="height:86dvh" onclick="event.stopPropagation()">
      <div class="modal-header">
        <h3 class="modal-title">${ICONS.book} ${t(ui.lang, 'menuRules')}</h3>
        <button class="icon-btn" data-close-modal="guide">${ICONS.close}</button>
      </div>
      <div class="tabs">
        <button class="tab-btn ${ui.guideTab === 'rules' ? 'active' : ''}" data-guide-tab="rules">${t(ui.lang, 'guideTabRules')}</button>
        <button class="tab-btn ${ui.guideTab === 'deck' ? 'active' : ''}" data-guide-tab="deck">${t(ui.lang, 'guideTabDeck')}</button>
        <button class="tab-btn ${ui.guideTab === 'diff' ? 'active' : ''}" data-guide-tab="diff">${t(ui.lang, 'guideTabDiff')}</button>
      </div>
      <div class="modal-body">
        ${ui.guideTab === 'rules' ? t(ui.lang, 'guideRulesHtml') + `<p style="font-size:11px;color:var(--g-68)">${t(ui.lang, 'guideSource')}</p>` : ''}
        ${ui.guideTab === 'diff' ? t(ui.lang, 'guideDiffHtml') : ''}
        ${ui.guideTab === 'deck' ? `
          <div class="badge cyan" style="align-self:flex-start">${t(ui.lang, 'statsSummary')}</div>
          ${deckList.map((c) => `<div class="codex-row" data-inspect="${c.id}">
            <div class="codex-thumb">${renderAuthenticCard(c.id, ui.lang, 'thumb')}</div>
            <div style="flex:1;min-width:0">
              <div style="font-weight:800;font-size:13px">${escapeHtml(c.name[ui.lang])} <span style="color:var(--ochre-78)">×${c.count}</span></div>
              <div style="font-size:11px;color:var(--g-68)">${c.kind === 'monster' ? `${ATTRIBUTES[c.attribute][ui.lang]} · Lv${c.level} · ${c.atk}/${c.def}` : (c.kind === 'spell' ? SPELL_SUBTYPES[c.subtype][ui.lang] : TRAP_SUBTYPES[c.subtype][ui.lang])} ${c.preErrata ? '· ' + t(ui.lang, 'preErrataBadge') : ''}</div>
            </div>
          </div>`).join('')}
        ` : ''}
      </div>
    </div>
  </div>`;
}

function renderLanModal() {
  return `<div class="modal-backdrop center" data-close-modal="lan">
    <div class="modal-sheet" onclick="event.stopPropagation()">
      <div class="modal-header">
        <h3 class="modal-title">${ICONS.wifi} ${t(ui.lang, 'mobileAccessTitle')}</h3>
        <button class="icon-btn" data-close-modal="lan">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <p>${t(ui.lang, 'mobileAccessDesc')}</p>
        ${ui.lanUrls.map((u) => `<div style="background:var(--g-10);padding:10px;border-radius:2px;border:1px solid var(--g-32);font-family:monospace;font-size:13.5px;color:var(--ochre-78);word-break:break-all">${escapeHtml(u)}</div>`).join('')}
      </div>
    </div>
  </div>`;
}

function renderPrivacyOverlay() {
  const pName = t(ui.lang, ui.passPrivacyFor === 0 ? 'player1' : 'player2');
  return `<div class="privacy-overlay">
    <div class="panel-ico gold" style="width:56px;height:56px">${ICONS.users}</div>
    <h2 class="hero-title">${t(ui.lang, 'passDeviceTitle', { player: pName })}</h2>
    <button class="btn gold" id="btnRevealPass" style="padding:14px 28px;font-size:15px">${t(ui.lang, 'passDeviceBtn')}</button>
  </div>`;
}

function formatLog(e) {
  const pTag = e.player === undefined ? '' : (e.player === ui.myPlayer ? `[${t(ui.lang, 'you')}] ` : `[${t(ui.lang, 'opponent')}] `);
  const cn = (id) => (id && CARDS[id] ? cardName(id, true) : id || '');
  switch (e.type) {
    case 'turn_start': return `── T${e.turn} ${pTag}──`;
    case 'draw': return `${pTag}Draw`;
    case 'summon': return `${pTag}Summon ${cn(e.cardId)}`;
    case 'flip_summon': return `${pTag}Flip Summon ${cn(e.cardId)}`;
    case 'set_monster': return `${pTag}Set Monster`;
    case 'set_st': return `${pTag}Set Spell/Trap`;
    case 'activate': return `${pTag}Activate ${cn(e.cardId)}`;
    case 'summon_priority_use': return `[PRIORITY] ${pTag}${cn(e.cardId)}`;
    case 'attack_declare': return `[ATK] ${pTag}${cn(e.attacker)} → ${e.target === 'direct' ? 'LP' : e.target === 'facedown' ? 'Face-Down' : cn(e.target)}`;
    case 'battle_damage': return `[DMG] -${e.dmg} LP`;
    case 'ring_destroy': return `[RING] ${cn(e.target)} (-${e.dmg} BOTH)`;
    case 'fiber_jar_reset': return `[RESET] Fiber Jar`;
    case 'negated_jinzo': return `[NEGATE] Jinzo → ${cn(e.cardId)}`;
    case 'banish_monster': return `[BANISH] ${cn(e.target)}`;
    case 'destroy_monster': return `[DESTROY] ${cn(e.target)}`;
    case 'mof_recover': return `[RECOVER] ${cn(e.cardId)}`;
    case 'rota_search': return `[SEARCH] ${cn(e.cardId)}`;
    case 'serpent_return': return `[RETURN] ${pTag}${cn('serpent')}`;
    case 'reaper_self_destruct': return `[DESTROY] ${cn('reaper')}`;
    case 'game_over': return `[FINISH] Winner: ${e.winner}`;
    default: return `${pTag}${e.type} ${cn(e.cardId || e.target)}`;
  }
}

function findCardInView(v, uid) {
  for (let p = 0; p < 2; p++) {
    const pl = v.players[p];
    const h = pl.hand.find((c) => c.uid === uid);
    if (h) return h;
    const m = pl.monsters.find((c) => c && c.uid === uid);
    if (m) return m;
    const s = pl.st.find((c) => c && c.uid === uid);
    if (s) return s;
  }
  return null;
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function updateSideInspectorDom(cardId) {
  if (!cardId || !CARDS[cardId] || ui.hoveredCardId === cardId) return;
  ui.hoveredCardId = cardId;
  const el = document.getElementById('sideInspector');
  if (!el) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = renderSideInspector();
  el.replaceWith(tmp.firstElementChild);
}

function updatePickerPreviewDom(cardId) {
  if (!cardId || !CARDS[cardId]) return;
  ui.pickerPreviewCardId = cardId;
  const el = document.getElementById('pickerPreviewPanel');
  if (!el) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = renderPickerPreviewPanel(cardId);
  const nextEl = tmp.firstElementChild;
  el.replaceWith(nextEl);
  nextEl.querySelectorAll('[data-inspect]').forEach((btn) => {
    btn.onclick = (ev) => {
      ev.stopPropagation();
      ui.inspectCardId = btn.dataset.inspect;
      render();
    };
  });
}

// ==================== DRAG-TO-PLAY & DRAG-TO-ATTACK + LIVE BATTLE MATH ====================

function computeBattlePreview(attackerCard, defenderCard) {
  const aAtk = attackerCard.effectiveAtk ?? CARDS[attackerCard.cardId]?.atk ?? 0;
  if (!defenderCard) {
    return { text: `DIRECT · -${aAtk} LP`, cls: 'win' };
  }
  if (defenderCard.hidden) {
    return { text: `${aAtk} vs FACE-DOWN`, cls: 'even' };
  }
  if (defenderCard.pos === 'ATK') {
    const dAtk = defenderCard.effectiveAtk ?? CARDS[defenderCard.cardId]?.atk ?? 0;
    if (aAtk > dAtk) return { text: `${aAtk} vs ${dAtk} · -${aAtk - dAtk} LP`, cls: 'win' };
    if (aAtk < dAtk) return { text: `${aAtk} vs ${dAtk} · RECOIL -${dAtk - aAtk}`, cls: 'lose' };
    return { text: `${aAtk} vs ${dAtk} · CRASH`, cls: 'even' };
  } else {
    const dDef = defenderCard.effectiveDef ?? CARDS[defenderCard.cardId]?.def ?? 0;
    if (aAtk > dDef) return { text: `${aAtk} vs DEF ${dDef} · DESTROY`, cls: 'win' };
    if (aAtk < dDef) return { text: `${aAtk} vs DEF ${dDef} · RECOIL -${dDef - aAtk}`, cls: 'lose' };
    return { text: `${aAtk} vs DEF ${dDef} · BLOCK`, cls: 'even' };
  }
}

function showBattleTip(x, y, info) {
  if (!drag.tipEl) {
    drag.tipEl = document.createElement('div');
    document.body.appendChild(drag.tipEl);
  }
  drag.tipEl.className = `battle-preview-tip ${info.cls}`;
  drag.tipEl.textContent = info.text;
  drag.tipEl.style.left = `${x}px`;
  drag.tipEl.style.top = `${y}px`;
}

function clearDragVisuals() {
  if (drag.ghostEl) { drag.ghostEl.remove(); drag.ghostEl = null; }
  if (drag.tipEl) { drag.tipEl.remove(); drag.tipEl = null; }
  vfx.setDragArrow(null);
  document.querySelectorAll('.md-slot.placeable.drag-hl').forEach((el) => {
    el.classList.remove('placeable', 'drag-hl');
    const p = el.querySelector('.place-plus');
    if (p) p.remove();
  });
  drag.active = false;
  drag.started = false;
  drag.hoverSlot = null;
  drag.hoverTargetUid = null;
  drag.hoverDirect = false;
}

function initGlobalDragListeners() {
  if (window._ygoDragInit) return;
  window._ygoDragInit = true;

  window.addEventListener('pointermove', (ev) => {
    if (!drag.active) return;
    const dx = ev.clientX - drag.startX;
    const dy = ev.clientY - drag.startY;
    const dist = Math.hypot(dx, dy);

    if (!drag.started) {
      // On touchscreens, horizontal swipe in the hand dock MUST scroll the hand cleanly (abort drag!).
      // Only pull-upward gesture (>24px up, steeper than horizontal) triggers hand drag-to-play on touch!
      if (drag.kind === 'hand_play' && ev.pointerType === 'touch') {
        if (Math.abs(dx) > 12 && Math.abs(dx) >= Math.abs(dy)) {
          clearDragVisuals();
          return;
        }
        if (!(dy < -24 && Math.abs(dy) > Math.abs(dx) * 1.35)) return;
      } else if (dist <= 14) {
        return;
      }

      drag.started = true;
      if (drag.kind === 'hand_play') {
        drag.ghostEl = document.createElement('div');
        drag.ghostEl.className = 'drag-ghost';
        drag.ghostEl.innerHTML = renderAuthenticCard(drag.cardId, ui.lang, 'hand');
        document.body.appendChild(drag.ghostEl);
        document.querySelectorAll(`[data-drop-zone="${drag.zoneType}"]`).forEach((slotEl) => {
          if (!slotEl.querySelector('.field-card')) {
            slotEl.classList.add('placeable', 'drag-hl');
            if (!slotEl.querySelector('.place-plus')) {
              const plus = document.createElement('span');
              plus.className = 'place-plus';
              plus.textContent = '+';
              slotEl.appendChild(plus);
            }
          }
        });
      }
    }

    if (drag.kind === 'hand_play' && drag.ghostEl) {
      drag.ghostEl.style.left = `${ev.clientX}px`;
      drag.ghostEl.style.top = `${ev.clientY}px`;
      const hit = document.elementsFromPoint(ev.clientX, ev.clientY).find((el) => el.dataset?.dropZone === drag.zoneType && !el.querySelector('.field-card'));
      drag.hoverSlot = hit ? Number(hit.dataset.dropSlot) : null;
    } else if (drag.kind === 'attack') {
      const v = ui.view;
      const enemy = opp(ui.myPlayer);
      const oppMonsters = v?.players?.[enemy]?.monsters?.filter((m) => m !== null) || [];
      const hits = document.elementsFromPoint(ev.clientX, ev.clientY);
      const oppCardEl = hits.find((el) => el.dataset?.oppMonster === '1');
      const oppPlateEl = hits.find((el) => el.classList?.contains('lp-plate') && el.classList?.contains('opp'));
      const atkCard = findCardInView(v, drag.cardUid);

      if (oppCardEl && atkCard) {
        const r = oppCardEl.getBoundingClientRect();
        const tx = r.left + r.width / 2;
        const ty = r.top + r.height / 2;
        drag.hoverTargetUid = oppCardEl.dataset.cardUid;
        drag.hoverDirect = false;
        vfx.setDragArrow({ x1: drag.originX, y1: drag.originY, x2: tx, y2: ty, snapped: true });
        showBattleTip(tx, r.top, computeBattlePreview(atkCard, findCardInView(v, drag.hoverTargetUid)));
      } else if (oppMonsters.length === 0 && (oppPlateEl || ev.clientY < window.innerHeight * 0.45) && atkCard) {
        const lpPos = getElementCenter('.lp-plate.opp', window.innerWidth / 2, 95);
        drag.hoverTargetUid = null;
        drag.hoverDirect = true;
        vfx.setDragArrow({ x1: drag.originX, y1: drag.originY, x2: lpPos.x, y2: lpPos.y, snapped: true });
        showBattleTip(lpPos.x, lpPos.y + 30, computeBattlePreview(atkCard, null));
      } else {
        drag.hoverTargetUid = null;
        drag.hoverDirect = false;
        vfx.setDragArrow({ x1: drag.originX, y1: drag.originY, x2: ev.clientX, y2: ev.clientY, snapped: false });
        if (drag.tipEl) { drag.tipEl.remove(); drag.tipEl = null; }
      }
    }
  });

  window.addEventListener('pointercancel', clearDragVisuals);
  window.addEventListener('blur', clearDragVisuals);

  window.addEventListener('pointerup', () => {
    if (!drag.active) return;
    const wasStarted = drag.started;
    const kind = drag.kind;
    const act = drag.action;
    const slot = drag.hoverSlot;
    const atkUid = drag.cardUid;
    const tgtUid = drag.hoverTargetUid;
    const isDirect = drag.hoverDirect;
    clearDragVisuals();

    if (!wasStarted) return;
    drag.suppressClickUntil = Date.now() + 260;

    if (kind === 'hand_play' && slot !== null && act) {
      dispatchAction({ ...act, slot });
    } else if (kind === 'attack' && (tgtUid || isDirect)) {
      if (isDirect) {
        dispatchAction({ type: 'declare_attack', cardUid: atkUid });
      } else if (tgtUid) {
        // Declare attack -> if multiple enemy monsters prompt select_attack_target, auto-resolve the exact dragged target!
        if (ui.mode !== 'pvp' && ui.localState) {
          const r1 = applyAction(ui.localState, ui.myPlayer, { type: 'declare_attack', cardUid: atkUid });
          if (r1.ok && ui.localState.pending?.type === 'select_attack_target') {
            applyAction(ui.localState, ui.myPlayer, { cardUid: tgtUid });
          }
          syncLocalView();
          if (ui.mode === 'ai') scheduleAiIfNeeded();
        } else {
          dispatchAction({ type: 'declare_attack', cardUid: atkUid }).then(() => {
            if (ui.view?.pending?.type === 'select_attack_target') {
              dispatchAction({ cardUid: tgtUid });
            }
          });
        }
      }
    }
  });
}

// ==================== EVENT BINDING ====================

function bindEvents() {
  document.querySelectorAll('[data-lang]').forEach((el) => { el.onclick = () => setLang(el.dataset.lang); });
  document.querySelectorAll('[data-diff]').forEach((el) => { el.onclick = () => setDifficulty(el.dataset.diff); });

  const cycleLang = document.getElementById('btnCycleLang');
  if (cycleLang) cycleLang.onclick = () => { const o = ['zh', 'en', 'ja']; setLang(o[(o.indexOf(ui.lang) + 1) % 3]); };

  const muteBtn = document.getElementById('btnToggleMute');
  if (muteBtn) muteBtn.onclick = () => { sfx.muted = !sfx.muted; render(); };

  const soloBtn = document.getElementById('btnSoloAi');
  if (soloBtn) soloBtn.onclick = startSoloAi;

  const passBtn = document.getElementById('btnPassPlay');
  if (passBtn) passBtn.onclick = startPassPlay;

  const createBtn = document.getElementById('btnCreateRoom');
  if (createBtn) createBtn.onclick = createPvpRoom;

  const joinBtn = document.getElementById('btnJoinRoom');
  if (joinBtn) joinBtn.onclick = () => joinPvpRoom(document.getElementById('roomCodeInput')?.value);

  const guideBtn = document.getElementById('btnOpenGuide') || document.getElementById('btnOpenGuideDuel');
  if (guideBtn) guideBtn.onclick = () => { ui.showGuide = true; render(); };

  const lanBtn = document.getElementById('btnShowLan');
  if (lanBtn) lanBtn.onclick = () => { ui.showLanModal = true; render(); };

  const logBtn = document.getElementById('btnToggleLog');
  if (logBtn) logBtn.onclick = () => { ui.showLog = !ui.showLog; render(); };

  document.querySelectorAll('[data-back-menu]').forEach((el) => {
    el.onclick = () => {
      stopTimers();
      clearDragVisuals();
      ui.screen = 'menu';
      ui.localState = null;
      ui.view = null;
      ui.roomCode = '';
      ui.roomToken = '';
      ui.roomStatus = null;
      ui.selectedCardUid = null;
      ui.placing = null;
      ui.passPrivacyFor = null;
      ui.pickerPickedUid = null;
      ui.pickerPreviewCardId = null;
      ui.painfulPicked = [];
      ui.kycooPicked = [];
      ui.inspectCardId = null;
      ui.zoneModal = null;
      ui.showLog = false;
      ui.aiReveal = null;
      ui.cutin = null;
      ui.dmgPop = null;
      if (location.search.includes('room=')) {
        try { history.replaceState(null, '', location.pathname); } catch {}
      }
      render();
    };
  });

  const copyInvite = document.getElementById('btnCopyInvite');
  if (copyInvite) {
    copyInvite.onclick = async () => {
      try { await navigator.clipboard.writeText(`${location.origin}/?room=${ui.roomCode}`); } catch {}
      showToast(t(ui.lang, 'copied'));
    };
  }

  const rematchBtn = document.getElementById('btnRematch');
  if (rematchBtn) rematchBtn.onclick = requestPvpRematch;

  const surrBtn = document.getElementById('btnSurrender');
  if (surrBtn) surrBtn.onclick = () => dispatchAction({ type: 'surrender' });

  const revealPass = document.getElementById('btnRevealPass');
  if (revealPass) revealPass.onclick = () => { ui.passPrivacyFor = null; render(); };

  const cancelSel = document.getElementById('btnCancelSel');
  if (cancelSel) cancelSel.onclick = () => { ui.selectedCardUid = null; render(); };

  const cancelPlace = document.getElementById('btnCancelPlacing');
  if (cancelPlace) cancelPlace.onclick = () => { ui.placing = null; render(); };

  document.querySelectorAll('[data-place-slot]').forEach((el) => {
    el.onclick = () => {
      if (!ui.placing) return;
      const act = { ...ui.placing.action, slot: Number(el.dataset.placeSlot) };
      ui.placing = null;
      dispatchAction(act);
    };
  });

  document.querySelectorAll('[data-open-act]').forEach((el) => {
    el.onclick = () => dispatchAction({ type: el.dataset.openAct });
  });

  document.querySelectorAll('[data-card-action]').forEach((el) => {
    el.onclick = () => {
      const act = JSON.parse(el.dataset.cardAction);
      const v = ui.view;
      if (v && !v.pending) {
        const myPl = v.players[ui.myPlayer];
        const card = findCardInView(v, act.cardUid);
        const isMonsterPlace = ['normal_summon', 'set_monster', 'special_summon_bls'].includes(act.type);
        const isStPlace = act.type === 'set_st' || (['activate_spell', 'activate_bp_st'].includes(act.type) && myPl.hand.some((c) => c.uid === act.cardUid));
        if (isMonsterPlace && myPl.monsters.filter((m) => m === null).length >= 2) {
          ui.selectedCardUid = null;
          ui.placing = { action: act, zoneType: 'monster', cardId: card?.cardId };
          render();
          return;
        }
        if (isStPlace && myPl.st.filter((s) => s === null).length >= 2) {
          ui.selectedCardUid = null;
          ui.placing = { action: act, zoneType: 'st', cardId: card?.cardId };
          render();
          return;
        }
      }
      dispatchAction(act);
    };
  });

  document.querySelectorAll('[data-pend]').forEach((el) => {
    el.onclick = () => dispatchAction(JSON.parse(el.dataset.pend));
  });

  document.querySelectorAll('[data-hover-id]').forEach((el) => {
    el.onmouseenter = () => updateSideInspectorDom(el.dataset.hoverId);
  });

  // Pointer-down drag-to-play on playable Hand Cards!
  document.querySelectorAll('.hand-card.actionable').forEach((el) => {
    el.onpointerdown = (ev) => {
      if (!ev.isPrimary || ev.button !== 0 || !ui.view || ui.view.pending) return;
      const uid = el.dataset.cardUid;
      const acts = ui.view.legalActions.filter((a) => a.cardUid === uid);
      const primary = acts.find((a) => a.type === 'normal_summon' || a.type === 'special_summon_bls')
        || acts.find((a) => a.type === 'activate_spell' || a.type === 'activate_bp_st')
        || acts.find((a) => a.type === 'set_st');
      if (!primary) return;
      const zoneType = ['normal_summon', 'special_summon_bls', 'set_monster'].includes(primary.type) ? 'monster' : 'st';
      drag.active = true;
      drag.started = false;
      drag.kind = 'hand_play';
      drag.cardUid = uid;
      drag.cardId = el.dataset.hoverId;
      drag.action = primary;
      drag.zoneType = zoneType;
      drag.startX = ev.clientX;
      drag.startY = ev.clientY;
    };
  });

  // Pointer-down drag-to-attack on ready Battle Phase Monsters!
  document.querySelectorAll('[data-my-attacker="1"]').forEach((el) => {
    el.onpointerdown = (ev) => {
      if (!ev.isPrimary || ev.button !== 0 || !ui.view || ui.view.pending) return;
      const r = el.getBoundingClientRect();
      drag.active = true;
      drag.started = false;
      drag.kind = 'attack';
      drag.cardUid = el.dataset.cardUid;
      drag.cardId = el.dataset.hoverId;
      drag.startX = ev.clientX;
      drag.startY = ev.clientY;
      drag.originX = r.left + r.width / 2;
      drag.originY = r.top + r.height / 2;
    };
  });

  document.querySelectorAll('[data-card-uid]').forEach((el) => {
    el.onclick = () => {
      if (Date.now() < drag.suppressClickUntil) return;
      const uid = el.dataset.cardUid;
      const v = ui.view;
      if (!v) return;
      if (el.dataset.hoverId) ui.hoveredCardId = el.dataset.hoverId;

      if (v.pending && v.pending.player === ui.myPlayer && (v.pending.validUids || []).includes(uid)) {
        if (['response_window', 'select_tribute', 'select_target_monster', 'select_target_st', 'select_attack_target', 'select_attack_target_replay', 'select_discard', 'hand_limit_discard'].includes(v.pending.type)) {
          dispatchAction({ cardUid: uid });
          return;
        }
      }
      const card = findCardInView(v, uid);
      if (card && card.controller !== ui.myPlayer && !card.hidden) {
        ui.inspectCardId = card.cardId;
        render();
        return;
      }
      ui.selectedCardUid = ui.selectedCardUid === uid ? null : uid;
      render();
    };
  });

  document.querySelectorAll('[data-pick-uid]').forEach((el) => {
    el.onmouseenter = () => {
      if (el.dataset.pickCardId) {
        updateSideInspectorDom(el.dataset.pickCardId);
        updatePickerPreviewDom(el.dataset.pickCardId);
      }
    };
    el.onclick = () => {
      const uid = el.dataset.pickUid;
      const mode = el.dataset.pickMode;
      if (el.dataset.pickCardId) {
        ui.pickerPreviewCardId = el.dataset.pickCardId;
        ui.hoveredCardId = el.dataset.pickCardId;
      }
      if (mode === 'painful_pick5') {
        const idx = ui.painfulPicked.indexOf(uid);
        if (idx !== -1) ui.painfulPicked.splice(idx, 1);
        else if (ui.painfulPicked.length < 5) ui.painfulPicked.push(uid);
        render();
      } else if (mode === 'kycoo_banish') {
        const idx = ui.kycooPicked.indexOf(uid);
        if (idx !== -1) ui.kycooPicked.splice(idx, 1);
        else if (ui.kycooPicked.length < 2) ui.kycooPicked.push(uid);
        render();
      } else {
        ui.pickerPickedUid = ui.pickerPickedUid === uid ? null : uid;
        render();
      }
    };
  });

  const confirmPicker = document.getElementById('btnConfirmPicker');
  if (confirmPicker) {
    confirmPicker.onclick = () => {
      if (ui.pickerPickedUid) dispatchAction({ cardUid: ui.pickerPickedUid });
    };
  }

  // Forward taps on .md-slot margins to the card inside (wider touch hitbox on mobile!)
  document.querySelectorAll('.md-slot').forEach((slotEl) => {
    if (slotEl.dataset.placeSlot !== undefined) return;
    slotEl.onclick = (ev) => {
      if (ev.target.closest('[data-card-uid]')) return;
      const cardEl = slotEl.querySelector('[data-card-uid]');
      if (cardEl) cardEl.click();
    };
  });

  const confirmPainful = document.getElementById('btnConfirmPainful');
  if (confirmPainful) confirmPainful.onclick = () => { if (ui.painfulPicked.length === 5) dispatchAction({ cardUids: [...ui.painfulPicked] }); };

  const confirmKycoo = document.getElementById('btnConfirmKycoo');
  if (confirmKycoo) confirmKycoo.onclick = () => { if (ui.kycooPicked.length <= 2) dispatchAction({ cardUids: [...ui.kycooPicked] }); };

  document.querySelectorAll('[data-inspect]').forEach((el) => {
    el.onclick = (ev) => {
      ev.stopPropagation();
      ui.inspectCardId = el.dataset.inspect;
      render();
    };
  });

  document.querySelectorAll('[data-zone-view]').forEach((el) => {
    el.onclick = () => {
      const v = ui.view;
      if (!v) return;
      const z = el.dataset.zoneView;
      const me = ui.myPlayer;
      const enemy = opp(me);
      if (z === 'my_gy') ui.zoneModal = { title: t(ui.lang, 'myGy'), cards: v.players[me].gy };
      else if (z === 'opp_gy') ui.zoneModal = { title: t(ui.lang, 'oppGy'), cards: v.players[enemy].gy };
      else if (z === 'my_ban') ui.zoneModal = { title: t(ui.lang, 'myBanished'), cards: v.players[me].banished };
      else if (z === 'opp_ban') ui.zoneModal = { title: t(ui.lang, 'oppBanished'), cards: v.players[enemy].banished };
      render();
    };
  });

  document.querySelectorAll('[data-guide-tab]').forEach((el) => { el.onclick = () => { ui.guideTab = el.dataset.guideTab; render(); }; });

  document.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.onclick = () => {
      const k = el.dataset.closeModal;
      if (k === 'inspect') ui.inspectCardId = null;
      else if (k === 'zone') ui.zoneModal = null;
      else if (k === 'log') ui.showLog = false;
      else if (k === 'guide') ui.showGuide = false;
      else if (k === 'lan') ui.showLanModal = false;
      render();
    };
  });
}

(async function init() {
  initGlobalDragListeners();
  vfx.mount(document.getElementById('vfx-canvas'));
  await fetchLanInfo();
  render();
  const params = new URLSearchParams(location.search);
  const autoRoom = params.get('room');
  if (autoRoom && autoRoom.length === 4) {
    joinPvpRoom(autoRoom);
  }
})();
