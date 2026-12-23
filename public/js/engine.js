// Yu-Gi-Oh! 04 Format (2004 New Expert Rules) Complete Duel Engine
// Pure JSON-serializable state machine — runs identically in browser, Node.js, and Cloudflare Workers.

import { CARDS, buildStandard04Deck } from './cards.js';

export const PHASES = ['DP', 'SP', 'MP1', 'BP', 'MP2', 'EP'];

function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function createDuelState(options = {}) {
  const seedRng = options.rng || Math.random;
  let uidCounter = 1;
  const makeCard = (cardId, owner) => ({
    uid: `c${uidCounter++}`,
    cardId,
    owner,
    controller: owner,
    zone: 'deck', // deck, hand, monster, st, gy, banished
    slot: -1,
    pos: 'ATK', // ATK, DEF
    faceUp: false,
    counters: 0,
    summonedTurn: -1,
    setTurn: -1,
    posChangedTurn: -1,
    attackedCount: 0,
    blsUsedBanishTurn: -1,
    blsExtraAttackAvailable: false,
    exarionPenaltyTurn: -1,
    properlySummoned: false,
    tempControlUntilEP: false,
    linkedStUid: null, // for Premature Burial / Call of the Haunted / Snatch Steal
    linkedMonsterUid: null,
    swordsTurnsLeft: 0,
    isToken: false,
  });

  const p0Deck = shuffle(buildStandard04Deck(), seedRng).map((id) => makeCard(id, 0));
  const p1Deck = shuffle(buildStandard04Deck(), seedRng).map((id) => makeCard(id, 1));

  const state = {
    version: 1,
    uidCounter,
    turn: 1,
    turnPlayer: options.firstPlayer ?? (seedRng() < 0.5 ? 0 : 1),
    phase: 'DP',
    winner: null, // null, 0, 1, 'draw'
    winReason: null, // 'lp', 'deckout', 'surrender'
    players: [
      {
        lp: 8000,
        deck: p0Deck,
        hand: [],
        monsters: [null, null, null, null, null],
        st: [null, null, null, null, null],
        gy: [],
        banished: [],
        normalSummonedThisTurn: false,
        summonedAnyThisTurn: false,
        scapegoatUsedThisTurn: false,
      },
      {
        lp: 8000,
        deck: p1Deck,
        hand: [],
        monsters: [null, null, null, null, null],
        st: [null, null, null, null, null],
        gy: [],
        banished: [],
        normalSummonedThisTurn: false,
        summonedAnyThisTurn: false,
        scapegoatUsedThisTurn: false,
      },
    ],
    // Chain & pending prompt state (all JSON serializable)
    chain: [],
    pending: null,
    continuation: null, // { type, ... } resumed after pending/chain completes
    battle: null, // active battle context
    log: [],
    lastEvent: null, // visual animation hint for UI
  };

  // Opening 5-card hands
  for (let i = 0; i < 5; i++) {
    drawCardInternal(state, 0, true);
    drawCardInternal(state, 1, true);
  }

  addLog(state, 'duel_start', { firstPlayer: state.turnPlayer });
  // 2004 New Expert Rules: Turn 1 player DRAWS on Turn 1!
  startTurn(state);
  return state;
}

// ==================== HELPERS ====================

export function getCardDef(cardOrId) {
  const id = typeof cardOrId === 'string' ? cardOrId : cardOrId?.cardId;
  return CARDS[id] || null;
}

export function opp(p) {
  return p === 0 ? 1 : 0;
}

export function addLog(state, type, data = {}) {
  state.log.push({ id: state.log.length + 1, turn: state.turn, phase: state.phase, type, ...data });
  if (state.log.length > 160) state.log.shift();
}

export function setLastEvent(state, type, data = {}) {
  state.lastEvent = { seq: (state.lastEvent?.seq || 0) + 1, type, ...data };
}

export function isJinzoActive(state) {
  for (let p = 0; p < 2; p++) {
    for (const m of state.players[p].monsters) {
      if (m && m.faceUp && m.cardId === 'jinzo') return true;
    }
  }
  return false;
}

export function isKycooActiveFor(state, player) {
  // Returns true if OPPONENT controls face-up Kycoo (blocks `player` from banishing from GY)
  const o = opp(player);
  return state.players[o].monsters.some((m) => m && m.faceUp && m.cardId === 'kycoo');
}

export function isSwordsBlocking(state, attackerPlayer) {
  // Returns true if opponent has face-up Swords of Revealing Light
  const o = opp(attackerPlayer);
  return state.players[o].st.some((s) => s && s.faceUp && s.cardId === 'swords');
}

export function getEffectiveAtk(state, m) {
  if (!m) return 0;
  const def = getCardDef(m);
  let atk = def.atk || 0;
  if (m.cardId === 'breaker') {
    atk += (m.counters || 0) * 300;
  }
  if (m.cardId === 'blade_knight' && m.faceUp) {
    if (state.players[m.controller].hand.length <= 1) atk += 400;
  }
  if (m.cardId === 'exarion' && m.exarionPenaltyTurn === state.turn) {
    atk = Math.max(0, atk - 400);
  }
  if (state.battle && state.battle.lilyBoostUid === m.uid) {
    atk += 3000;
  }
  return atk;
}

export function getEffectiveDef(state, m) {
  if (!m) return 0;
  return getCardDef(m).def || 0;
}

export function resolveSlot(arr, preferredSlot) {
  if (Number.isInteger(preferredSlot) && preferredSlot >= 0 && preferredSlot < arr.length && arr[preferredSlot] === null) {
    return preferredSlot;
  }
  return arr.findIndex((x) => x === null);
}

export function findEmptySlot(arr) {
  return arr.findIndex((x) => x === null);
}

export function countEmptySlots(arr) {
  return arr.filter((x) => x === null).length;
}

export function findCardOnField(state, uid) {
  for (let p = 0; p < 2; p++) {
    for (let i = 0; i < 5; i++) {
      const m = state.players[p].monsters[i];
      if (m && m.uid === uid) return { card: m, player: p, zone: 'monster', slot: i };
      const s = state.players[p].st[i];
      if (s && s.uid === uid) return { card: s, player: p, zone: 'st', slot: i };
    }
  }
  return null;
}

export function findCardAnywhere(state, uid) {
  const onField = findCardOnField(state, uid);
  if (onField) return onField;
  for (let p = 0; p < 2; p++) {
    for (const z of ['hand', 'gy', 'banished', 'deck']) {
      const idx = state.players[p][z].findIndex((c) => c.uid === uid);
      if (idx !== -1) return { card: state.players[p][z][idx], player: p, zone: z, slot: idx };
    }
  }
  return null;
}

function removeCardFromCurrentZone(state, card) {
  const loc = findCardAnywhere(state, card.uid);
  if (!loc) return;
  if (loc.zone === 'monster') {
    state.players[loc.player].monsters[loc.slot] = null;
  } else if (loc.zone === 'st') {
    state.players[loc.player].st[loc.slot] = null;
  } else {
    state.players[loc.player][loc.zone].splice(loc.slot, 1);
  }
}

function resetFieldFlags(card) {
  card.controller = card.owner;
  card.slot = -1;
  card.pos = 'ATK';
  card.faceUp = false;
  card.counters = 0;
  card.attackedCount = 0;
  card.blsExtraAttackAvailable = false;
  card.tempControlUntilEP = false;
  card.linkedStUid = null;
  card.linkedMonsterUid = null;
  card.swordsTurnsLeft = 0;
}

export function sendToGY(state, card, reason = 'effect') {
  if (!card) return;
  const wasMonster = card.zone === 'monster';
  const wasSt = card.zone === 'st';
  const linkedStUid = card.linkedStUid;
  const linkedMonsterUid = card.linkedMonsterUid;
  const cardId = card.cardId;

  removeCardFromCurrentZone(state, card);

  if (card.isToken) {
    // Tokens vanish when leaving field
    return;
  }

  resetFieldFlags(card);
  card.zone = 'gy';
  state.players[card.owner].gy.push(card);

  // Clean up equip/continuous links
  if (wasMonster && linkedStUid) {
    const stLoc = findCardOnField(state, linkedStUid);
    if (stLoc) {
      const stCard = stLoc.card;
      stCard.linkedMonsterUid = null;
      if (stCard.cardId === 'premature_burial' || stCard.cardId === 'snatch_steal') {
        sendToGY(state, stCard, 'equip_lost');
      } else if (stCard.cardId === 'call_of_haunted' && (reason === 'battle' || reason === 'destroy')) {
        // Call of the Haunted is destroyed when revived monster is destroyed
        sendToGY(state, stCard, 'destroy');
      }
    }
  }
  if (wasSt && linkedMonsterUid) {
    const mLoc = findCardOnField(state, linkedMonsterUid);
    if (mLoc) {
      const m = mLoc.card;
      m.linkedStUid = null;
      if (cardId === 'premature_burial' && reason === 'destroy') {
        sendToGY(state, m, 'destroy');
      } else if (cardId === 'call_of_haunted') {
        // 04 Ruling: If Jinzo was revived by Call, Jinzo negates Call so Call leaving field does NOT destroy Jinzo!
        if (!(m.cardId === 'jinzo' && m.faceUp)) {
          sendToGY(state, m, 'destroy');
        }
      } else if (cardId === 'snatch_steal') {
        returnControlToOwner(state, m);
      }
    }
  }
}

export function banishCard(state, card) {
  if (!card) return;
  const wasMonster = card.zone === 'monster';
  const linkedStUid = card.linkedStUid;
  removeCardFromCurrentZone(state, card);
  if (card.isToken) return;
  resetFieldFlags(card);
  card.zone = 'banished';
  state.players[card.owner].banished.push(card);

  if (wasMonster && linkedStUid) {
    const stLoc = findCardOnField(state, linkedStUid);
    if (stLoc && (stLoc.card.cardId === 'premature_burial' || stLoc.card.cardId === 'snatch_steal')) {
      stLoc.card.linkedMonsterUid = null;
      sendToGY(state, stLoc.card, 'equip_lost');
    }
  }
}

export function returnToHand(state, card) {
  if (!card) return;
  const wasMonster = card.zone === 'monster';
  const linkedStUid = card.linkedStUid;
  removeCardFromCurrentZone(state, card);
  if (card.isToken) return;
  resetFieldFlags(card);
  card.zone = 'hand';
  state.players[card.owner].hand.push(card);

  if (wasMonster && linkedStUid) {
    const stLoc = findCardOnField(state, linkedStUid);
    if (stLoc && (stLoc.card.cardId === 'premature_burial' || stLoc.card.cardId === 'snatch_steal')) {
      stLoc.card.linkedMonsterUid = null;
      sendToGY(state, stLoc.card, 'equip_lost');
    }
  }
}

function returnControlToOwner(state, monster) {
  if (!monster || monster.zone !== 'monster') return;
  if (monster.controller === monster.owner) return;
  const curSlot = monster.slot;
  state.players[monster.controller].monsters[curSlot] = null;
  const targetSlot = findEmptySlot(state.players[monster.owner].monsters);
  if (targetSlot === -1) {
    // No empty zone: destroyed
    monster.controller = monster.owner;
    monster.slot = -1;
    monster.zone = 'gy';
    resetFieldFlags(monster);
    state.players[monster.owner].gy.push(monster);
    addLog(state, 'control_destroy', { cardId: monster.cardId, player: monster.owner });
  } else {
    monster.controller = monster.owner;
    monster.slot = targetSlot;
    monster.tempControlUntilEP = false;
    state.players[monster.owner].monsters[targetSlot] = monster;
    addLog(state, 'control_return', { cardId: monster.cardId, player: monster.owner });
  }
}

function takeControl(state, monster, newController, temporary = false) {
  if (!monster || monster.zone !== 'monster') return false;
  if (monster.controller === newController) return true;
  const empty = findEmptySlot(state.players[newController].monsters);
  if (empty === -1) return false;
  state.players[monster.controller].monsters[monster.slot] = null;
  monster.controller = newController;
  monster.slot = empty;
  monster.tempControlUntilEP = temporary;
  state.players[newController].monsters[empty] = monster;
  return true;
}

export function changeLP(state, player, delta, simultaneousOtherDelta = null) {
  if (simultaneousOtherDelta !== null) {
    state.players[player].lp = Math.max(0, state.players[player].lp + delta);
    state.players[opp(player)].lp = Math.max(0, state.players[opp(player)].lp + simultaneousOtherDelta);
    setLastEvent(state, 'lp_both', { p0Delta: player === 0 ? delta : simultaneousOtherDelta, p1Delta: player === 1 ? delta : simultaneousOtherDelta });
  } else {
    state.players[player].lp = Math.max(0, state.players[player].lp + delta);
    setLastEvent(state, 'lp', { player, delta });
  }
  checkWinCondition(state);
}

export function checkWinCondition(state) {
  if (state.winner !== null) return true;
  const lp0 = state.players[0].lp;
  const lp1 = state.players[1].lp;
  if (lp0 <= 0 && lp1 <= 0) {
    state.winner = 'draw';
    state.winReason = 'lp';
    state.pending = null;
    state.continuation = null;
    addLog(state, 'game_over', { winner: 'draw', reason: 'lp' });
    return true;
  }
  if (lp0 <= 0) {
    state.winner = 1;
    state.winReason = 'lp';
    state.pending = null;
    state.continuation = null;
    addLog(state, 'game_over', { winner: 1, reason: 'lp' });
    return true;
  }
  if (lp1 <= 0) {
    state.winner = 0;
    state.winReason = 'lp';
    state.pending = null;
    state.continuation = null;
    addLog(state, 'game_over', { winner: 0, reason: 'lp' });
    return true;
  }
  return false;
}

function drawCardInternal(state, player, silent = false) {
  const pl = state.players[player];
  if (pl.deck.length === 0) {
    state.winner = opp(player);
    state.winReason = 'deckout';
    state.pending = null;
    state.continuation = null;
    addLog(state, 'game_over', { winner: opp(player), reason: 'deckout' });
    return null;
  }
  const card = pl.deck.pop();
  card.zone = 'hand';
  card.controller = player;
  pl.hand.push(card);
  if (!silent) {
    addLog(state, 'draw', { player });
    setLastEvent(state, 'draw', { player });
  }
  return card;
}

// ==================== TURN & PHASE FLOW ====================

function startTurn(state) {
  if (state.winner !== null) return;
  const tp = state.turnPlayer;
  const pl = state.players[tp];
  pl.normalSummonedThisTurn = false;
  pl.summonedAnyThisTurn = false;
  pl.scapegoatUsedThisTurn = false;
  for (let side = 0; side < 2; side++) {
    for (const m of state.players[side].monsters) {
      if (m) {
        m.attackedCount = 0;
        m.blsExtraAttackAvailable = false;
      }
    }
  }
  state.phase = 'DP';
  addLog(state, 'turn_start', { turn: state.turn, player: tp });

  // 2004 New Expert Rules: Turn 1 player ALSO draws!
  const drawn = drawCardInternal(state, tp);
  if (!drawn || state.winner !== null) return;

  enterStandbyPhase(state);
}

function enterStandbyPhase(state) {
  state.phase = 'SP';
  const tp = state.turnPlayer;
  const o = opp(tp);

  // Snatch Steal: opponent's Standby Phase -> they gain 1000 LP
  const oppSnatch = state.players[o].st.find((s) => s && s.faceUp && s.cardId === 'snatch_steal');
  if (oppSnatch) {
    changeLP(state, tp, 1000);
    addLog(state, 'snatch_heal', { player: tp, amount: 1000 });
  }

  // Sinister Serpent (2004 Pre-Errata!): During your Standby Phase, if in GY -> optional return to hand
  const serpent = state.players[tp].gy.find((c) => c.cardId === 'serpent');
  if (serpent) {
    state.pending = {
      type: 'serpent_return',
      player: tp,
      cardUid: serpent.uid,
    };
    return;
  }

  state.phase = 'MP1';
}

function enterEndPhase(state) {
  state.phase = 'EP';
  const tp = state.turnPlayer;
  const o = opp(tp);

  // Return Change of Heart monsters
  for (let p = 0; p < 2; p++) {
    for (const m of [...state.players[p].monsters]) {
      if (m && m.tempControlUntilEP) {
        returnControlToOwner(state, m);
      }
    }
  }

  // Swords of Revealing Light countdown (counts opponent's End Phases)
  for (const s of [...state.players[o].st]) {
    if (s && s.faceUp && s.cardId === 'swords') {
      s.swordsTurnsLeft = Math.max(0, (s.swordsTurnsLeft || 1) - 1);
      if (s.swordsTurnsLeft <= 0) {
        sendToGY(state, s, 'destroy');
        addLog(state, 'swords_expire', { player: o });
      }
    }
  }

  // Hand size limit (6 cards)
  if (state.players[tp].hand.length > 6) {
    state.pending = {
      type: 'hand_limit_discard',
      player: tp,
      excess: state.players[tp].hand.length - 6,
      validUids: state.players[tp].hand.map((c) => c.uid),
    };
    return;
  }

  finishEndPhase(state);
}

function finishEndPhase(state) {
  if (state.winner !== null) return;
  state.turn += 1;
  state.turnPlayer = opp(state.turnPlayer);
  startTurn(state);
}

// ==================== CHECK ACTIVATABLE CARDS ====================

export function canSummonBLS(state, player) {
  const pl = state.players[player];
  if (pl.scapegoatUsedThisTurn) return false;
  if (findEmptySlot(pl.monsters) === -1) return false;
  if (isKycooActiveFor(state, player)) return false;
  const hasLight = pl.gy.some((c) => getCardDef(c).kind === 'monster' && getCardDef(c).attribute === 'LIGHT');
  const hasDark = pl.gy.some((c) => getCardDef(c).kind === 'monster' && getCardDef(c).attribute === 'DARK');
  return hasLight && hasDark;
}

export function getTributableMonsters(state, player) {
  // Sheep Tokens CANNOT be tributed for a Tribute Summon
  return state.players[player].monsters.filter((m) => m && !m.isToken);
}

export function getValidReviveTargets(state, player) {
  const pl = state.players[player];
  return pl.gy.filter((c) => {
    const def = getCardDef(c);
    if (def.kind !== 'monster') return false;
    if (def.specialOnly && !c.properlySummoned) return false;
    return true;
  });
}

export function canActivateSpellFromHand(state, player, card) {
  const def = getCardDef(card);
  if (def.kind !== 'spell') return false;
  const pl = state.players[player];
  const o = opp(player);
  const op = state.players[o];
  const hasStSpace = findEmptySlot(pl.st) !== -1;
  if (!hasStSpace) return false;

  return canActivateSpellEffect(state, player, card, true);
}

export function canActivateSpellEffect(state, player, card, fromHand = false) {
  const pl = state.players[player];
  const op = state.players[opp(player)];
  const id = card.cardId;

  if (id === 'pot_of_greed') return pl.deck.length >= 2;
  if (id === 'heavy_storm') {
    const otherST = [...pl.st, ...op.st].filter((s) => s && s.uid !== card.uid);
    return otherST.length > 0;
  }
  if (id === 'rota') {
    return pl.deck.some((c) => {
      const d = getCardDef(c);
      return d.kind === 'monster' && d.race === 'Warrior' && d.level <= 4;
    });
  }
  if (id === 'forceful_sentry') return op.hand.length > 0;
  if (id === 'confiscation') return pl.lp > 1000 && op.hand.length > 0;
  if (id === 'change_of_heart') {
    return findEmptySlot(pl.monsters) !== -1 && op.monsters.some((m) => m !== null);
  }
  if (id === 'snatch_steal') {
    return findEmptySlot(pl.monsters) !== -1 && op.monsters.some((m) => m && m.faceUp);
  }
  if (id === 'lightning_vortex') {
    const otherHand = pl.hand.filter((c) => c.uid !== card.uid);
    return otherHand.length > 0 && op.monsters.some((m) => m && m.faceUp);
  }
  if (id === 'nobleman') {
    return [...pl.monsters, ...op.monsters].some((m) => m && !m.faceUp);
  }
  if (id === 'swords') return true;
  if (id === 'painful_choice') return pl.deck.length >= 5;
  if (id === 'mst') {
    return [...pl.st, ...op.st].some((s) => s && s.uid !== card.uid);
  }
  if (id === 'scapegoat') {
    if (pl.summonedAnyThisTurn) return false;
    return countEmptySlots(pl.monsters) >= 4;
  }
  if (id === 'premature_burial') {
    if (pl.scapegoatUsedThisTurn) return false;
    if (pl.lp <= 800) return false;
    if (findEmptySlot(pl.monsters) === -1) return false;
    return getValidReviveTargets(state, player).length > 0;
  }
  return false;
}

export function canActivateIgnition(state, player, m) {
  if (!m || !m.faceUp || m.controller !== player) return false;
  const pl = state.players[player];
  const op = state.players[opp(player)];
  if (m.cardId === 'exiled_force') {
    const others = [...pl.monsters, ...op.monsters].filter((x) => x && x.uid !== m.uid);
    return others.length > 0;
  }
  if (m.cardId === 'tiv') {
    const hasFaceUp = [...pl.monsters, ...op.monsters].some((x) => x && x.faceUp);
    return pl.hand.length > 0 && hasFaceUp;
  }
  if (m.cardId === 'bls') {
    if (m.blsUsedBanishTurn === state.turn || m.attackedCount > 0) return false;
    return [...pl.monsters, ...op.monsters].some((x) => x !== null);
  }
  if (m.cardId === 'breaker') {
    if ((m.counters || 0) < 1) return false;
    return [...pl.st, ...op.st].some((s) => s !== null);
  }
  return false;
}

export function getActivatableResponses(state, player, timing, context = {}) {
  // timing: 'summon', 'attack', 'chain', 'free'
  const pl = state.players[player];
  const op = state.players[opp(player)];
  const jinzo = isJinzoActive(state);
  const results = [];

  for (const s of pl.st) {
    if (!s || s.faceUp) continue;
    const def = getCardDef(s);
    // Cannot activate set Trap or Quick-Play Spell on the same turn it was set
    if (s.setTurn === state.turn) continue;
    if (def.kind === 'trap' && jinzo) continue;
    if (def.kind === 'spell' && def.subtype !== 'quick') continue;

    // Already in chain?
    if (state.chain.some((cl) => cl.cardUid === s.uid)) continue;

    const id = s.cardId;
    if (id === 'torrential') {
      if (timing === 'summon') results.push(s);
    } else if (id === 'bottomless') {
      if (timing === 'summon' && context.summonPlayer !== player) {
        const sm = findCardOnField(state, context.summonedUid)?.card;
        if (sm && sm.faceUp && getEffectiveAtk(state, sm) >= 1500) {
          results.push(s);
        }
      }
    } else if (id === 'sakuretsu') {
      if (timing === 'attack' && context.attackerPlayer !== player) {
        const atkM = findCardOnField(state, context.attackerUid)?.card;
        if (atkM) results.push(s);
      }
    } else if (id === 'ring') {
      // 2004 Pre-Errata Ring of Destruction: either turn, any face-up monster on either side!
      const hasFaceUp = [...pl.monsters, ...op.monsters].some((m) => m && m.faceUp);
      if (hasFaceUp) results.push(s);
    } else if (id === 'mst') {
      const targets = [...pl.st, ...op.st].filter((x) => x && x.uid !== s.uid && !state.chain.some((cl) => cl.cardUid === x.uid && getCardDef(x).subtype === 'normal'));
      if (targets.length > 0) results.push(s);
    } else if (id === 'dust_tornado') {
      const targets = op.st.filter((x) => x && !state.chain.some((cl) => cl.cardUid === x.uid && getCardDef(x).subtype === 'normal'));
      if (targets.length > 0) results.push(s);
    } else if (id === 'scapegoat') {
      if (!pl.summonedAnyThisTurn && countEmptySlots(pl.monsters) >= 4) {
        results.push(s);
      }
    } else if (id === 'call_of_haunted') {
      if (!pl.scapegoatUsedThisTurn && findEmptySlot(pl.monsters) !== -1 && getValidReviveTargets(state, player).length > 0) {
        results.push(s);
      }
    }
  }

  // Also allow Quick-Play spells from hand on turn player's own turn during 'summon'/'chain'/'free'
  if (player === state.turnPlayer && findEmptySlot(pl.st) !== -1 && timing !== 'free') {
    for (const h of pl.hand) {
      const def = getCardDef(h);
      if (def.kind === 'spell' && def.subtype === 'quick' && canActivateSpellEffect(state, player, h, true)) {
        results.push(h);
      }
    }
  }

  return results;
}

// ==================== AVAILABLE ACTIONS IN OPEN GAME STATE ====================

export function getLegalMainActions(state, player) {
  if (state.winner !== null || state.pending || state.turnPlayer !== player) return [];
  const actions = [];
  const pl = state.players[player];
  const op = state.players[opp(player)];

  if (state.phase === 'MP1' || state.phase === 'MP2') {
    // Hand actions
    for (const c of pl.hand) {
      const def = getCardDef(c);
      if (def.kind === 'monster') {
        if (def.id === 'bls') {
          if (canSummonBLS(state, player)) {
            actions.push({ type: 'special_summon_bls', cardUid: c.uid });
          }
        } else if (!pl.normalSummonedThisTurn && !pl.scapegoatUsedThisTurn) {
          if ((def.tributes || 0) === 0) {
            if (findEmptySlot(pl.monsters) !== -1) {
              actions.push({ type: 'normal_summon', cardUid: c.uid });
              actions.push({ type: 'set_monster', cardUid: c.uid });
            }
          } else {
            if (getTributableMonsters(state, player).length >= def.tributes) {
              actions.push({ type: 'tribute_summon', cardUid: c.uid });
              actions.push({ type: 'tribute_set', cardUid: c.uid });
            }
          }
        }
      } else if (def.kind === 'spell') {
        if (canActivateSpellFromHand(state, player, c)) {
          actions.push({ type: 'activate_spell', cardUid: c.uid, fromHand: true });
        }
        if (findEmptySlot(pl.st) !== -1) {
          actions.push({ type: 'set_st', cardUid: c.uid });
        }
      } else if (def.kind === 'trap') {
        if (findEmptySlot(pl.st) !== -1) {
          actions.push({ type: 'set_st', cardUid: c.uid });
        }
      }
    }

    // Field Monster actions
    for (const m of pl.monsters) {
      if (!m) continue;
      if (m.faceUp && canActivateIgnition(state, player, m)) {
        actions.push({ type: 'activate_ignition', cardUid: m.uid });
      }
      if (!m.faceUp && m.summonedTurn !== state.turn && !pl.scapegoatUsedThisTurn) {
        actions.push({ type: 'flip_summon', cardUid: m.uid });
      } else if (m.faceUp && m.summonedTurn !== state.turn && m.posChangedTurn !== state.turn && m.attackedCount === 0) {
        actions.push({ type: 'change_pos', cardUid: m.uid });
      }
    }

    // Field Set S/T activation
    const jinzo = isJinzoActive(state);
    for (const s of pl.st) {
      if (!s || s.faceUp) continue;
      const def = getCardDef(s);
      if (def.kind === 'spell') {
        if (def.subtype === 'quick' && s.setTurn === state.turn) continue;
        if (canActivateSpellEffect(state, player, s, false)) {
          actions.push({ type: 'activate_spell', cardUid: s.uid, fromHand: false });
        }
      } else if (def.kind === 'trap' && !jinzo && s.setTurn !== state.turn) {
        if (['ring', 'dust_tornado', 'call_of_haunted'].includes(s.cardId)) {
          const valid = getActivatableResponses(state, player, 'free').some((x) => x.uid === s.uid);
          if (valid) actions.push({ type: 'activate_trap_free', cardUid: s.uid });
        }
      }
    }

    // Phase transitions
    if (state.phase === 'MP1' && state.turn > 1 && !isSwordsBlocking(state, player)) {
      actions.push({ type: 'to_bp' });
    }
    actions.push({ type: 'end_turn' });
  } else if (state.phase === 'BP') {
    // Attack declarations
    if (!isSwordsBlocking(state, player)) {
      for (const m of pl.monsters) {
        if (!m || !m.faceUp || m.pos !== 'ATK') continue;
        if (m.blsUsedBanishTurn === state.turn) continue;
        const maxAttacks = m.blsExtraAttackAvailable ? 2 : 1;
        if (m.attackedCount < maxAttacks) {
          actions.push({ type: 'declare_attack', cardUid: m.uid });
        }
      }
    }
    // Battle Phase Quick-Play / Free Traps (e.g., Call of the Haunted for Lily lethal, Ring, MST, Scapegoat!)
    const bpActivatables = getActivatableResponses(state, player, 'free');
    for (const s of bpActivatables) {
      actions.push({ type: 'activate_bp_st', cardUid: s.uid });
    }
    actions.push({ type: 'to_mp2' });
    actions.push({ type: 'end_turn' });
  }

  return actions;
}

// ==================== ACTION DISPATCHER ====================

export function applyAction(state, player, action) {
  if (state.winner !== null) return { ok: false, error: 'Duel already ended' };
  if (action.type === 'surrender') {
    state.winner = opp(player);
    state.winReason = 'surrender';
    state.pending = null;
    state.continuation = null;
    addLog(state, 'game_over', { winner: opp(player), reason: 'surrender' });
    return { ok: true };
  }

  // Handle pending prompt response
  if (state.pending) {
    if (state.pending.player !== player) {
      return { ok: false, error: 'Not your prompt' };
    }
    return handlePendingResponse(state, player, action);
  }

  // Open game state action (turn player only)
  if (state.turnPlayer !== player) {
    return { ok: false, error: 'Not your turn' };
  }

  return handleOpenAction(state, player, action);
}

// ==================== OPEN ACTIONS ====================

function handleOpenAction(state, player, action) {
  const pl = state.players[player];
  const op = state.players[opp(player)];

  switch (action.type) {
    case 'to_bp': {
      if (state.phase !== 'MP1' || state.turn === 1 || isSwordsBlocking(state, player)) {
        return { ok: false, error: 'Cannot enter BP' };
      }
      state.phase = 'BP';
      addLog(state, 'phase', { phase: 'BP', player });
      return { ok: true };
    }
    case 'to_mp2': {
      if (state.phase !== 'BP') return { ok: false, error: 'Not in BP' };
      state.phase = 'MP2';
      addLog(state, 'phase', { phase: 'MP2', player });
      return { ok: true };
    }
    case 'end_turn': {
      if (!['MP1', 'BP', 'MP2'].includes(state.phase)) return { ok: false, error: 'Cannot end turn' };
      enterEndPhase(state);
      return { ok: true };
    }
    case 'normal_summon':
    case 'set_monster': {
      const card = pl.hand.find((c) => c.uid === action.cardUid);
      if (!card || pl.normalSummonedThisTurn || pl.scapegoatUsedThisTurn) return { ok: false, error: 'Cannot summon' };
      const slot = resolveSlot(pl.monsters, action.slot);
      if (slot === -1) return { ok: false, error: 'No empty monster zone' };
      const faceUp = action.type === 'normal_summon';
      placeMonsterOnField(state, player, card, slot, faceUp ? 'ATK' : 'DEF', faceUp, 'normal');
      pl.normalSummonedThisTurn = true;
      pl.summonedAnyThisTurn = true;
      if (faceUp) {
        onMonsterSummoned(state, player, card, 'normal');
      } else {
        addLog(state, 'set_monster', { player });
        setLastEvent(state, 'set', { player, slot });
      }
      return { ok: true };
    }
    case 'tribute_summon':
    case 'tribute_set': {
      const card = pl.hand.find((c) => c.uid === action.cardUid);
      if (!card || pl.normalSummonedThisTurn || pl.scapegoatUsedThisTurn) return { ok: false, error: 'Cannot tribute summon' };
      const validTributes = getTributableMonsters(state, player).map((m) => m.uid);
      if (validTributes.length < 1) return { ok: false, error: 'No tributable monster' };
      state.pending = {
        type: 'select_tribute',
        player,
        cardUid: card.uid,
        faceUp: action.type === 'tribute_summon',
        validUids: validTributes,
        preferredSlot: action.slot,
      };
      return { ok: true };
    }
    case 'special_summon_bls': {
      const card = pl.hand.find((c) => c.uid === action.cardUid);
      if (!card || !canSummonBLS(state, player)) return { ok: false, error: 'Cannot summon BLS' };
      const lightUids = pl.gy.filter((c) => getCardDef(c).kind === 'monster' && getCardDef(c).attribute === 'LIGHT').map((c) => c.uid);
      state.pending = {
        type: 'select_bls_cost',
        player,
        cardUid: card.uid,
        attr: 'LIGHT',
        validUids: lightUids,
        chosenLightUid: null,
        preferredSlot: action.slot,
      };
      return { ok: true };
    }
    case 'flip_summon': {
      const loc = findCardOnField(state, action.cardUid);
      if (!loc || loc.player !== player || loc.zone !== 'monster' || loc.card.faceUp) return { ok: false, error: 'Cannot flip summon' };
      if (loc.card.summonedTurn === state.turn || pl.scapegoatUsedThisTurn) return { ok: false, error: 'Cannot flip this turn' };
      const m = loc.card;
      m.faceUp = true;
      m.pos = 'ATK';
      m.posChangedTurn = state.turn;
      pl.summonedAnyThisTurn = true;
      addLog(state, 'flip_summon', { player, cardId: m.cardId });
      setLastEvent(state, 'summon', { player, cardId: m.cardId });
      onMonsterSummoned(state, player, m, 'flip');
      return { ok: true };
    }
    case 'change_pos': {
      const loc = findCardOnField(state, action.cardUid);
      if (!loc || loc.player !== player || loc.zone !== 'monster' || !loc.card.faceUp) return { ok: false, error: 'Cannot change pos' };
      const m = loc.card;
      if (m.summonedTurn === state.turn || m.posChangedTurn === state.turn || m.attackedCount > 0) return { ok: false, error: 'Cannot change pos' };
      m.pos = m.pos === 'ATK' ? 'DEF' : 'ATK';
      m.posChangedTurn = state.turn;
      addLog(state, 'change_pos', { player, cardId: m.cardId, pos: m.pos });
      return { ok: true };
    }
    case 'set_st': {
      const card = pl.hand.find((c) => c.uid === action.cardUid);
      const slot = resolveSlot(pl.st, action.slot);
      if (!card || slot === -1) return { ok: false, error: 'Cannot set S/T' };
      removeCardFromCurrentZone(state, card);
      card.zone = 'st';
      card.slot = slot;
      card.controller = player;
      card.faceUp = false;
      card.setTurn = state.turn;
      pl.st[slot] = card;
      addLog(state, 'set_st', { player });
      setLastEvent(state, 'set', { player, slot });
      return { ok: true };
    }
    case 'activate_spell': {
      const loc = findCardAnywhere(state, action.cardUid);
      if (!loc || loc.player !== player) return { ok: false, error: 'Card not found' };
      const card = loc.card;
      if (loc.zone === 'hand') {
        const slot = resolveSlot(pl.st, action.slot);
        if (slot === -1) return { ok: false, error: 'No empty S/T zone' };
        removeCardFromCurrentZone(state, card);
        card.zone = 'st';
        card.slot = slot;
        card.controller = player;
        card.faceUp = true;
        pl.st[slot] = card;
      } else if (loc.zone === 'st') {
        card.faceUp = true;
      } else {
        return { ok: false, error: 'Invalid zone' };
      }
      beginCardActivation(state, player, card, 'free');
      return { ok: true };
    }
    case 'activate_trap_free':
    case 'activate_bp_st': {
      const loc = findCardAnywhere(state, action.cardUid);
      if (!loc || loc.player !== player) return { ok: false, error: 'Card not found' };
      const card = loc.card;
      if (loc.zone === 'hand') {
        const slot = resolveSlot(pl.st, action.slot);
        if (slot === -1) return { ok: false, error: 'No empty S/T zone' };
        removeCardFromCurrentZone(state, card);
        card.zone = 'st';
        card.slot = slot;
        card.controller = player;
        card.faceUp = true;
        pl.st[slot] = card;
      } else {
        card.faceUp = true;
      }
      beginCardActivation(state, player, card, 'free');
      return { ok: true };
    }
    case 'activate_ignition': {
      const loc = findCardOnField(state, action.cardUid);
      if (!loc || !canActivateIgnition(state, player, loc.card)) return { ok: false, error: 'Cannot activate ignition' };
      beginMonsterIgnition(state, player, loc.card, null);
      return { ok: true };
    }
    case 'declare_attack': {
      if (state.phase !== 'BP' || isSwordsBlocking(state, player)) return { ok: false, error: 'Cannot attack' };
      const loc = findCardOnField(state, action.cardUid);
      if (!loc || loc.player !== player || loc.zone !== 'monster' || !loc.card.faceUp || loc.card.pos !== 'ATK') {
        return { ok: false, error: 'Invalid attacker' };
      }
      const m = loc.card;
      if (m.blsUsedBanishTurn === state.turn) return { ok: false, error: 'BLS used banish' };
      const maxAtk = m.blsExtraAttackAvailable ? 2 : 1;
      if (m.attackedCount >= maxAtk) return { ok: false, error: 'Already attacked' };

      const oppMonsters = op.monsters.filter((x) => x !== null);
      if (oppMonsters.length === 0) {
        startAttackDeclaration(state, player, m.uid, null);
      } else if (oppMonsters.length === 1) {
        startAttackDeclaration(state, player, m.uid, oppMonsters[0].uid);
      } else {
        state.pending = {
          type: 'select_attack_target',
          player,
          attackerUid: m.uid,
          validUids: oppMonsters.map((x) => x.uid),
        };
      }
      return { ok: true };
    }
    default:
      return { ok: false, error: `Unknown action: ${action.type}` };
  }
}

function placeMonsterOnField(state, player, card, slot, pos, faceUp, summonKind) {
  removeCardFromCurrentZone(state, card);
  card.zone = 'monster';
  card.slot = slot;
  card.controller = player;
  card.pos = pos;
  card.faceUp = faceUp;
  card.summonedTurn = state.turn;
  card.posChangedTurn = state.turn;
  card.attackedCount = 0;
  card.blsExtraAttackAvailable = false;
  card.counters = 0;
  if (card.cardId === 'bls' && summonKind === 'special_bls') {
    card.properlySummoned = true;
  }
  state.players[player].monsters[slot] = card;
}

// ==================== SUMMON PRIORITY (2004 NEW EXPERT RULES!) ====================

function onMonsterSummoned(state, player, card, summonKind) {
  addLog(state, 'summon', { player, cardId: card.cardId, summonKind });
  setLastEvent(state, 'summon', { player, cardId: card.cardId });

  const def = getCardDef(card);

  // Flip summon triggers Flip effect automatically as CL1!
  if (summonKind === 'flip' && def.isFlip) {
    if (card.cardId === 'mof') {
      const spells = state.players[player].gy.filter((c) => getCardDef(c).kind === 'spell');
      if (spells.length > 0) {
        state.pending = {
          type: 'select_mof_target',
          player,
          cardUid: card.uid,
          validUids: spells.map((c) => c.uid),
          afterContext: { timing: 'summon', summonPlayer: player, summonedUid: card.uid },
        };
        return;
      }
    } else if (card.cardId === 'fiber_jar') {
      state.chain.push({
        type: 'flip_effect',
        player,
        cardUid: card.uid,
        cardId: 'fiber_jar',
      });
      openResponseWindow(state, opp(player), 'summon', { summonPlayer: player, summonedUid: card.uid });
      return;
    }
  }

  // Breaker Trigger Effect on Normal Summon: place 1 Spell Counter as CL1
  if (card.cardId === 'breaker' && summonKind === 'normal') {
    state.chain.push({
      type: 'breaker_counter',
      player,
      cardUid: card.uid,
      cardId: 'breaker',
    });
    addLog(state, 'trigger', { player, cardId: 'breaker' });
    openResponseWindow(state, opp(player), 'summon', { summonPlayer: player, summonedUid: card.uid });
    return;
  }

  // *** 2004 SUMMON PRIORITY ***
  // Turn player keeps priority on Normal/Flip/Special Summon to activate Ignition Effect as CL1
  // BEFORE opponent can activate Torrential Tribute, Bottomless Trap Hole, or Ring of Destruction!
  if (player === state.turnPlayer && card.faceUp && canActivateIgnition(state, player, card)) {
    state.pending = {
      type: 'summon_priority',
      player,
      cardUid: card.uid,
      cardId: card.cardId,
      summonContext: { timing: 'summon', summonPlayer: player, summonedUid: card.uid },
    };
    return;
  }

  // Otherwise proceed directly to opponent's Summon Response Window
  openResponseWindow(state, opp(player), 'summon', { summonPlayer: player, summonedUid: card.uid });
}

function beginMonsterIgnition(state, player, card, summonContext) {
  const id = card.cardId;
  const pl = state.players[player];
  const op = state.players[opp(player)];

  if (id === 'exiled_force') {
    const valid = [...pl.monsters, ...op.monsters].filter((x) => x && x.uid !== card.uid).map((x) => x.uid);
    state.pending = {
      type: 'select_target_monster',
      player,
      sourceUid: card.uid,
      sourceCardId: 'exiled_force',
      purpose: 'exiled_force',
      validUids: valid,
      summonContext,
    };
  } else if (id === 'bls') {
    const valid = [...pl.monsters, ...op.monsters].filter((x) => x !== null).map((x) => x.uid);
    state.pending = {
      type: 'select_target_monster',
      player,
      sourceUid: card.uid,
      sourceCardId: 'bls',
      purpose: 'bls_banish',
      validUids: valid,
      summonContext,
    };
  } else if (id === 'tiv') {
    state.pending = {
      type: 'select_discard',
      player,
      sourceUid: card.uid,
      sourceCardId: 'tiv',
      purpose: 'tiv',
      validUids: pl.hand.map((c) => c.uid),
      summonContext,
    };
  } else if (id === 'breaker') {
    const valid = [...pl.st, ...op.st].filter((x) => x !== null).map((x) => x.uid);
    state.pending = {
      type: 'select_target_st',
      player,
      sourceUid: card.uid,
      sourceCardId: 'breaker',
      purpose: 'breaker_pop',
      validUids: valid,
      summonContext,
    };
  }
}

// ==================== SPELL & TRAP ACTIVATION ====================

function beginCardActivation(state, player, card, timing, extraContext = {}) {
  const id = card.cardId;
  const pl = state.players[player];
  const op = state.players[opp(player)];

  addLog(state, 'activate', { player, cardId: id });
  setLastEvent(state, 'activate', { player, cardId: id });

  // Pay LP costs immediately upon activation
  if (id === 'confiscation') {
    changeLP(state, player, -1000);
    if (state.winner !== null) return;
  } else if (id === 'premature_burial') {
    changeLP(state, player, -800);
    if (state.winner !== null) return;
  }

  // Cards requiring targeting / cost selection before pushing onto chain
  if (id === 'change_of_heart') {
    state.pending = {
      type: 'select_target_monster',
      player,
      sourceUid: card.uid,
      sourceCardId: id,
      purpose: 'change_of_heart',
      validUids: op.monsters.filter((m) => m !== null).map((m) => m.uid),
      chainContext: { timing, ...extraContext },
    };
    return;
  }
  if (id === 'snatch_steal') {
    state.pending = {
      type: 'select_target_monster',
      player,
      sourceUid: card.uid,
      sourceCardId: id,
      purpose: 'snatch_steal',
      validUids: op.monsters.filter((m) => m && m.faceUp).map((m) => m.uid),
      chainContext: { timing, ...extraContext },
    };
    return;
  }
  if (id === 'nobleman') {
    state.pending = {
      type: 'select_target_monster',
      player,
      sourceUid: card.uid,
      sourceCardId: id,
      purpose: 'nobleman',
      validUids: [...pl.monsters, ...op.monsters].filter((m) => m && !m.faceUp).map((m) => m.uid),
      chainContext: { timing, ...extraContext },
    };
    return;
  }
  if (id === 'lightning_vortex') {
    state.pending = {
      type: 'select_discard',
      player,
      sourceUid: card.uid,
      sourceCardId: id,
      purpose: 'lightning_vortex',
      validUids: pl.hand.filter((c) => c.uid !== card.uid).map((c) => c.uid),
      chainContext: { timing, ...extraContext },
    };
    return;
  }
  if (id === 'mst') {
    const valid = [...pl.st, ...op.st]
      .filter((s) => s && s.uid !== card.uid && !state.chain.some((cl) => cl.cardUid === s.uid && getCardDef(s).subtype === 'normal'))
      .map((s) => s.uid);
    state.pending = {
      type: 'select_target_st',
      player,
      sourceUid: card.uid,
      sourceCardId: id,
      purpose: 'mst',
      validUids: valid,
      chainContext: { timing, ...extraContext },
    };
    return;
  }
  if (id === 'dust_tornado') {
    const valid = op.st
      .filter((s) => s && !state.chain.some((cl) => cl.cardUid === s.uid && getCardDef(s).subtype === 'normal'))
      .map((s) => s.uid);
    state.pending = {
      type: 'select_target_st',
      player,
      sourceUid: card.uid,
      sourceCardId: id,
      purpose: 'dust_tornado',
      validUids: valid,
      chainContext: { timing, ...extraContext },
    };
    return;
  }
  if (id === 'ring') {
    const valid = [...pl.monsters, ...op.monsters].filter((m) => m && m.faceUp).map((m) => m.uid);
    state.pending = {
      type: 'select_target_monster',
      player,
      sourceUid: card.uid,
      sourceCardId: id,
      purpose: 'ring',
      validUids: valid,
      chainContext: { timing, ...extraContext },
    };
    return;
  }
  if (id === 'premature_burial' || id === 'call_of_haunted') {
    const valid = getValidReviveTargets(state, player).map((c) => c.uid);
    state.pending = {
      type: 'select_revive',
      player,
      sourceUid: card.uid,
      sourceCardId: id,
      validUids: valid,
      chainContext: { timing, ...extraContext },
    };
    return;
  }

  // Sakuretsu automatically targets the attacking monster
  if (id === 'sakuretsu') {
    state.chain.push({
      type: 'card_effect',
      player,
      cardUid: card.uid,
      cardId: id,
      targetUid: extraContext.attackerUid,
    });
    openResponseWindow(state, opp(player), 'chain', extraContext);
    return;
  }

  // Bottomless automatically targets the summoned monster
  if (id === 'bottomless') {
    state.chain.push({
      type: 'card_effect',
      player,
      cardUid: card.uid,
      cardId: id,
      targetUid: extraContext.summonedUid,
    });
    openResponseWindow(state, opp(player), 'chain', extraContext);
    return;
  }

  // Non-targeting spells/traps go straight to chain!
  state.chain.push({
    type: 'card_effect',
    player,
    cardUid: card.uid,
    cardId: id,
  });
  openResponseWindow(state, opp(player), 'chain', extraContext);
}

// ==================== CHAIN & RESPONSE WINDOWS ====================

function openResponseWindow(state, responder, timing, context = {}) {
  if (state.winner !== null) return;
  const activatable = getActivatableResponses(state, responder, timing, context);
  if (activatable.length > 0) {
    state.pending = {
      type: 'response_window',
      player: responder,
      timing,
      context,
      validUids: activatable.map((c) => c.uid),
      passedOnce: context.passedOnce || false,
    };
    return;
  }

  // If responder has nothing, check if the other player has something to chain on 'summon' or 'attack' or 'chain'
  if (!context.passedOnce && state.chain.length > 0) {
    const other = opp(responder);
    const otherAct = getActivatableResponses(state, other, timing === 'summon' ? 'summon' : 'chain', { ...context, passedOnce: true });
    if (otherAct.length > 0) {
      state.pending = {
        type: 'response_window',
        player: other,
        timing: timing === 'summon' ? 'summon' : 'chain',
        context: { ...context, passedOnce: true },
        validUids: otherAct.map((c) => c.uid),
        passedOnce: true,
      };
      return;
    }
  }

  // Nobody responded -> resolve chain if any, or resume continuation!
  if (state.chain.length > 0) {
    resolveNextChainLink(state);
  } else {
    resumeContinuation(state);
  }
}

function resolveNextChainLink(state) {
  if (state.winner !== null) return;
  if (state.chain.length === 0) {
    // Cleanup resolved normal/quick spells & normal traps on field
    cleanupResolvedST(state);
    resumeContinuation(state);
    return;
  }

  const link = state.chain.pop(); // LIFO!
  const p = link.player;
  const o = opp(p);
  const pl = state.players[p];
  const op = state.players[o];

  // Jinzo negates all Trap effects on field when resolving!
  const def = getCardDef(link.cardId);
  if (def && def.kind === 'trap' && isJinzoActive(state)) {
    addLog(state, 'negated_jinzo', { cardId: link.cardId, player: p });
    const stLoc = findCardOnField(state, link.cardUid);
    if (stLoc && def.subtype === 'normal') sendToGY(state, stLoc.card, 'resolve');
    resolveNextChainLink(state);
    return;
  }

  // Check if continuous/equip card was destroyed before resolving (e.g. MST chained to Premature/Call/Snatch/Swords!)
  if (def && (def.subtype === 'equip' || def.subtype === 'continuous' || link.cardId === 'swords')) {
    const stLoc = findCardOnField(state, link.cardUid);
    if (!stLoc) {
      addLog(state, 'resolve_fizzle', { cardId: link.cardId, player: p });
      resolveNextChainLink(state);
      return;
    }
  }

  // Resolve link by type/cardId
  if (link.type === 'breaker_counter') {
    const mLoc = findCardOnField(state, link.cardUid);
    if (mLoc && mLoc.card.faceUp) {
      mLoc.card.counters = 1;
      addLog(state, 'breaker_counter', { player: p });
    }
    resolveNextChainLink(state);
    return;
  }

  if (link.type === 'flip_effect') {
    if (link.cardId === 'mof') {
      const target = pl.gy.find((c) => c.uid === link.targetUid);
      if (target) {
        returnToHand(state, target);
        addLog(state, 'mof_recover', { player: p, cardId: target.cardId });
      }
      resolveNextChainLink(state);
      return;
    }
    if (link.cardId === 'fiber_jar') {
      executeFiberJar(state, p);
      return;
    }
  }

  if (link.type === 'ignition') {
    if (link.cardId === 'exiled_force') {
      const tLoc = findCardOnField(state, link.targetUid);
      if (tLoc) {
        addLog(state, 'destroy_monster', { by: 'exiled_force', target: tLoc.card.cardId, player: p });
        sendToGY(state, tLoc.card, 'destroy');
      }
    } else if (link.cardId === 'bls') {
      const tLoc = findCardOnField(state, link.targetUid);
      if (tLoc) {
        addLog(state, 'banish_monster', { by: 'bls', target: tLoc.card.cardId, player: p });
        banishCard(state, tLoc.card);
      }
    } else if (link.cardId === 'tiv') {
      const race = link.race;
      let count = 0;
      for (let side = 0; side < 2; side++) {
        for (const m of [...state.players[side].monsters]) {
          if (m && m.faceUp && getCardDef(m).race === race) {
            sendToGY(state, m, 'destroy');
            count++;
          }
        }
      }
      addLog(state, 'tiv_destroy', { player: p, race, count });
    } else if (link.cardId === 'breaker') {
      const tLoc = findCardOnField(state, link.targetUid);
      if (tLoc) {
        addLog(state, 'destroy_st', { by: 'breaker', target: tLoc.card.cardId, player: p });
        sendToGY(state, tLoc.card, 'destroy');
      }
    }
    resolveNextChainLink(state);
    return;
  }

  // Standard Spell / Trap effects
  const id = link.cardId;
  const srcSt = findCardOnField(state, link.cardUid)?.card;

  switch (id) {
    case 'pot_of_greed': {
      drawCardInternal(state, p);
      if (state.winner !== null) return;
      drawCardInternal(state, p);
      if (state.winner !== null) return;
      break;
    }
    case 'heavy_storm': {
      for (let side = 0; side < 2; side++) {
        for (const s of [...state.players[side].st]) {
          if (s && s.uid !== link.cardUid) {
            sendToGY(state, s, 'destroy');
          }
        }
      }
      addLog(state, 'heavy_storm', { player: p });
      break;
    }
    case 'rota': {
      const warriors = pl.deck.filter((c) => {
        const d = getCardDef(c);
        return d.kind === 'monster' && d.race === 'Warrior' && d.level <= 4;
      });
      if (warriors.length > 0) {
        state.pending = {
          type: 'select_rota',
          player: p,
          validUids: warriors.map((c) => c.uid),
        };
        return; // resumes chain after selection
      }
      break;
    }
    case 'forceful_sentry': {
      if (op.hand.length > 0) {
        state.pending = {
          type: 'select_opp_hand',
          player: p,
          sourceCardId: 'forceful_sentry',
          validUids: op.hand.map((c) => c.uid),
        };
        return;
      }
      break;
    }
    case 'confiscation': {
      if (op.hand.length > 0) {
        state.pending = {
          type: 'select_opp_hand',
          player: p,
          sourceCardId: 'confiscation',
          validUids: op.hand.map((c) => c.uid),
        };
        return;
      }
      break;
    }
    case 'change_of_heart': {
      const tLoc = findCardOnField(state, link.targetUid);
      if (tLoc && tLoc.player === o) {
        const wasFaceUpReaper = tLoc.card.faceUp && tLoc.card.cardId === 'reaper';
        takeControl(state, tLoc.card, p, true);
        addLog(state, 'take_control', { player: p, cardId: tLoc.card.cardId, by: 'change_of_heart' });
        // Spirit Reaper self-destructs after resolving effect that targeted it while face-up!
        if (wasFaceUpReaper) {
          addLog(state, 'reaper_self_destruct', { player: tLoc.card.owner });
          sendToGY(state, tLoc.card, 'destroy');
        }
      }
      break;
    }
    case 'snatch_steal': {
      const tLoc = findCardOnField(state, link.targetUid);
      if (tLoc && tLoc.player === o && tLoc.card.faceUp && srcSt) {
        const ok = takeControl(state, tLoc.card, p, false);
        if (ok) {
          srcSt.linkedMonsterUid = tLoc.card.uid;
          tLoc.card.linkedStUid = srcSt.uid;
          addLog(state, 'take_control', { player: p, cardId: tLoc.card.cardId, by: 'snatch_steal' });
          if (tLoc.card.cardId === 'reaper') {
            addLog(state, 'reaper_self_destruct', { player: tLoc.card.owner });
            sendToGY(state, tLoc.card, 'destroy');
          }
        } else {
          sendToGY(state, srcSt, 'resolve');
        }
      } else if (srcSt) {
        sendToGY(state, srcSt, 'resolve');
      }
      break;
    }
    case 'lightning_vortex': {
      let cnt = 0;
      for (const m of [...op.monsters]) {
        if (m && m.faceUp) {
          sendToGY(state, m, 'destroy');
          cnt++;
        }
      }
      addLog(state, 'vortex_destroy', { player: p, count: cnt });
      break;
    }
    case 'nobleman': {
      const tLoc = findCardOnField(state, link.targetUid);
      if (tLoc && !tLoc.card.faceUp) {
        const targetId = tLoc.card.cardId;
        const isFlip = getCardDef(targetId).isFlip;
        banishCard(state, tLoc.card);
        addLog(state, 'nobleman_banish', { player: p, cardId: targetId, isFlip });
        if (isFlip) {
          // Banish all copies from BOTH decks!
          for (let side = 0; side < 2; side++) {
            const copies = state.players[side].deck.filter((c) => c.cardId === targetId);
            for (const cp of copies) banishCard(state, cp);
            state.players[side].deck = shuffle(state.players[side].deck);
          }
        }
      }
      break;
    }
    case 'swords': {
      if (srcSt) {
        srcSt.swordsTurnsLeft = 3;
        // Flip all opponent face-down monsters face-up (triggers Flip effects!)
        const flippedFlips = [];
        for (const m of op.monsters) {
          if (m && !m.faceUp) {
            m.faceUp = true;
            m.pos = 'DEF';
            addLog(state, 'swords_flip', { player: o, cardId: m.cardId });
            if (getCardDef(m).isFlip) flippedFlips.push(m);
          }
        }
        if (flippedFlips.length > 0) {
          // Queue flip effects after chain finishes
          state.continuation = { type: 'pending_flips', list: flippedFlips.map((x) => ({ uid: x.uid, player: o })) };
        }
      }
      break;
    }
    case 'painful_choice': {
      if (pl.deck.length >= 5) {
        state.pending = {
          type: 'painful_pick5',
          player: p,
          selectedUids: [],
          validUids: pl.deck.map((c) => c.uid),
        };
        return;
      }
      break;
    }
    case 'mst': {
      const tLoc = findCardOnField(state, link.targetUid);
      if (tLoc) {
        addLog(state, 'destroy_st', { by: 'mst', target: tLoc.card.faceUp ? tLoc.card.cardId : 'facedown', player: p });
        sendToGY(state, tLoc.card, 'destroy');
      }
      break;
    }
    case 'dust_tornado': {
      const tLoc = findCardOnField(state, link.targetUid);
      if (tLoc) {
        addLog(state, 'destroy_st', { by: 'dust_tornado', target: tLoc.card.faceUp ? tLoc.card.cardId : 'facedown', player: p });
        sendToGY(state, tLoc.card, 'destroy');
        // Optional: Set 1 Spell/Trap from hand
        const stInHand = pl.hand.filter((c) => getCardDef(c).kind !== 'monster');
        if (stInHand.length > 0 && findEmptySlot(pl.st) !== -1) {
          state.pending = {
            type: 'dust_set',
            player: p,
            validUids: stInHand.map((c) => c.uid),
          };
          return;
        }
      }
      break;
    }
    case 'scapegoat': {
      if (countEmptySlots(pl.monsters) >= 4) {
        pl.scapegoatUsedThisTurn = true;
        pl.summonedAnyThisTurn = true;
        for (let k = 0; k < 4; k++) {
          const slot = findEmptySlot(pl.monsters);
          const tok = {
            uid: `tok_${state.uidCounter++}`,
            cardId: 'sheep_token',
            owner: p,
            controller: p,
            zone: 'monster',
            slot,
            pos: 'DEF',
            faceUp: true,
            counters: 0,
            summonedTurn: state.turn,
            posChangedTurn: state.turn,
            attackedCount: 0,
            isToken: true,
          };
          pl.monsters[slot] = tok;
        }
        addLog(state, 'scapegoat', { player: p });
        setLastEvent(state, 'summon', { player: p, cardId: 'sheep_token' });
      }
      break;
    }
    case 'premature_burial':
    case 'call_of_haunted': {
      const target = pl.gy.find((c) => c.uid === link.targetUid);
      const slot = findEmptySlot(pl.monsters);
      if (target && slot !== -1 && srcSt) {
        placeMonsterOnField(state, p, target, slot, 'ATK', true, 'special');
        pl.summonedAnyThisTurn = true;
        srcSt.linkedMonsterUid = target.uid;
        target.linkedStUid = srcSt.uid;
        addLog(state, 'revive', { player: p, cardId: target.cardId, by: id });
        setLastEvent(state, 'summon', { player: p, cardId: target.cardId });

        // Spirit Reaper targeted by Equip/Call -> immediately self-destructs!
        if (target.cardId === 'reaper') {
          addLog(state, 'reaper_self_destruct', { player: p });
          sendToGY(state, target, 'destroy');
        } else if (state.chain.length === 0 && !state.battle) {
          // If this was the last link of the chain (CL1), handle summon priority/window!
          cleanupResolvedST(state);
          onMonsterSummoned(state, p, target, 'special');
          return;
        }
      } else if (srcSt) {
        sendToGY(state, srcSt, 'resolve');
      }
      break;
    }
    case 'bottomless': {
      const tLoc = findCardOnField(state, link.targetUid);
      if (tLoc && tLoc.card.faceUp && getEffectiveAtk(state, tLoc.card) >= 1500) {
        addLog(state, 'banish_monster', { by: 'bottomless', target: tLoc.card.cardId, player: p });
        banishCard(state, tLoc.card);
      }
      break;
    }
    case 'torrential': {
      for (let side = 0; side < 2; side++) {
        for (const m of [...state.players[side].monsters]) {
          if (m) sendToGY(state, m, 'destroy');
        }
      }
      addLog(state, 'torrential', { player: p });
      setLastEvent(state, 'wipe', { player: p });
      break;
    }
    case 'sakuretsu': {
      const tLoc = findCardOnField(state, link.targetUid);
      if (tLoc) {
        addLog(state, 'destroy_monster', { by: 'sakuretsu', target: tLoc.card.cardId, player: p });
        sendToGY(state, tLoc.card, 'destroy');
      }
      break;
    }
    case 'ring': {
      // 2004 Pre-Errata Ring of Destruction: destroy & BOTH take simultaneous ATK damage!
      const tLoc = findCardOnField(state, link.targetUid);
      if (tLoc && tLoc.card.faceUp) {
        const dmg = getEffectiveAtk(state, tLoc.card);
        const tid = tLoc.card.cardId;
        sendToGY(state, tLoc.card, 'destroy');
        addLog(state, 'ring_destroy', { player: p, target: tid, dmg });
        changeLP(state, p, -dmg, -dmg);
        if (state.winner !== null) return;
      }
      break;
    }
  }

  // Send resolved Normal/Quick Spell & Normal Trap to GY
  if (srcSt && def && (def.subtype === 'normal' || def.subtype === 'quick') && id !== 'swords') {
    sendToGY(state, srcSt, 'resolve');
  }

  resolveNextChainLink(state);
}

function cleanupResolvedST(state) {
  for (let p = 0; p < 2; p++) {
    for (const s of [...state.players[p].st]) {
      if (!s || !s.faceUp) continue;
      const d = getCardDef(s);
      if ((d.subtype === 'normal' || d.subtype === 'quick') && s.cardId !== 'swords') {
        sendToGY(state, s, 'resolve');
      }
    }
  }
}

function executeFiberJar(state, activator) {
  addLog(state, 'fiber_jar_reset', { player: activator });
  setLastEvent(state, 'fiber_jar', { player: activator });

  // 2004 Ruling: Shuffle ALL cards in Hand, Field, and GY back into Decks (including Fiber Jar itself even if destroyed by battle!).
  // Banished cards & LP remain untouched! Tokens vanish.
  for (let p = 0; p < 2; p++) {
    const pl = state.players[p];
    for (let i = 0; i < 5; i++) {
      const m = pl.monsters[i];
      if (m) {
        pl.monsters[i] = null;
        if (!m.isToken) {
          resetFieldFlags(m);
          m.zone = 'deck';
          state.players[m.owner].deck.push(m);
        }
      }
      const s = pl.st[i];
      if (s) {
        pl.st[i] = null;
        resetFieldFlags(s);
        s.zone = 'deck';
        state.players[s.owner].deck.push(s);
      }
    }
    while (pl.hand.length > 0) {
      const c = pl.hand.pop();
      resetFieldFlags(c);
      c.zone = 'deck';
      state.players[c.owner].deck.push(c);
    }
    while (pl.gy.length > 0) {
      const c = pl.gy.pop();
      resetFieldFlags(c);
      c.zone = 'deck';
      state.players[c.owner].deck.push(c);
    }
  }

  state.players[0].deck = shuffle(state.players[0].deck);
  state.players[1].deck = shuffle(state.players[1].deck);
  state.chain = [];
  state.battle = null;
  state.continuation = null;

  for (let i = 0; i < 5; i++) {
    drawCardInternal(state, 0, true);
    if (state.winner !== null) return;
    drawCardInternal(state, 1, true);
    if (state.winner !== null) return;
  }
  addLog(state, 'fiber_jar_draw5', {});
}

// ==================== BATTLE ENGINE ====================

function startAttackDeclaration(state, attackerPlayer, attackerUid, targetUid) {
  const defenderPlayer = opp(attackerPlayer);
  const attacker = findCardOnField(state, attackerUid)?.card;
  if (!attacker) return;
  attacker.attackedCount += 1;
  const target = targetUid ? findCardOnField(state, targetUid)?.card : null;

  state.battle = {
    attackerPlayer,
    defenderPlayer,
    attackerUid,
    targetUid,
    initialDefenderCount: state.players[defenderPlayer].monsters.filter((m) => m !== null).length,
    exarionPiercing: false,
    lilyBoostUid: null,
    attackerDestroyed: false,
    defenderDestroyed: false,
    defenderWasFaceDown: target ? !target.faceUp : false,
    damageDealt: 0,
    damageTarget: null,
    pendingFlip: null,
    ddwlPending: null,
    donPending: false,
    kycooPending: false,
  };

  addLog(state, 'attack_declare', {
    player: attackerPlayer,
    attacker: attacker.cardId,
    target: target ? (target.faceUp ? target.cardId : 'facedown') : 'direct',
  });
  setLastEvent(state, 'attack', { player: attackerPlayer, attackerUid, targetUid });

  state.continuation = { type: 'battle_after_declaration' };
  openResponseWindow(state, defenderPlayer, 'attack', { attackerPlayer, attackerUid, targetUid });
}

function resumeBattleAfterDeclaration(state) {
  if (!state.battle || state.winner !== null) return;
  const b = state.battle;
  const atkLoc = findCardOnField(state, b.attackerUid);
  if (!atkLoc || atkLoc.player !== b.attackerPlayer || atkLoc.card.pos !== 'ATK') {
    state.battle = null;
    return;
  }

  // Check Replay (if defender's monster count changed or target left field)
  const curDefMonsters = state.players[b.defenderPlayer].monsters.filter((m) => m !== null);
  const targetStillThere = b.targetUid ? Boolean(findCardOnField(state, b.targetUid)) : curDefMonsters.length === 0;
  if (!targetStillThere || curDefMonsters.length !== b.initialDefenderCount) {
    // Replay: pick new target automatically if 0 or 1, else prompt
    if (curDefMonsters.length === 0) {
      b.targetUid = null;
    } else if (curDefMonsters.length === 1) {
      b.targetUid = curDefMonsters[0].uid;
      b.defenderWasFaceDown = !curDefMonsters[0].faceUp;
    } else {
      b.initialDefenderCount = curDefMonsters.length;
      state.pending = {
        type: 'select_attack_target_replay',
        player: b.attackerPlayer,
        attackerUid: b.attackerUid,
        validUids: curDefMonsters.map((m) => m.uid),
      };
      return;
    }
  }

  // Battle Step: Exarion Universe optional -400 ATK for piercing BEFORE flipping face-down defender!
  const targetLoc = b.targetUid ? findCardOnField(state, b.targetUid) : null;
  if (atkLoc.card.cardId === 'exarion' && targetLoc && targetLoc.card.pos === 'DEF' && atkLoc.card.exarionPenaltyTurn !== state.turn) {
    state.pending = {
      type: 'exarion_pierce',
      player: b.attackerPlayer,
      cardUid: atkLoc.card.uid,
    };
    return;
  }

  enterDamageStep(state);
}

function enterDamageStep(state) {
  if (!state.battle || state.winner !== null) return;
  const b = state.battle;
  const attacker = findCardOnField(state, b.attackerUid)?.card;
  const defender = b.targetUid ? findCardOnField(state, b.targetUid)?.card : null;
  if (!attacker) {
    state.battle = null;
    return;
  }

  // Flip face-down defender face-up
  if (defender && !defender.faceUp) {
    defender.faceUp = true;
    addLog(state, 'battle_flip', { player: b.defenderPlayer, cardId: defender.cardId });
    if (getCardDef(defender).isFlip) {
      b.pendingFlip = { uid: defender.uid, cardId: defender.cardId, player: b.defenderPlayer };
    }
  }

  // Damage Calculation: Injection Fairy Lily prompt!
  if (attacker.cardId === 'lily' && state.players[b.attackerPlayer].lp > 2000 && !b.lilyAskedAttacker) {
    b.lilyAskedAttacker = true;
    state.pending = { type: 'lily_boost', player: b.attackerPlayer, cardUid: attacker.uid };
    return;
  }
  if (defender && defender.cardId === 'lily' && state.players[b.defenderPlayer].lp > 2000 && !b.lilyAskedDefender) {
    b.lilyAskedDefender = true;
    state.pending = { type: 'lily_boost', player: b.defenderPlayer, cardUid: defender.uid };
    return;
  }

  executeDamageCalculation(state);
}

function executeDamageCalculation(state) {
  if (!state.battle || state.winner !== null) return;
  const b = state.battle;
  const attacker = findCardOnField(state, b.attackerUid)?.card;
  const defender = b.targetUid ? findCardOnField(state, b.targetUid)?.card : null;
  if (!attacker) {
    state.battle = null;
    return;
  }

  const atkVal = getEffectiveAtk(state, attacker);

  if (!defender) {
    // Direct Attack!
    addLog(state, 'battle_damage', { target: b.defenderPlayer, dmg: atkVal, direct: true });
    changeLP(state, b.defenderPlayer, -atkVal);
    if (state.winner !== null) return;
    b.damageDealt = atkVal;
    b.damageTarget = b.defenderPlayer;
    if (atkVal > 0) {
      if (attacker.cardId === 'parshath') {
        drawCardInternal(state, b.attackerPlayer);
        if (state.winner !== null) return;
      } else if (attacker.cardId === 'reaper') {
        discardRandomCard(state, b.defenderPlayer);
      } else if (attacker.cardId === 'don_zaloog') {
        b.donPending = true;
      } else if (attacker.cardId === 'kycoo') {
        const oppGyM = state.players[b.defenderPlayer].gy.filter((c) => getCardDef(c).kind === 'monster');
        if (oppGyM.length > 0) b.kycooPending = true;
      }
    }
  } else if (defender.pos === 'ATK') {
    const defAtk = getEffectiveAtk(state, defender);
    if (atkVal > defAtk) {
      const dmg = atkVal - defAtk;
      b.defenderDestroyed = defender.cardId !== 'reaper';
      addLog(state, 'battle_damage', { target: b.defenderPlayer, dmg });
      changeLP(state, b.defenderPlayer, -dmg);
      if (state.winner !== null) return;
      b.damageDealt = dmg;
      b.damageTarget = b.defenderPlayer;
    } else if (atkVal < defAtk) {
      const dmg = defAtk - atkVal;
      b.attackerDestroyed = attacker.cardId !== 'reaper';
      addLog(state, 'battle_damage', { target: b.attackerPlayer, dmg });
      changeLP(state, b.attackerPlayer, -dmg);
      if (state.winner !== null) return;
      b.damageDealt = dmg;
      b.damageTarget = b.attackerPlayer;
    } else {
      // Equal ATK: both destroyed (unless 0 ATK or Spirit Reaper)
      if (atkVal > 0) {
        b.attackerDestroyed = attacker.cardId !== 'reaper';
        b.defenderDestroyed = defender.cardId !== 'reaper';
      }
    }
  } else {
    // Defender in DEF position
    const defVal = getEffectiveDef(state, defender);
    const piercing = attacker.cardId === 'parshath' || b.exarionPiercing;
    if (atkVal > defVal) {
      b.defenderDestroyed = defender.cardId !== 'reaper';
      if (piercing) {
        const dmg = atkVal - defVal;
        addLog(state, 'battle_damage', { target: b.defenderPlayer, dmg, piercing: true });
        changeLP(state, b.defenderPlayer, -dmg);
        if (state.winner !== null) return;
        b.damageDealt = dmg;
        b.damageTarget = b.defenderPlayer;
      }
    } else if (atkVal < defVal) {
      const dmg = defVal - atkVal;
      addLog(state, 'battle_damage', { target: b.attackerPlayer, dmg, recoil: true });
      changeLP(state, b.attackerPlayer, -dmg);
      if (state.winner !== null) return;
      b.damageDealt = dmg;
      b.damageTarget = b.attackerPlayer;
    }
  }

  // Trigger battle damage effects on monster battles
  if (defender && b.damageDealt > 0) {
    if (b.damageTarget === b.defenderPlayer) {
      if (attacker.cardId === 'parshath') {
        drawCardInternal(state, b.attackerPlayer);
        if (state.winner !== null) return;
      } else if (attacker.cardId === 'don_zaloog') {
        b.donPending = true;
      } else if (attacker.cardId === 'kycoo') {
        // 04 Ruling: Battle-destroyed monster is NOT in GY yet during battle damage timing!
        const oppGyM = state.players[b.defenderPlayer].gy.filter((c) => getCardDef(c).kind === 'monster');
        if (oppGyM.length > 0) b.kycooPending = true;
      }
    } else if (b.damageTarget === b.attackerPlayer) {
      if (defender.cardId === 'parshath') {
        drawCardInternal(state, b.defenderPlayer);
        if (state.winner !== null) return;
      } else if (defender.cardId === 'don_zaloog') {
        b.donPendingDefender = true;
      } else if (defender.cardId === 'kycoo') {
        const atkGyM = state.players[b.attackerPlayer].gy.filter((c) => getCardDef(c).kind === 'monster');
        if (atkGyM.length > 0) b.kycooPendingDefender = true;
      }
    }
  }

  // Blade Knight negates Flip effect of monster it destroys by battle when alone on field!
  if (b.pendingFlip && b.defenderDestroyed && attacker.cardId === 'blade_knight') {
    const otherMonsters = state.players[b.attackerPlayer].monsters.filter((m) => m && m.uid !== attacker.uid);
    if (otherMonsters.length === 0) {
      addLog(state, 'blade_negate_flip', { target: b.pendingFlip.cardId });
      b.pendingFlip = null;
    }
  }

  // Queue D.D. Warrior Lady (chains as CL2 over Flip effects like Fiber Jar!)
  if (defender) {
    if (attacker.cardId === 'ddwl') {
      b.ddwlPending = { player: b.attackerPlayer, selfUid: attacker.uid, otherUid: defender.uid };
    } else if (defender.cardId === 'ddwl') {
      b.ddwlPending = { player: b.defenderPlayer, selfUid: defender.uid, otherUid: attacker.uid };
    }
  }

  // Clear Lily temporary boost after damage calculation
  b.lilyBoostUid = null;

  continueAfterDamageCalc(state);
}

function continueAfterDamageCalc(state) {
  if (!state.battle || state.winner !== null) return;
  const b = state.battle;

  // 1. Don Zaloog choice
  if (b.donPending) {
    b.donPending = false;
    state.pending = { type: 'don_choice', player: b.attackerPlayer, targetPlayer: b.defenderPlayer };
    return;
  }
  if (b.donPendingDefender) {
    b.donPendingDefender = false;
    state.pending = { type: 'don_choice', player: b.defenderPlayer, targetPlayer: b.attackerPlayer };
    return;
  }

  // 2. Kycoo GY banish choice (before destroyed monsters go to GY!)
  if (b.kycooPending) {
    b.kycooPending = false;
    const valid = state.players[b.defenderPlayer].gy.filter((c) => getCardDef(c).kind === 'monster').map((c) => c.uid);
    if (valid.length > 0) {
      state.pending = { type: 'kycoo_banish', player: b.attackerPlayer, targetPlayer: b.defenderPlayer, validUids: valid, selectedUids: [] };
      return;
    }
  }
  if (b.kycooPendingDefender) {
    b.kycooPendingDefender = false;
    const valid = state.players[b.attackerPlayer].gy.filter((c) => getCardDef(c).kind === 'monster').map((c) => c.uid);
    if (valid.length > 0) {
      state.pending = { type: 'kycoo_banish', player: b.defenderPlayer, targetPlayer: b.attackerPlayer, validUids: valid, selectedUids: [] };
      return;
    }
  }

  // 3. D.D. Warrior Lady (CL2 BEFORE Flip effect like Fiber Jar so DDWL can banish Fiber Jar!)
  if (b.ddwlPending) {
    const info = b.ddwlPending;
    b.ddwlPending = null;
    if (findCardOnField(state, info.selfUid) && findCardOnField(state, info.otherUid)) {
      state.pending = { type: 'ddwl_banish', player: info.player, selfUid: info.selfUid, otherUid: info.otherUid };
      return;
    }
  }

  // 4. Flip effects (Magician of Faith / Fiber Jar)
  if (b.pendingFlip) {
    const flip = b.pendingFlip;
    b.pendingFlip = null;
    if (flip.cardId === 'fiber_jar') {
      // 2004 Ruling: Fiber Jar shuffles itself & everything else into Deck (unless DDWL banished it above!)
      executeFiberJar(state, flip.player);
      return;
    }
    if (flip.cardId === 'mof') {
      const spells = state.players[flip.player].gy.filter((c) => getCardDef(c).kind === 'spell');
      if (spells.length > 0) {
        state.pending = { type: 'select_mof_battle', player: flip.player, validUids: spells.map((c) => c.uid) };
        return;
      }
    }
  }

  // 5. End of Damage Step: Send battle-destroyed monsters to GY
  const attacker = findCardOnField(state, b.attackerUid)?.card;
  const defender = b.targetUid ? findCardOnField(state, b.targetUid)?.card : null;

  if (b.defenderDestroyed && defender) {
    addLog(state, 'battle_destroy', { cardId: defender.cardId, player: b.defenderPlayer });
    sendToGY(state, defender, 'battle');
    // BLS second attack!
    if (attacker && !b.attackerDestroyed && attacker.cardId === 'bls' && attacker.attackedCount === 1 && attacker.blsUsedBanishTurn !== state.turn) {
      attacker.blsExtraAttackAvailable = true;
      addLog(state, 'bls_double_attack', { player: b.attackerPlayer });
    }
  }
  if (b.attackerDestroyed && attacker) {
    addLog(state, 'battle_destroy', { cardId: attacker.cardId, player: b.attackerPlayer });
    sendToGY(state, attacker, 'battle');
  }

  state.battle = null;
}

function discardRandomCard(state, player) {
  const hand = state.players[player].hand;
  if (hand.length === 0) return;
  const idx = Math.floor(Math.random() * hand.length);
  const c = hand[idx];
  sendToGY(state, c, 'discard');
  addLog(state, 'hand_discard', { player, cardId: c.cardId });
}

// ==================== PENDING PROMPT HANDLER ====================

function handlePendingResponse(state, player, action) {
  const pend = state.pending;
  const pl = state.players[player];
  const op = state.players[opp(player)];

  switch (pend.type) {
    case 'serpent_return': {
      state.pending = null;
      if (action.yes) {
        const s = pl.gy.find((c) => c.uid === pend.cardUid);
        if (s) {
          returnToHand(state, s);
          addLog(state, 'serpent_return', { player });
        }
      }
      state.phase = 'MP1';
      return { ok: true };
    }

    case 'hand_limit_discard': {
      const card = pl.hand.find((c) => c.uid === action.cardUid);
      if (!card) return { ok: false, error: 'Invalid discard' };
      sendToGY(state, card, 'discard');
      addLog(state, 'hand_discard', { player, cardId: card.cardId });
      if (pl.hand.length > 6) {
        state.pending = {
          type: 'hand_limit_discard',
          player,
          excess: pl.hand.length - 6,
          validUids: pl.hand.map((c) => c.uid),
        };
      } else {
        state.pending = null;
        finishEndPhase(state);
      }
      return { ok: true };
    }

    case 'select_tribute': {
      if (action.cancel) {
        state.pending = null;
        return { ok: true };
      }
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid tribute' };
      const trib = findCardOnField(state, action.cardUid)?.card;
      const summoner = pl.hand.find((c) => c.uid === pend.cardUid);
      if (!trib || !summoner) {
        state.pending = null;
        return { ok: false, error: 'Missing card' };
      }
      state.pending = null;
      sendToGY(state, trib, 'tribute');
      const slot = resolveSlot(pl.monsters, action.slot ?? pend.preferredSlot);
      placeMonsterOnField(state, player, summoner, slot, pend.faceUp ? 'ATK' : 'DEF', pend.faceUp, 'normal');
      pl.normalSummonedThisTurn = true;
      pl.summonedAnyThisTurn = true;
      if (pend.faceUp) {
        onMonsterSummoned(state, player, summoner, 'normal');
      } else {
        addLog(state, 'set_monster', { player });
      }
      return { ok: true };
    }

    case 'select_bls_cost': {
      if (action.cancel) {
        state.pending = null;
        return { ok: true };
      }
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid BLS cost' };
      if (pend.attr === 'LIGHT') {
        const darkUids = pl.gy.filter((c) => getCardDef(c).kind === 'monster' && getCardDef(c).attribute === 'DARK').map((c) => c.uid);
        state.pending = {
          type: 'select_bls_cost',
          player,
          cardUid: pend.cardUid,
          attr: 'DARK',
          validUids: darkUids,
          chosenLightUid: action.cardUid,
          preferredSlot: pend.preferredSlot,
        };
        return { ok: true };
      } else {
        const lightC = pl.gy.find((c) => c.uid === pend.chosenLightUid);
        const darkC = pl.gy.find((c) => c.uid === action.cardUid);
        const bls = pl.hand.find((c) => c.uid === pend.cardUid);
        state.pending = null;
        if (!lightC || !darkC || !bls) return { ok: false, error: 'Missing BLS materials' };
        banishCard(state, lightC);
        banishCard(state, darkC);
        const slot = resolveSlot(pl.monsters, action.slot ?? pend.preferredSlot);
        placeMonsterOnField(state, player, bls, slot, 'ATK', true, 'special_bls');
        pl.summonedAnyThisTurn = true;
        onMonsterSummoned(state, player, bls, 'special');
        return { ok: true };
      }
    }

    case 'summon_priority': {
      state.pending = null;
      const m = findCardOnField(state, pend.cardUid)?.card;
      if (action.yes && m && canActivateIgnition(state, player, m)) {
        addLog(state, 'summon_priority_use', { player, cardId: m.cardId });
        beginMonsterIgnition(state, player, m, pend.summonContext);
      } else {
        openResponseWindow(state, opp(player), 'summon', pend.summonContext);
      }
      return { ok: true };
    }

    case 'response_window': {
      state.pending = null;
      if (action.pass || !action.cardUid) {
        if (!pend.passedOnce && state.chain.length > 0) {
          openResponseWindow(state, opp(player), 'chain', { ...pend.context, passedOnce: true });
        } else if (state.chain.length > 0) {
          resolveNextChainLink(state);
        } else {
          resumeContinuation(state);
        }
        return { ok: true };
      }
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid response card' };
      const loc = findCardAnywhere(state, action.cardUid);
      if (!loc) return { ok: false, error: 'Card not found' };
      const card = loc.card;
      if (loc.zone === 'hand') {
        const slot = findEmptySlot(pl.st);
        if (slot === -1) return { ok: false, error: 'No S/T space' };
        removeCardFromCurrentZone(state, card);
        card.zone = 'st';
        card.slot = slot;
        card.controller = player;
        card.faceUp = true;
        pl.st[slot] = card;
      } else {
        card.faceUp = true;
      }
      beginCardActivation(state, player, card, pend.timing, { ...pend.context, passedOnce: false });
      return { ok: true };
    }

    case 'select_target_monster': {
      if (action.cancel && !pend.chainContext && !pend.summonContext) {
        state.pending = null;
        return { ok: true };
      }
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid target' };
      state.pending = null;
      const p = pend.purpose;

      if (p === 'exiled_force') {
        const ef = findCardOnField(state, pend.sourceUid)?.card;
        if (ef) sendToGY(state, ef, 'tribute'); // Tribute as cost!
        state.chain.push({ type: 'ignition', player, cardUid: pend.sourceUid, cardId: 'exiled_force', targetUid: action.cardUid });
        addLog(state, 'activate', { player, cardId: 'exiled_force' });
        const timing = pend.summonContext ? 'summon' : 'chain';
        openResponseWindow(state, opp(player), timing, pend.summonContext || {});
      } else if (p === 'bls_banish') {
        const bls = findCardOnField(state, pend.sourceUid)?.card;
        if (bls) bls.blsUsedBanishTurn = state.turn;
        state.chain.push({ type: 'ignition', player, cardUid: pend.sourceUid, cardId: 'bls', targetUid: action.cardUid });
        addLog(state, 'activate', { player, cardId: 'bls' });
        const timing = pend.summonContext ? 'summon' : 'chain';
        openResponseWindow(state, opp(player), timing, pend.summonContext || {});
      } else {
        // Spell/Trap targeting monster (Change of Heart, Snatch Steal, Nobleman, Ring)
        state.chain.push({ type: 'card_effect', player, cardUid: pend.sourceUid, cardId: pend.sourceCardId, targetUid: action.cardUid });
        openResponseWindow(state, opp(player), 'chain', pend.chainContext || {});
      }
      return { ok: true };
    }

    case 'select_target_st': {
      if (action.cancel && !pend.chainContext && !pend.summonContext) {
        state.pending = null;
        return { ok: true };
      }
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid S/T target' };
      state.pending = null;
      if (pend.purpose === 'breaker_pop') {
        const br = findCardOnField(state, pend.sourceUid)?.card;
        if (br) br.counters = Math.max(0, br.counters - 1);
        state.chain.push({ type: 'ignition', player, cardUid: pend.sourceUid, cardId: 'breaker', targetUid: action.cardUid });
        addLog(state, 'activate', { player, cardId: 'breaker' });
        openResponseWindow(state, opp(player), 'chain', {});
      } else {
        state.chain.push({ type: 'card_effect', player, cardUid: pend.sourceUid, cardId: pend.sourceCardId, targetUid: action.cardUid });
        openResponseWindow(state, opp(player), 'chain', pend.chainContext || {});
      }
      return { ok: true };
    }

    case 'select_discard': {
      if (action.cancel && pend.purpose === 'tiv' && !pend.summonContext) {
        state.pending = null;
        return { ok: true };
      }
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid discard' };
      const dc = pl.hand.find((c) => c.uid === action.cardUid);
      if (dc) {
        sendToGY(state, dc, 'discard');
        addLog(state, 'hand_discard', { player, cardId: dc.cardId });
      }
      if (pend.purpose === 'tiv') {
        // 04 Ruling: Can only declare a Race currently face-up on the field
        const racesSet = new Set();
        for (let side = 0; side < 2; side++) {
          for (const m of state.players[side].monsters) {
            if (m && m.faceUp) racesSet.add(getCardDef(m).race);
          }
        }
        state.pending = {
          type: 'select_tiv_race',
          player,
          sourceUid: pend.sourceUid,
          races: [...racesSet],
          summonContext: pend.summonContext,
        };
      } else if (pend.purpose === 'lightning_vortex') {
        state.pending = null;
        state.chain.push({ type: 'card_effect', player, cardUid: pend.sourceUid, cardId: 'lightning_vortex' });
        openResponseWindow(state, opp(player), 'chain', pend.chainContext || {});
      }
      return { ok: true };
    }

    case 'select_tiv_race': {
      if (!pend.races.includes(action.race)) return { ok: false, error: 'Invalid race' };
      state.pending = null;
      state.chain.push({ type: 'ignition', player, cardUid: pend.sourceUid, cardId: 'tiv', race: action.race });
      addLog(state, 'activate', { player, cardId: 'tiv', race: action.race });
      const timing = pend.summonContext ? 'summon' : 'chain';
      openResponseWindow(state, opp(player), timing, pend.summonContext || {});
      return { ok: true };
    }

    case 'select_revive': {
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid revive target' };
      state.pending = null;
      state.chain.push({ type: 'card_effect', player, cardUid: pend.sourceUid, cardId: pend.sourceCardId, targetUid: action.cardUid });
      openResponseWindow(state, opp(player), 'chain', pend.chainContext || {});
      return { ok: true };
    }

    case 'select_mof_target': {
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid MoF target' };
      state.pending = null;
      state.chain.push({ type: 'flip_effect', player, cardUid: pend.cardUid, cardId: 'mof', targetUid: action.cardUid });
      openResponseWindow(state, opp(player), 'summon', pend.afterContext || {});
      return { ok: true };
    }

    case 'select_mof_battle': {
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid MoF target' };
      state.pending = null;
      const spell = pl.gy.find((c) => c.uid === action.cardUid);
      if (spell) {
        returnToHand(state, spell);
        addLog(state, 'mof_recover', { player, cardId: spell.cardId });
      }
      if (state.battle) {
        continueAfterDamageCalc(state);
      } else {
        resumeContinuation(state);
      }
      return { ok: true };
    }

    case 'select_rota': {
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid ROTA choice' };
      state.pending = null;
      const w = pl.deck.find((c) => c.uid === action.cardUid);
      if (w) {
        returnToHand(state, w);
        pl.deck = shuffle(pl.deck);
        addLog(state, 'rota_search', { player, cardId: w.cardId });
      }
      resolveNextChainLink(state);
      return { ok: true };
    }

    case 'select_opp_hand': {
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid hand target' };
      state.pending = null;
      const target = op.hand.find((c) => c.uid === action.cardUid);
      if (target) {
        if (pend.sourceCardId === 'forceful_sentry') {
          removeCardFromCurrentZone(state, target);
          resetFieldFlags(target);
          target.zone = 'deck';
          op.deck.push(target);
          op.deck = shuffle(op.deck);
          addLog(state, 'sentry_return', { player, cardId: target.cardId });
        } else {
          sendToGY(state, target, 'discard');
          addLog(state, 'confiscation_discard', { player, cardId: target.cardId });
        }
      }
      resolveNextChainLink(state);
      return { ok: true };
    }

    case 'painful_pick5': {
      if (action.cardUids && Array.isArray(action.cardUids) && action.cardUids.length === 5) {
        const unique = [...new Set(action.cardUids)].filter((u) => pend.validUids.includes(u));
        if (unique.length !== 5) return { ok: false, error: 'Need 5 unique deck cards' };
        state.pending = {
          type: 'painful_opp_pick1',
          player: opp(player),
          activator: player,
          revealedUids: unique,
        };
        return { ok: true };
      }
      return { ok: false, error: 'Provide 5 cardUids' };
    }

    case 'painful_opp_pick1': {
      if (!pend.revealedUids.includes(action.cardUid)) return { ok: false, error: 'Invalid Painful Choice card' };
      const act = pend.activator;
      const actPl = state.players[act];
      state.pending = null;
      for (const uid of pend.revealedUids) {
        const c = actPl.deck.find((x) => x.uid === uid);
        if (!c) continue;
        if (uid === action.cardUid) {
          returnToHand(state, c);
          addLog(state, 'painful_add', { player: act, cardId: c.cardId });
        } else {
          sendToGY(state, c, 'effect');
        }
      }
      actPl.deck = shuffle(actPl.deck);
      resolveNextChainLink(state);
      return { ok: true };
    }

    case 'dust_set': {
      state.pending = null;
      if (!action.pass && action.cardUid && pend.validUids.includes(action.cardUid)) {
        const c = pl.hand.find((x) => x.uid === action.cardUid);
        const slot = findEmptySlot(pl.st);
        if (c && slot !== -1) {
          removeCardFromCurrentZone(state, c);
          c.zone = 'st';
          c.slot = slot;
          c.controller = player;
          c.faceUp = false;
          c.setTurn = state.turn;
          pl.st[slot] = c;
          addLog(state, 'set_st', { player });
        }
      }
      resolveNextChainLink(state);
      return { ok: true };
    }

    case 'select_attack_target': {
      if (action.cancel) {
        state.pending = null;
        return { ok: true };
      }
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid attack target' };
      state.pending = null;
      startAttackDeclaration(state, player, pend.attackerUid, action.cardUid);
      return { ok: true };
    }

    case 'select_attack_target_replay': {
      if (!pend.validUids.includes(action.cardUid)) return { ok: false, error: 'Invalid replay target' };
      state.pending = null;
      if (state.battle) {
        const t = findCardOnField(state, action.cardUid)?.card;
        state.battle.targetUid = action.cardUid;
        state.battle.defenderWasFaceDown = t ? !t.faceUp : false;
        resumeBattleAfterDeclaration(state);
      }
      return { ok: true };
    }

    case 'exarion_pierce': {
      state.pending = null;
      if (action.yes && state.battle) {
        const m = findCardOnField(state, pend.cardUid)?.card;
        if (m) {
          m.exarionPenaltyTurn = state.turn;
          state.battle.exarionPiercing = true;
          addLog(state, 'exarion_pierce', { player });
        }
      }
      enterDamageStep(state);
      return { ok: true };
    }

    case 'lily_boost': {
      state.pending = null;
      if (action.yes && state.battle) {
        changeLP(state, player, -2000);
        if (state.winner !== null) return { ok: true };
        state.battle.lilyBoostUid = pend.cardUid;
        addLog(state, 'lily_boost', { player });
      }
      enterDamageStep(state);
      return { ok: true };
    }

    case 'don_choice': {
      state.pending = null;
      if (action.choice === 'mill') {
        const tp = state.players[pend.targetPlayer];
        let milled = 0;
        for (let i = 0; i < 2; i++) {
          if (tp.deck.length > 0) {
            const top = tp.deck.pop();
            top.zone = 'gy';
            tp.gy.push(top);
            milled++;
          }
        }
        addLog(state, 'don_mill', { player, count: milled });
      } else {
        discardRandomCard(state, pend.targetPlayer);
      }
      continueAfterDamageCalc(state);
      return { ok: true };
    }

    case 'kycoo_banish': {
      state.pending = null;
      const uids = (action.cardUids || []).slice(0, 2);
      const targetPl = state.players[pend.targetPlayer];
      for (const uid of uids) {
        const c = targetPl.gy.find((x) => x.uid === uid);
        if (c) {
          banishCard(state, c);
          addLog(state, 'kycoo_banish', { player, cardId: c.cardId });
        }
      }
      continueAfterDamageCalc(state);
      return { ok: true };
    }

    case 'ddwl_banish': {
      state.pending = null;
      if (action.yes) {
        const selfM = findCardOnField(state, pend.selfUid)?.card;
        const otherM = findCardOnField(state, pend.otherUid)?.card;
        if (selfM) banishCard(state, selfM);
        if (otherM) banishCard(state, otherM);
        if (state.battle) {
          state.battle.attackerDestroyed = false;
          state.battle.defenderDestroyed = false;
        }
        addLog(state, 'ddwl_banish', { player, other: otherM?.cardId });
      }
      continueAfterDamageCalc(state);
      return { ok: true };
    }

    default:
      return { ok: false, error: `Unhandled pending type: ${pend.type}` };
  }
}

function resumeContinuation(state) {
  if (state.winner !== null || state.pending) return;
  const cont = state.continuation;
  if (!cont) return;

  if (cont.type === 'battle_after_declaration') {
    state.continuation = null;
    resumeBattleAfterDeclaration(state);
    return;
  }

  if (cont.type === 'pending_flips') {
    if (cont.list.length === 0) {
      state.continuation = null;
      return;
    }
    const next = cont.list.shift();
    const loc = findCardOnField(state, next.uid);
    if (!loc) {
      resumeContinuation(state);
      return;
    }
    if (loc.card.cardId === 'fiber_jar') {
      executeFiberJar(state, next.player);
      return;
    }
    if (loc.card.cardId === 'mof') {
      const spells = state.players[next.player].gy.filter((c) => getCardDef(c).kind === 'spell');
      if (spells.length > 0) {
        state.pending = { type: 'select_mof_battle', player: next.player, validUids: spells.map((c) => c.uid) };
        return;
      }
    }
    resumeContinuation(state);
  }
}

// ==================== PLAYER-MASKED VIEW (ANTI-CHEAT FOR PVP!) ====================

export function getPlayerView(state, viewerPlayer) {
  const o = opp(viewerPlayer);
  const maskCard = (c) => ({ uid: c.uid, hidden: true, owner: c.owner, controller: c.controller, zone: c.zone, slot: c.slot, pos: c.pos, faceUp: false });

  const clonePlayer = (pIdx) => {
    const pl = state.players[pIdx];
    const isSelf = pIdx === viewerPlayer;
    const revealingOppHand =
      !isSelf &&
      state.pending &&
      state.pending.type === 'select_opp_hand' &&
      state.pending.player === viewerPlayer;

    return {
      lp: pl.lp,
      deckCount: pl.deck.length,
      // Only include full deck to self when Painful Choice / ROTA needs it
      deck:
        isSelf && state.pending && state.pending.player === viewerPlayer && ['painful_pick5', 'select_rota'].includes(state.pending.type)
          ? pl.deck
          : undefined,
      hand: isSelf || revealingOppHand ? pl.hand : pl.hand.map(maskCard),
      handCount: pl.hand.length,
      monsters: pl.monsters.map((m) => {
        if (!m) return null;
        if (m.faceUp || isSelf) return { ...m, effectiveAtk: getEffectiveAtk(state, m), effectiveDef: getEffectiveDef(state, m) };
        return maskCard(m);
      }),
      st: pl.st.map((s) => {
        if (!s) return null;
        if (s.faceUp || isSelf) return s;
        return maskCard(s);
      }),
      gy: pl.gy,
      banished: pl.banished,
      normalSummonedThisTurn: pl.normalSummonedThisTurn,
      scapegoatUsedThisTurn: pl.scapegoatUsedThisTurn,
    };
  };

  // Reveal Painful Choice 5 cards to opponent when they must pick 1
  let painfulCards = null;
  if (state.pending && state.pending.type === 'painful_opp_pick1' && state.pending.player === viewerPlayer) {
    const actDeck = state.players[state.pending.activator].deck;
    painfulCards = state.pending.revealedUids.map((u) => actDeck.find((c) => c.uid === u)).filter(Boolean);
  }

  return {
    version: state.version,
    turn: state.turn,
    turnPlayer: state.turnPlayer,
    phase: state.phase,
    winner: state.winner,
    winReason: state.winReason,
    viewerPlayer,
    jinzoActive: isJinzoActive(state),
    players: [clonePlayer(0), clonePlayer(1)],
    chain: state.chain.map((cl, idx) => ({
      link: idx + 1,
      player: cl.player,
      cardId: cl.cardId,
      cardUid: cl.cardUid,
      targetUid: cl.targetUid || null,
      race: cl.race || null,
    })),
    pending: state.pending ? { ...state.pending, painfulCards } : null,
    battle: state.battle,
    legalActions: getLegalMainActions(state, viewerPlayer),
    log: state.log.slice(-40),
    lastEvent: state.lastEvent,
  };
}
