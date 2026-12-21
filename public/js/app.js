// Yu-Gi-Oh! 04 Format — Master Duel Inspired 3D Mobile & Desktop Web App Controller
// Real Official Cards + 3D Perspective Duel Mat + Cut-in Banners + Persistent Desktop Inspector

import { CARDS, ATTRIBUTES, RACES, SPELL_SUBTYPES, TRAP_SUBTYPES } from './cards.js';
import { t } from './i18n.js';
import { createDuelState, applyAction, getPlayerView, opp } from './engine.js';
import { chooseAiAction } from './ai.js';
import { renderCardImage, renderCardBackImage } from './art.js';
import { sfx } from './sound.js';

const appEl = document.getElementById('app');

const ui = {
  lang: localStorage.getItem('ygo04_lang') || detectDefaultLang(),
  screen: 'menu', // 'menu' | 'duel' | 'lobby'
  mode: 'ai', // 'ai' | 'pass' | 'pvp'
  aiDifficulty: 'pro',
  localState: null,
  view: null,
  myPlayer: 0,
  roomCode: '',
  roomToken: '',
  roomPollTimer: null,
  roomStatus: null,
  selectedCardUid: null,
  hoveredCardId: 'bls', // Default showcase card in Desktop Master Duel side inspector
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
  toastMsg: '',
  toastTimer: null,
  lastEventSeq: 0,
  lastPhaseKey: '',
  cutin: null, // { id, text, cardId?, boss? }
  cutinTimer: null,
  dmgPop: null, // { id, text, heal? }
  dmgTimer: null,
  aiTimer: null,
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

function triggerDmgPop(delta) {
  if (!delta) return;
  ui.dmgPop = { id: Date.now() + Math.random(), text: delta > 0 ? `+${delta}` : `${delta}`, heal: delta > 0 };
  clearTimeout(ui.dmgTimer);
  ui.dmgTimer = setTimeout(() => {
    ui.dmgPop = null;
    render();
  }, 1100);
}

function cardName(cardId, short = false) {
  const d = CARDS[cardId];
  if (!d) return cardId;
  return (short ? d.shortName?.[ui.lang] : d.name?.[ui.lang]) || d.name.en;
}

// ==================== GAME LIFECYCLE ====================

function startSoloAi() {
  stopTimers();
  ui.mode = 'ai';
  ui.myPlayer = 0;
  ui.localState = createDuelState();
  ui.selectedCardUid = null;
  ui.lastPhaseKey = '';
  ui.screen = 'duel';
  syncLocalView();
  scheduleAiIfNeeded();
}

function startPassPlay() {
  stopTimers();
  ui.mode = 'pass';
  ui.localState = createDuelState();
  ui.myPlayer = ui.localState.turnPlayer;
  ui.selectedCardUid = null;
  ui.lastPhaseKey = '';
  ui.screen = 'duel';
  ui.passPrivacyFor = ui.myPlayer;
  syncLocalView();
}

function stopTimers() {
  clearTimeout(ui.aiTimer);
  clearInterval(ui.roomPollTimer);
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
    }
  }
  ui.view = getPlayerView(ui.localState, ui.myPlayer);
  handleViewEvents(ui.view);
  render();
}

function handleViewEvents(view) {
  if (!view) return;

  // Phase / Turn cut-in banners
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
  if (!ev || ev.seq === ui.lastEventSeq) return;
  ui.lastEventSeq = ev.seq;

  if (ev.type === 'draw') sfx.draw();
  else if (ev.type === 'summon') {
    sfx.summon();
    if (['bls', 'jinzo', 'parshath'].includes(ev.cardId)) {
      triggerCutin(cardName(ev.cardId, true), ev.cardId, true);
    }
    if (ev.cardId) ui.hoveredCardId = ev.cardId;
  } else if (ev.type === 'set') sfx.set();
  else if (ev.type === 'activate') {
    sfx.activate();
    if (ev.cardId) {
      ui.hoveredCardId = ev.cardId;
      if (['heavy_storm', 'pot_of_greed', 'torrential', 'ring', 'bottomless', 'sakuretsu', 'mirror_force', 'change_of_heart', 'lightning_vortex', 'swords'].includes(ev.cardId)) {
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
}

async function dispatchAction(action) {
  ui.selectedCardUid = null;
  ui.painfulPicked = [];
  ui.kycooPicked = [];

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
        handleViewEvents(ui.view);
        render();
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
  }, 560);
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
          handleViewEvents(ui.view);
          render();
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

function render() {
  let html = '<div class="arena-bg-fx"></div>';
  if (ui.screen === 'menu') html += renderMenu();
  else if (ui.screen === 'lobby') html += renderLobby();
  else html += renderDuel();

  if (ui.cutin) {
    html += `<div class="md-cutin ${ui.cutin.boss ? 'boss' : ''}">
      ${ui.cutin.cardId ? `<div class="md-cutin-card">${renderCardImage(ui.cutin.cardId, cardName(ui.cutin.cardId))}</div>` : ''}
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
  bindEvents();
}

function renderLangSwitcher() {
  return `<div class="lang-switcher">
    <button class="lang-btn ${ui.lang === 'zh' ? 'active' : ''}" data-lang="zh">中文</button>
    <button class="lang-btn ${ui.lang === 'en' ? 'active' : ''}" data-lang="en">EN</button>
    <button class="lang-btn ${ui.lang === 'ja' ? 'active' : ''}" data-lang="ja">日本語</button>
  </div>`;
}

function renderMenu() {
  const showcase = ['jinzo', 'pot_of_greed', 'bls', 'ddwl', 'ring'];
  return `<div class="menu-screen">
    <div class="menu-topbar">
      ${renderLangSwitcher()}
      <div style="display:flex;gap:6px">
        ${ui.lanUrls.length > 0 ? `<button class="icon-btn" id="btnShowLan">📱 ${t(ui.lang, 'showQr')}</button>` : ''}
        <button class="icon-btn" id="btnToggleMute">${sfx.muted ? '🔇' : '🔊'}</button>
      </div>
    </div>

    <div class="hero-banner">
      <div class="hero-card-fan">
        ${showcase.map((id) => `<div class="hero-fan-card" data-inspect="${id}">${renderCardImage(id, cardName(id))}</div>`).join('')}
      </div>
      <h1 class="hero-title">${t(ui.lang, 'appTitle')}</h1>
      <p class="hero-sub">${t(ui.lang, 'appSubtitle')}</p>
      <div class="hero-badges">
        <span class="badge">⚡ ${t(ui.lang, 'priorityBadge')}</span>
        <span class="badge cyan">🃏 ${t(ui.lang, 'statsSummary')}</span>
      </div>
    </div>

    <button class="md-tile primary" id="btnSoloAi">
      <div class="md-tile-icon">⚔️</div>
      <div>
        <div class="md-tile-title">${t(ui.lang, 'menuVsAi')}</div>
        <div class="md-tile-desc">${t(ui.lang, 'menuVsAiDesc')}</div>
      </div>
    </button>

    <div class="room-panel">
      <div style="display:flex;align-items:center;gap:12px">
        <div class="md-tile-icon" style="border-color:rgba(169,110,255,0.5)">🌐</div>
        <div>
          <div class="md-tile-title">${t(ui.lang, 'menuPvpRoom')}</div>
          <div class="md-tile-desc">${t(ui.lang, 'menuPvpRoomDesc')}</div>
        </div>
      </div>
      <div class="room-row">
        <button class="btn gold" id="btnCreateRoom" style="flex:1">${t(ui.lang, 'createRoom')}</button>
      </div>
      <div class="room-row">
        <input class="text-input" id="roomCodeInput" maxlength="4" placeholder="${t(ui.lang, 'roomCodePlaceholder')}" />
        <button class="btn cyan" id="btnJoinRoom">${t(ui.lang, 'joinRoom')}</button>
      </div>
    </div>

    <button class="md-tile" id="btnPassPlay">
      <div class="md-tile-icon">📱</div>
      <div>
        <div class="md-tile-title">${t(ui.lang, 'menuPassPlay')}</div>
        <div class="md-tile-desc">${t(ui.lang, 'menuPassPlayDesc')}</div>
      </div>
    </button>

    <button class="md-tile" id="btnOpenGuide">
      <div class="md-tile-icon">📖</div>
      <div>
        <div class="md-tile-title">${t(ui.lang, 'menuRules')}</div>
        <div class="md-tile-desc">${t(ui.lang, 'menuRulesDesc')}</div>
      </div>
    </button>
  </div>`;
}

function renderLobby() {
  const inviteUrl = `${location.origin}/?room=${ui.roomCode}`;
  return `<div class="menu-screen" style="justify-content:center">
    <div class="hero-banner">
      <h2 class="hero-title">${t(ui.lang, 'roomCodeLabel')}</h2>
      <div style="font-size:48px;font-weight:900;letter-spacing:10px;color:#fff4cc;margin:14px 0;text-shadow:0 0 24px rgba(56,214,255,0.75)">${ui.roomCode}</div>
      <p class="hero-sub">${t(ui.lang, 'roomWaiting')}</p>
      <div style="font-size:11.5px;color:var(--cyan);word-break:break-all;background:rgba(0,0,0,0.45);padding:9px;border-radius:6px;border:1px solid var(--line-blue);margin:10px 0">${escapeHtml(inviteUrl)}</div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px">
        <button class="btn gold" id="btnCopyInvite">📋 ${t(ui.lang, 'copyLink')}</button>
        <button class="btn" id="btnBackMenu">${t(ui.lang, 'backHome')}</button>
      </div>
    </div>
  </div>`;
}

function renderSideInspector() {
  const id = ui.hoveredCardId || 'bls';
  const def = CARDS[id] || CARDS.bls;
  const sub = def.kind === 'monster'
    ? `${ATTRIBUTES[def.attribute]?.[ui.lang]} · ${RACES[def.race]?.[ui.lang]} · ★${def.level}`
    : (def.kind === 'spell' ? SPELL_SUBTYPES[def.subtype]?.[ui.lang] : TRAP_SUBTYPES[def.subtype]?.[ui.lang]);

  return `<aside class="md-side-inspector" id="sideInspector">
    <div class="side-card-frame">${renderCardImage(def.id, def.name[ui.lang])}</div>
    <div class="side-card-title">${escapeHtml(def.name[ui.lang])}</div>
    <div class="side-card-meta">
      <span>${escapeHtml(sub)}</span>
      ${def.kind === 'monster' ? `<span style="color:var(--cyan)">${t(ui.lang, 'atkLabel')} ${def.atk} / ${t(ui.lang, 'defLabel')} ${def.def}</span>` : ''}
      ${def.preErrata ? `<span class="badge red">${t(ui.lang, 'preErrataBadge')}</span>` : ''}
    </div>
    <div class="side-card-text">${escapeHtml(def.text[ui.lang])}</div>
    <div class="side-card-tip">💡 ${escapeHtml(def.tip[ui.lang])}</div>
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
  const oppLabel = ui.mode === 'pass' ? t(ui.lang, enemy === 0 ? 'player1' : 'player2') : t(ui.lang, 'opponent');

  const isMyTurn = v.turnPlayer === me;
  const isMyPrompt = v.pending && v.pending.player === me;
  const actionableUids = new Set(v.legalActions.map((a) => a.cardUid).filter(Boolean));
  const targetableUids = new Set(
    isMyPrompt && ['select_tribute', 'select_target_monster', 'select_target_st', 'select_attack_target', 'select_attack_target_replay', 'response_window', 'select_discard', 'hand_limit_discard'].includes(v.pending.type)
      ? v.pending.validUids || []
      : []
  );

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

  return `<div class="md-workspace">
    ${renderSideInspector()}

    <div class="md-stage">
      <!-- Top Bar + Opponent Master Duel Plate -->
      <div class="md-top-cluster">
        <div class="md-util-bar">
          <span class="md-brand-chip">YU-GI-OH! 04 MASTER ARENA ${ui.roomCode ? `· #${ui.roomCode}` : ''}</span>
          <div style="display:flex;gap:4px;align-items:center">
            <button class="icon-btn" id="btnToggleLog" title="${t(ui.lang, 'duelLog')}">📜</button>
            <button class="icon-btn" id="btnOpenGuideDuel" title="${t(ui.lang, 'menuRules')}">📖</button>
            <button class="icon-btn" id="btnToggleMute">${sfx.muted ? '🔇' : '🔊'}</button>
            <button class="icon-btn" id="btnCycleLang">${ui.lang.toUpperCase()}</button>
            <button class="icon-btn" id="btnBackMenu">✕</button>
          </div>
        </div>

        <div class="md-hud-row">
          <div class="lp-plate opp">
            <div class="lp-crest">OP</div>
            <div class="lp-meta">
              <div class="lp-header-line">
                <span class="lp-label">${oppLabel}</span>
                <span class="lp-value ${oppPl.lp <= 2000 ? 'danger' : ''}">${oppPl.lp}</span>
              </div>
              <div class="lp-bar-bg"><div class="lp-bar-fill ${oppPl.lp <= 2000 ? 'danger' : ''}" style="width:${Math.min(100, (oppPl.lp / 8000) * 100)}%"></div></div>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:6px">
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

      <!-- 3D Perspective Master Duel Field Mat -->
      <div class="md-field-viewport">
        <div class="md-mat-3d">
          <!-- Left Flank (Mirrored Master Duel Symmetry): Opp Deck + Opp GY (top) & Player Banished (bottom) -->
          <div class="mat-flank">
            <div class="flank-half">
              <div class="pile-slot deck-pile" title="${t(ui.lang, 'deck')}" style="max-height:46%">
                ${oppPl.deckCount > 0 ? renderCardBackImage() : ''}
                <span class="pile-label">${t(ui.lang, 'deck')}</span>
                <span class="pile-count">${oppPl.deckCount}</span>
              </div>
              <div class="pile-slot gy-pile" data-zone-view="opp_gy" title="${t(ui.lang, 'oppGy')}" style="max-height:46%">
                ${oppTopGy ? renderCardImage(oppTopGy.cardId) : ''}
                <span class="pile-label">${t(ui.lang, 'gy')}</span>
                <span class="pile-count">${oppPl.gy.length}</span>
              </div>
            </div>
            <div class="flank-half">
              <div class="pile-slot ban-pile" data-zone-view="my_ban" title="${t(ui.lang, 'myBanished')}" style="max-height:52%">
                ${myTopBan ? renderCardImage(myTopBan.cardId) : ''}
                <span class="pile-label">${t(ui.lang, 'banished')}</span>
                <span class="pile-count">${myPl.banished.length}</span>
              </div>
            </div>
          </div>

          <!-- Center 5-Column Duel Grid -->
          <div class="mat-center">
            <!-- Opponent S/T -->
            <div class="zone-row">
              ${[4, 3, 2, 1, 0].map((i) => renderFieldSlot(oppPl.st[i], true, true, actionableUids, targetableUids)).join('')}
            </div>
            <!-- Opponent Monsters -->
            <div class="zone-row">
              ${[4, 3, 2, 1, 0].map((i) => renderFieldSlot(oppPl.monsters[i], true, false, actionableUids, targetableUids)).join('')}
            </div>

            <!-- Master Duel Phase Strip -->
            <div class="md-phase-seam">
              <div class="phase-track">
                <span class="turn-chip">T${v.turn}</span>
                ${phaseOrder.map((ph) => `<span class="phase-pip ${v.phase === ph ? 'active' : ''}">${phaseShort[ph]}</span>`).join('')}
                ${v.jinzoActive ? `<span class="badge red">⚡ ${t(ui.lang, 'jinzoActive')}</span>` : ''}
                ${oppSwords ? `<span class="badge cyan">🗡️ ${oppSwords.swordsTurnsLeft}</span>` : ''}
                ${mySwords ? `<span class="badge">🛡️ ${mySwords.swordsTurnsLeft}</span>` : ''}
              </div>
              <div class="phase-actions">
                ${v.turn === 1 && isMyTurn ? `<span class="badge" style="white-space:nowrap">${t(ui.lang, 'firstTurnNoAtk')}</span>` : ''}
                ${canToBp ? `<button class="btn gold sm" data-open-act="to_bp">⚔️ ${t(ui.lang, 'toBP')}</button>` : ''}
                ${canToMp2 ? `<button class="btn cyan sm" data-open-act="to_mp2">${t(ui.lang, 'toMP2')}</button>` : ''}
                ${canEnd ? `<button class="btn danger sm" data-open-act="end_turn">${t(ui.lang, 'endTurn')}</button>` : ''}
                ${!isMyTurn && !isMyPrompt && v.winner === null ? `<span style="font-size:10.5px;color:var(--cyan);font-weight:800">${t(ui.lang, 'oppTurnWait')}</span>` : ''}
              </div>
            </div>

            <!-- Player Monsters -->
            <div class="zone-row">
              ${[0, 1, 2, 3, 4].map((i) => renderFieldSlot(myPl.monsters[i], false, false, actionableUids, targetableUids)).join('')}
            </div>
            <!-- Player S/T -->
            <div class="zone-row">
              ${[0, 1, 2, 3, 4].map((i) => renderFieldSlot(myPl.st[i], false, true, actionableUids, targetableUids)).join('')}
            </div>
          </div>

          <!-- Right Flank (Mirrored Master Duel Symmetry): Opp Banished (top) & Player GY + Player Deck (bottom) -->
          <div class="mat-flank">
            <div class="flank-half">
              <div class="pile-slot ban-pile" data-zone-view="opp_ban" title="${t(ui.lang, 'oppBanished')}" style="max-height:52%">
                ${oppTopBan ? renderCardImage(oppTopBan.cardId) : ''}
                <span class="pile-label">${t(ui.lang, 'banished')}</span>
                <span class="pile-count">${oppPl.banished.length}</span>
              </div>
            </div>
            <div class="flank-half">
              <div class="pile-slot gy-pile" data-zone-view="my_gy" title="${t(ui.lang, 'myGy')}" style="max-height:46%">
                ${myTopGy ? renderCardImage(myTopGy.cardId) : ''}
                <span class="pile-label">${t(ui.lang, 'gy')}</span>
                <span class="pile-count">${myPl.gy.length}</span>
              </div>
              <div class="pile-slot deck-pile" title="${t(ui.lang, 'deck')}" style="max-height:46%">
                ${myPl.deckCount > 0 ? renderCardBackImage() : ''}
                <span class="pile-label">${t(ui.lang, 'deck')}</span>
                <span class="pile-count">${myPl.deckCount}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Player LP Plate + Master Duel Fanned Hand -->
      <div class="md-bottom-cluster">
        <div class="md-hud-row" style="padding-bottom:0">
          <div class="lp-plate">
            <div class="lp-crest">04</div>
            <div class="lp-meta">
              <div class="lp-header-line">
                <span class="lp-label">${myLabel}</span>
                <span class="lp-value ${myPl.lp <= 2000 ? 'danger' : ''}">${myPl.lp}</span>
              </div>
              <div class="lp-bar-bg"><div class="lp-bar-fill ${myPl.lp <= 2000 ? 'danger' : ''}" style="width:${Math.min(100, (myPl.lp / 8000) * 100)}%"></div></div>
            </div>
          </div>

          <div style="display:flex;gap:5px;align-items:center">
            <div class="mobile-piles">
              <span class="mobile-pile-chip">${t(ui.lang, 'deck')}<span>${myPl.deckCount}</span></span>
              <button class="mobile-pile-chip" data-zone-view="my_gy">${t(ui.lang, 'gy')}<span>${myPl.gy.length}</span></button>
              <button class="mobile-pile-chip ban" data-zone-view="my_ban">${t(ui.lang, 'banished')}<span>${myPl.banished.length}</span></button>
            </div>
            ${v.winner === null ? `<button class="icon-btn" id="btnSurrender" title="${t(ui.lang, 'surrender')}">🏳️</button>` : ''}
          </div>
        </div>

        <div class="md-hand-dock">
          ${myPl.hand.map((c) => {
            const isAct = actionableUids.has(c.uid);
            const isTgt = targetableUids.has(c.uid);
            const isSel = ui.selectedCardUid === c.uid;
            return `<div class="hand-card ${isAct || isTgt ? 'actionable' : ''} ${isSel ? 'selected' : ''}"
              data-card-uid="${c.uid}" data-hover-id="${c.cardId}">
              ${renderCardImage(c.cardId, cardName(c.cardId))}
            </div>`;
          }).join('')}
          ${myPl.hand.length === 0 ? `<div style="margin:auto;color:var(--text-dim);font-size:12px">${t(ui.lang, 'emptyZone')}</div>` : ''}
        </div>
      </div>

      ${renderFloatingCommandBar()}
      ${v.winner !== null ? renderGameOverOverlay(v) : ''}
    </div>
  </div>`;
}

function renderFieldSlot(card, isOppSide, isStZone, actionableUids, targetableUids) {
  const slotCls = `md-slot ${isOppSide ? 'opp-side' : ''} ${isStZone ? 'st-zone' : ''}`;
  if (!card) return `<div class="${slotCls}"></div>`;

  const isTarget = targetableUids.has(card.uid);
  const isAct = !isTarget && actionableUids.has(card.uid);
  const isSel = ui.selectedCardUid === card.uid;
  const isDef = !isStZone && card.pos === 'DEF';

  // Opponent face-down card
  if (card.hidden) {
    return `<div class="${slotCls}">
      <div class="field-card ${isDef ? 'def-pos' : ''} ${isTarget ? 'targetable' : ''}" data-card-uid="${card.uid}">
        <div class="field-card-visual">${renderCardBackImage()}</div>
      </div>
    </div>`;
  }

  const def = CARDS[card.cardId];
  const isOwnFaceDown = !card.faceUp;
  const atk = card.effectiveAtk ?? def.atk;
  const df = card.effectiveDef ?? def.def;
  const isBoosted = def.kind === 'monster' && atk > def.atk;
  const isNerfed = def.kind === 'monster' && atk < def.atk;

  return `<div class="${slotCls}">
    <div class="field-card ${isDef ? 'def-pos' : ''} ${isAct ? 'actionable' : ''} ${isTarget ? 'targetable' : ''} ${isSel ? 'selected' : ''}"
      data-card-uid="${card.uid}" data-hover-id="${card.cardId}">
      <div class="field-card-visual">
        ${isOwnFaceDown ? renderCardBackImage() : renderCardImage(card.cardId, cardName(card.cardId))}
      </div>
      ${isOwnFaceDown ? `<span class="md-own-set-tag">${escapeHtml(cardName(card.cardId, true))}</span>` : ''}
      ${!isOwnFaceDown && def.kind === 'monster' ? `
        <span class="md-stat-pill ${isDef ? 'def-mode' : ''} ${isBoosted ? 'boosted' : ''} ${isNerfed ? 'nerfed' : ''}">
          ${isDef ? `${df}` : `${atk}`}
        </span>` : ''}
      ${card.counters > 0 ? `<span class="md-badge-float">✦${card.counters}</span>` : ''}
      ${card.cardId === 'swords' && card.swordsTurnsLeft > 0 ? `<span class="md-badge-float">⏳${card.swordsTurnsLeft}</span>` : ''}
    </div>
  </div>`;
}

function renderFloatingCommandBar() {
  const v = ui.view;
  if (!v || v.winner !== null) return '';

  if (v.pending && v.pending.player === ui.myPlayer) {
    return renderPendingPrompt(v.pending);
  }

  if (ui.selectedCardUid) {
    const acts = v.legalActions.filter((a) => a.cardUid === ui.selectedCardUid);
    const card = findCardInView(v, ui.selectedCardUid);
    if (!card) return '';
    const title = card.hidden ? '???' : cardName(card.cardId);
    return `<div class="md-command-bar">
      <div class="md-command-head">
        <div class="md-command-title">${escapeHtml(title)}</div>
        <div style="display:flex;gap:5px">
          ${!card.hidden ? `<button class="btn sm" data-inspect="${card.cardId}">🔍</button>` : ''}
          <button class="btn sm" id="btnCancelSel">✕</button>
        </div>
      </div>
      <div class="md-command-btns">
        ${acts.map((a) => `<button class="btn ${a.type === 'declare_attack' || a.type === 'special_summon_bls' ? 'gold' : 'cyan'} sm" data-card-action='${JSON.stringify(a)}'>${labelForAction(a, card)}</button>`).join('')}
        ${acts.length === 0 ? `<span class="md-command-sub">${card.hidden ? '' : escapeHtml(CARDS[card.cardId].tip[ui.lang])}</span>` : ''}
      </div>
    </div>`;
  }

  return '';
}

function labelForAction(a, card) {
  switch (a.type) {
    case 'normal_summon': return `⚔️ ${t(ui.lang, 'normalSummon')}`;
    case 'set_monster': return `🛡️ ${t(ui.lang, 'setMonster')}`;
    case 'tribute_summon': return `👑 ${t(ui.lang, 'tributeSummon')}`;
    case 'tribute_set': return `👑 ${t(ui.lang, 'tributeSet')}`;
    case 'special_summon_bls': return `✨ ${t(ui.lang, 'specialSummon')}`;
    case 'flip_summon': return `🔄 ${t(ui.lang, 'flipSummon')}`;
    case 'change_pos': return card.pos === 'ATK' ? `🛡️ ${t(ui.lang, 'toDefense')}` : `⚔️ ${t(ui.lang, 'toAttack')}`;
    case 'activate_spell': return `✨ ${t(ui.lang, 'activateSpell')}`;
    case 'set_st': return `🔒 ${t(ui.lang, 'setSpellTrap')}`;
    case 'activate_trap_free':
    case 'activate_bp_st':
    case 'activate_ignition': return `⚡ ${t(ui.lang, 'activate')}`;
    case 'declare_attack': return `⚔️ ${t(ui.lang, 'attack')}`;
    default: return a.type;
  }
}

function renderPendingPrompt(p) {
  const v = ui.view;
  const me = ui.myPlayer;
  const myPl = v.players[me];
  const oppPl = v.players[opp(me)];

  if (p.type === 'summon_priority') {
    return `<div class="md-command-bar">
      <div class="md-command-title">⚡ ${t(ui.lang, 'priorityBadge')}</div>
      <div class="md-command-sub">${t(ui.lang, 'promptPriority', { card: cardName(p.cardId) })}</div>
      <div class="md-command-btns">
        <button class="btn gold" data-pend='{"yes":true}'>⚡ ${t(ui.lang, 'yes')}</button>
        <button class="btn" data-pend='{"yes":false}'>${t(ui.lang, 'pass')}</button>
      </div>
    </div>`;
  }

  if (['exarion_pierce', 'lily_boost', 'ddwl_banish', 'serpent_return'].includes(p.type)) {
    const keyMap = {
      exarion_pierce: 'promptExarion',
      lily_boost: 'promptLily',
      ddwl_banish: 'promptDdwl',
      serpent_return: 'promptSerpent',
    };
    return `<div class="md-command-bar">
      <div class="md-command-title">⚡ ${t(ui.lang, keyMap[p.type])}</div>
      <div class="md-command-btns">
        <button class="btn gold" data-pend='{"yes":true}'>${t(ui.lang, 'yes')}</button>
        <button class="btn" data-pend='{"yes":false}'>${t(ui.lang, 'no')}</button>
      </div>
    </div>`;
  }

  if (p.type === 'don_choice') {
    return `<div class="md-command-bar">
      <div class="md-command-title">${t(ui.lang, 'promptDon')}</div>
      <div class="md-command-btns">
        <button class="btn gold sm" data-pend='{"choice":"discard"}'>${t(ui.lang, 'donOptDiscard')}</button>
        <button class="btn cyan sm" data-pend='{"choice":"mill"}'>${t(ui.lang, 'donOptMill')}</button>
      </div>
    </div>`;
  }

  if (p.type === 'select_tiv_race') {
    return `<div class="md-command-bar">
      <div class="md-command-title">${t(ui.lang, 'promptTivRace')}</div>
      <div class="md-command-btns">
        ${p.races.map((r) => `<button class="btn gold sm" data-pend='${JSON.stringify({ race: r })}'>${RACES[r]?.[ui.lang] || r}</button>`).join('')}
      </div>
    </div>`;
  }

  if (['response_window', 'select_tribute', 'select_target_monster', 'select_target_st', 'select_attack_target', 'select_attack_target_replay', 'select_discard', 'hand_limit_discard'].includes(p.type)) {
    let title = '';
    if (p.type === 'response_window') title = t(ui.lang, 'promptResponse', { event: p.timing.toUpperCase() });
    else if (p.type === 'select_tribute') title = t(ui.lang, 'promptTribute', { card: cardName(findCardInView(v, p.cardUid)?.cardId) });
    else if (p.type === 'select_target_monster') title = t(ui.lang, 'promptTargetMonster', { card: cardName(p.sourceCardId) });
    else if (p.type === 'select_target_st') title = t(ui.lang, 'promptTargetST', { card: cardName(p.sourceCardId) });
    else if (p.type === 'select_attack_target' || p.type === 'select_attack_target_replay') title = t(ui.lang, 'promptAttackTarget', { card: cardName(findCardInView(v, p.attackerUid)?.cardId) });
    else if (p.type === 'select_discard') title = t(ui.lang, 'promptDiscard', { card: cardName(p.sourceCardId) });
    else if (p.type === 'hand_limit_discard') title = t(ui.lang, 'promptHandLimit');

    // Dock response_window & player-board target prompts at TOP so player's S/T & Monsters stay 100% unobstructed!
    const topDock = ['response_window', 'select_tribute', 'select_discard', 'hand_limit_discard'].includes(p.type);
    return `<div class="md-command-bar ${topDock ? 'top-dock' : ''}">
      <div class="md-command-title">🎯 ${escapeHtml(title)}</div>
      <div class="md-command-btns">
        ${p.type === 'response_window' ? `<button class="btn" data-pend='{"pass":true}'>${t(ui.lang, 'pass')}</button>` : ''}
        ${['select_tribute', 'select_attack_target'].includes(p.type) ? `<button class="btn" data-pend='{"cancel":true}'>${t(ui.lang, 'cancel')}</button>` : ''}
      </div>
    </div>`;
  }

  // Modal Picker Prompts with Real Card Scans
  let modalTitle = '';
  let cards = [];
  let allowSkip = false;
  let pickedList = [];

  if (p.type === 'select_bls_cost') {
    modalTitle = t(ui.lang, 'promptBlsCost', { attr: ATTRIBUTES[p.attr]?.[ui.lang] || p.attr });
    cards = p.validUids.map((u) => myPl.gy.find((c) => c.uid === u)).filter(Boolean);
    allowSkip = true;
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

  return `<div class="modal-backdrop">
    <div class="modal-sheet">
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(modalTitle)}</h3>
        ${allowSkip ? `<button class="btn sm" data-pend='${p.type === 'select_bls_cost' ? '{"cancel":true}' : '{"pass":true}'}'>${t(ui.lang, 'pass')}</button>` : ''}
      </div>
      <div class="modal-body">
        <div class="picker-grid">
          ${cards.map((c) => {
            const isPicked = pickedList.includes(c.uid);
            return `<div class="picker-item ${isPicked ? 'picked' : ''}" data-pick-uid="${c.uid}" data-pick-mode="${p.type}" data-hover-id="${c.cardId}">
              ${isPicked ? '<div class="picker-check">✓</div>' : ''}
              ${renderCardImage(c.cardId, cardName(c.cardId))}
            </div>`;
          }).join('')}
        </div>
      </div>
      ${p.type === 'painful_pick5' ? `<button class="btn gold" id="btnConfirmPainful" ${ui.painfulPicked.length !== 5 ? 'disabled style="opacity:0.45"' : ''}>${t(ui.lang, 'confirm')} (${ui.painfulPicked.length}/5)</button>` : ''}
      ${p.type === 'kycoo_banish' ? `<button class="btn gold" id="btnConfirmKycoo">${t(ui.lang, 'confirm')} (${ui.kycooPicked.length}/2)</button>` : ''}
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
  return `<div class="modal-backdrop center">
    <div class="modal-sheet" style="text-align:center;max-width:390px">
      <div style="font-size:46px;line-height:1">${v.winner === 'draw' ? '⚖️' : v.winner === ui.myPlayer ? '🏆' : '💀'}</div>
      <h2 class="hero-title">${heading}</h2>
      <p class="hero-sub">${t(ui.lang, reasonKey)}</p>
      <div style="display:flex;gap:8px;justify-content:center;margin-top:6px">
        <button class="btn gold" id="btnRematch">🔄 ${t(ui.lang, 'rematch')}</button>
        <button class="btn" id="btnBackMenu">${t(ui.lang, 'backHome')}</button>
      </div>
    </div>
  </div>`;
}

function renderInspectModal(cardId) {
  const def = CARDS[cardId];
  if (!def) return '';
  let sub = '';
  if (def.kind === 'monster') {
    sub = `${ATTRIBUTES[def.attribute]?.[ui.lang]} · ${RACES[def.race]?.[ui.lang]} · ★${def.level} · ${t(ui.lang, 'atkLabel')} ${def.atk} / ${t(ui.lang, 'defLabel')} ${def.def}`;
  } else if (def.kind === 'spell') {
    sub = SPELL_SUBTYPES[def.subtype]?.[ui.lang];
  } else {
    sub = TRAP_SUBTYPES[def.subtype]?.[ui.lang];
  }

  return `<div class="modal-backdrop center" data-close-modal="inspect">
    <div class="modal-sheet" onclick="event.stopPropagation()">
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(def.name[ui.lang])}</h3>
        <button class="icon-btn" data-close-modal="inspect">✕</button>
      </div>
      <div class="modal-body">
        <div class="inspect-card-head">
          <div class="inspect-art">${renderCardImage(cardId, def.name[ui.lang])}</div>
          <div class="inspect-meta">
            <div class="inspect-name">${escapeHtml(def.name[ui.lang])}</div>
            <div class="inspect-sub">${escapeHtml(sub)}</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:8px">
              ${def.count > 0 ? `<span class="badge">×${def.count}</span>` : ''}
              ${def.preErrata ? `<span class="badge red">${t(ui.lang, 'preErrataBadge')}</span>` : ''}
              ${def.isFlip ? `<span class="badge cyan">${t(ui.lang, 'flipBadge')}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="inspect-text">${escapeHtml(def.text[ui.lang])}</div>
        <div class="inspect-tip">💡 ${escapeHtml(def.tip[ui.lang])}</div>
      </div>
    </div>
  </div>`;
}

function renderZoneModal() {
  const zm = ui.zoneModal;
  return `<div class="modal-backdrop" data-close-modal="zone">
    <div class="modal-sheet" onclick="event.stopPropagation()">
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(zm.title)} (${zm.cards.length})</h3>
        <button class="icon-btn" data-close-modal="zone">✕</button>
      </div>
      <div class="modal-body">
        ${zm.cards.length === 0 ? `<p style="color:var(--text-dim);text-align:center">${t(ui.lang, 'emptyZone')}</p>` : `
          <div class="picker-grid">
            ${zm.cards.slice().reverse().map((c) => `<div class="picker-item" data-inspect="${c.cardId}">${renderCardImage(c.cardId, cardName(c.cardId))}</div>`).join('')}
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
        <h3 class="modal-title">📜 ${t(ui.lang, 'duelLog')}</h3>
        <button class="icon-btn" data-close-modal="log">✕</button>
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
    <div class="modal-sheet" style="height:84dvh" onclick="event.stopPropagation()">
      <div class="modal-header">
        <h3 class="modal-title">📖 ${t(ui.lang, 'menuRules')}</h3>
        <button class="icon-btn" data-close-modal="guide">✕</button>
      </div>
      <div class="tabs">
        <button class="tab-btn ${ui.guideTab === 'rules' ? 'active' : ''}" data-guide-tab="rules">${t(ui.lang, 'guideTabRules')}</button>
        <button class="tab-btn ${ui.guideTab === 'deck' ? 'active' : ''}" data-guide-tab="deck">${t(ui.lang, 'guideTabDeck')}</button>
        <button class="tab-btn ${ui.guideTab === 'diff' ? 'active' : ''}" data-guide-tab="diff">${t(ui.lang, 'guideTabDiff')}</button>
      </div>
      <div class="modal-body">
        ${ui.guideTab === 'rules' ? t(ui.lang, 'guideRulesHtml') + `<p style="font-size:11px;color:var(--text-dim)">${t(ui.lang, 'guideSource')}</p>` : ''}
        ${ui.guideTab === 'diff' ? t(ui.lang, 'guideDiffHtml') : ''}
        ${ui.guideTab === 'deck' ? `
          <div class="badge cyan" style="align-self:flex-start">${t(ui.lang, 'statsSummary')}</div>
          ${deckList.map((c) => `<div class="codex-row" data-inspect="${c.id}">
            <div class="codex-thumb">${renderCardImage(c.id, c.name[ui.lang])}</div>
            <div style="flex:1;min-width:0">
              <div style="font-weight:800;font-size:13px">${escapeHtml(c.name[ui.lang])} <span style="color:var(--gold)">×${c.count}</span></div>
              <div style="font-size:11px;color:var(--text-dim)">${c.kind === 'monster' ? `${ATTRIBUTES[c.attribute][ui.lang]} · ★${c.level} · ${c.atk}/${c.def}` : (c.kind === 'spell' ? SPELL_SUBTYPES[c.subtype][ui.lang] : TRAP_SUBTYPES[c.subtype][ui.lang])} ${c.preErrata ? '· ⚡' + t(ui.lang, 'preErrataBadge') : ''}</div>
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
        <h3 class="modal-title">📱 ${t(ui.lang, 'mobileAccessTitle')}</h3>
        <button class="icon-btn" data-close-modal="lan">✕</button>
      </div>
      <div class="modal-body">
        <p>${t(ui.lang, 'mobileAccessDesc')}</p>
        ${ui.lanUrls.map((u) => `<div style="background:rgba(0,0,0,0.45);padding:10px;border-radius:6px;border:1px solid var(--line-blue);font-family:monospace;font-size:13.5px;color:var(--cyan);word-break:break-all">${escapeHtml(u)}</div>`).join('')}
      </div>
    </div>
  </div>`;
}

function renderPrivacyOverlay() {
  const pName = t(ui.lang, ui.passPrivacyFor === 0 ? 'player1' : 'player2');
  return `<div class="privacy-overlay">
    <div style="font-size:48px">📱</div>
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
    case 'summon_priority_use': return `⚡ ${pTag}Priority: ${cn(e.cardId)}`;
    case 'attack_declare': return `⚔️ ${pTag}${cn(e.attacker)} → ${e.target === 'direct' ? 'LP' : e.target === 'facedown' ? 'Face-Down' : cn(e.target)}`;
    case 'battle_damage': return `💥 -${e.dmg} LP`;
    case 'ring_destroy': return `🔥 Ring: ${cn(e.target)} (-${e.dmg} BOTH)`;
    case 'fiber_jar_reset': return `🌀 Fiber Jar RESET!`;
    case 'negated_jinzo': return `🚫 Jinzo negated ${cn(e.cardId)}`;
    case 'banish_monster': return `🌌 Banished ${cn(e.target)}`;
    case 'destroy_monster': return `💥 Destroyed ${cn(e.target)}`;
    case 'mof_recover': return `✨ Recovered ${cn(e.cardId)}`;
    case 'rota_search': return `🔍 Searched ${cn(e.cardId)}`;
    case 'serpent_return': return `🐍 ${pTag}Sinister Serpent → Hand`;
    case 'reaper_self_destruct': return `💀 Spirit Reaper self-destructed!`;
    case 'game_over': return `🏆 Duel Ended (${e.winner})`;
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

// Fast desktop side-inspector update without full DOM re-render on hover!
function updateSideInspectorDom(cardId) {
  if (!cardId || !CARDS[cardId] || ui.hoveredCardId === cardId) return;
  ui.hoveredCardId = cardId;
  const el = document.getElementById('sideInspector');
  if (!el) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = renderSideInspector();
  el.replaceWith(tmp.firstElementChild);
}

// ==================== EVENT BINDING ====================

function bindEvents() {
  document.querySelectorAll('[data-lang]').forEach((el) => {
    el.onclick = () => setLang(el.dataset.lang);
  });

  const cycleLang = document.getElementById('btnCycleLang');
  if (cycleLang) {
    cycleLang.onclick = () => {
      const order = ['zh', 'en', 'ja'];
      setLang(order[(order.indexOf(ui.lang) + 1) % order.length]);
    };
  }

  const muteBtn = document.getElementById('btnToggleMute');
  if (muteBtn) {
    muteBtn.onclick = () => {
      sfx.muted = !sfx.muted;
      render();
    };
  }

  const soloBtn = document.getElementById('btnSoloAi');
  if (soloBtn) soloBtn.onclick = startSoloAi;

  const passBtn = document.getElementById('btnPassPlay');
  if (passBtn) passBtn.onclick = startPassPlay;

  const createBtn = document.getElementById('btnCreateRoom');
  if (createBtn) createBtn.onclick = createPvpRoom;

  const joinBtn = document.getElementById('btnJoinRoom');
  if (joinBtn) {
    joinBtn.onclick = () => {
      const inp = document.getElementById('roomCodeInput');
      joinPvpRoom(inp?.value);
    };
  }

  const guideBtn = document.getElementById('btnOpenGuide') || document.getElementById('btnOpenGuideDuel');
  if (guideBtn) guideBtn.onclick = () => { ui.showGuide = true; render(); };

  const lanBtn = document.getElementById('btnShowLan');
  if (lanBtn) lanBtn.onclick = () => { ui.showLanModal = true; render(); };

  const logBtn = document.getElementById('btnToggleLog');
  if (logBtn) logBtn.onclick = () => { ui.showLog = !ui.showLog; render(); };

  const backBtn = document.getElementById('btnBackMenu');
  if (backBtn) {
    backBtn.onclick = () => {
      stopTimers();
      ui.screen = 'menu';
      ui.localState = null;
      ui.view = null;
      ui.roomCode = '';
      ui.selectedCardUid = null;
      ui.passPrivacyFor = null;
      render();
    };
  }

  const copyInvite = document.getElementById('btnCopyInvite');
  if (copyInvite) {
    copyInvite.onclick = async () => {
      const url = `${location.origin}/?room=${ui.roomCode}`;
      try { await navigator.clipboard.writeText(url); } catch {}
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

  document.querySelectorAll('[data-open-act]').forEach((el) => {
    el.onclick = () => dispatchAction({ type: el.dataset.openAct });
  });

  document.querySelectorAll('[data-card-action]').forEach((el) => {
    el.onclick = () => dispatchAction(JSON.parse(el.dataset.cardAction));
  });

  document.querySelectorAll('[data-pend]').forEach((el) => {
    el.onclick = () => dispatchAction(JSON.parse(el.dataset.pend));
  });

  // Desktop hover preview in persistent left Master Duel inspector
  document.querySelectorAll('[data-hover-id]').forEach((el) => {
    el.onmouseenter = () => updateSideInspectorDom(el.dataset.hoverId);
  });

  // Field & Hand cards
  document.querySelectorAll('[data-card-uid]').forEach((el) => {
    el.onclick = () => {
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

  // Picker items
  document.querySelectorAll('[data-pick-uid]').forEach((el) => {
    el.onclick = () => {
      const uid = el.dataset.pickUid;
      const mode = el.dataset.pickMode;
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
        dispatchAction({ cardUid: uid });
      }
    };
  });

  const confirmPainful = document.getElementById('btnConfirmPainful');
  if (confirmPainful) {
    confirmPainful.onclick = () => {
      if (ui.painfulPicked.length === 5) dispatchAction({ cardUids: [...ui.painfulPicked] });
    };
  }

  const confirmKycoo = document.getElementById('btnConfirmKycoo');
  if (confirmKycoo) {
    confirmKycoo.onclick = () => dispatchAction({ cardUids: [...ui.kycooPicked] });
  }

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

  document.querySelectorAll('[data-guide-tab]').forEach((el) => {
    el.onclick = () => {
      ui.guideTab = el.dataset.guideTab;
      render();
    };
  });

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
  await fetchLanInfo();
  render();
  const params = new URLSearchParams(location.search);
  const autoRoom = params.get('room');
  if (autoRoom && autoRoom.length === 4) {
    joinPvpRoom(autoRoom);
  }
})();
