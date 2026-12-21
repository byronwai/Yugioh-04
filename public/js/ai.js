// Yu-Gi-Oh! 04 Format Tactical AI
// Understands Summon Priority, backrow baiting, hand control, Chaos/BLS setup, and battle math.

import { CARDS } from './cards.js';
import {
  opp,
  getCardDef,
  getEffectiveAtk,
  getEffectiveDef,
  getLegalMainActions,
  findCardOnField,
  isSwordsBlocking,
} from './engine.js';

const CARD_VALUE = {
  bls: 100,
  pot_of_greed: 98,
  forceful_sentry: 92,
  confiscation: 88,
  heavy_storm: 86,
  change_of_heart: 84,
  snatch_steal: 84,
  jinzo: 82,
  tiv: 80,
  breaker: 78,
  ring: 76,
  torrential: 75,
  lightning_vortex: 74,
  call_of_haunted: 72,
  premature_burial: 72,
  ddwl: 70,
  bottomless: 68,
  rota: 67,
  parshath: 66,
  exiled_force: 65,
  swords: 64,
  mst: 63,
  kycoo: 62,
  exarion: 60,
  sakuretsu: 59,
  lily: 58,
  scapegoat: 57,
  blade_knight: 56,
  mof: 55,
  don_zaloog: 54,
  dust_tornado: 52,
  reaper: 50,
  painful_choice: 48,
  fiber_jar: 46,
  nobleman: 44,
  serpent: 35,
};

function val(card) {
  return CARD_VALUE[card?.cardId] || 40;
}

export function chooseAiAction(state, aiPlayer, difficulty = 'duelist') {
  if (state.winner !== null) return null;

  // 1. Handle Pending Prompts
  if (state.pending) {
    if (state.pending.player !== aiPlayer) return null;
    return decidePending(state, aiPlayer, state.pending, difficulty);
  }

  // 2. Open Game State
  if (state.turnPlayer !== aiPlayer) return null;
  const actions = getLegalMainActions(state, aiPlayer);
  if (actions.length === 0) return null;

  return decideMainAction(state, aiPlayer, actions, difficulty);
}

function decidePending(state, ai, pend, diff) {
  const pl = state.players[ai];
  const op = state.players[opp(ai)];

  switch (pend.type) {
    case 'serpent_return':
      return { yes: true };

    case 'hand_limit_discard': {
      // Prefer discarding Sinister Serpent, else lowest value card
      const serp = pl.hand.find((c) => c.cardId === 'serpent');
      if (serp) return { cardUid: serp.uid };
      const sorted = [...pl.hand].sort((a, b) => val(a) - val(b));
      return { cardUid: sorted[0].uid };
    }

    case 'select_tribute': {
      const cands = pend.validUids.map((u) => findCardOnField(state, u)?.card).filter(Boolean);
      // Prefer tributing stolen monster (tempControl or Snatch Steal!), else weakest monster
      cands.sort((a, b) => {
        const aStolen = a.owner !== ai ? -1000 : 0;
        const bStolen = b.owner !== ai ? -1000 : 0;
        return aStolen - bStolen || getEffectiveAtk(state, a) - getEffectiveAtk(state, b);
      });
      return { cardUid: cands[0].uid };
    }

    case 'select_bls_cost': {
      const cands = pend.validUids.map((u) => pl.gy.find((c) => c.uid === u)).filter(Boolean);
      // Banish least revivable card first
      cands.sort((a, b) => val(a) - val(b));
      return { cardUid: cands[0].uid };
    }

    case 'summon_priority': {
      // Novice AI rarely leverages 2004 Summon Priority; Master AI leverages it optimally!
      if (diff === 'novice') return { yes: Math.random() < 0.25 && op.monsters.some((m) => m !== null) };
      const oppMonsters = op.monsters.filter((m) => m !== null);
      if (pend.cardId === 'exiled_force') {
        return { yes: oppMonsters.length > 0 };
      }
      if (pend.cardId === 'tiv') {
        const oppFaceUp = oppMonsters.filter((m) => m.faceUp);
        return { yes: oppFaceUp.length > 0 && (pl.hand.some((c) => c.cardId === 'serpent') || oppFaceUp.some((m) => getEffectiveAtk(state, m) >= (diff === 'master' ? 1400 : 1600))) };
      }
      if (pend.cardId === 'bls') {
        const oppBackrow = op.st.filter((s) => s !== null).length;
        const bigOpp = oppMonsters.some((m) => !m.faceUp || getEffectiveAtk(state, m) >= 2400 || m.cardId === 'reaper' || m.cardId === 'ddwl');
        const lethalAttack = oppMonsters.length === 0 && op.lp <= 3000;
        if (lethalAttack) return { yes: false };
        return { yes: oppMonsters.length > 0 && (bigOpp || (diff === 'master' && oppBackrow > 0)) };
      }
      if (pend.cardId === 'breaker') {
        return { yes: op.st.some((s) => s !== null) };
      }
      return { yes: false };
    }

    case 'response_window': {
      const cands = pend.validUids.map((u) => {
        const s = pl.st.find((x) => x && x.uid === u) || pl.hand.find((x) => x && x.uid === u);
        return s;
      }).filter(Boolean);

      // Novice AI passes ~40% of reactive trap opportunities to give beginners breathing room
      if (diff === 'novice' && Math.random() < 0.42) {
        return { pass: true };
      }

      // Sakuretsu on attack
      const sak = cands.find((c) => c.cardId === 'sakuretsu');
      if (sak && pend.timing === 'attack') {
        const atkM = findCardOnField(state, pend.context.attackerUid)?.card;
        const threshold = diff === 'master' ? 1300 : 1500;
        if (atkM && (getEffectiveAtk(state, atkM) >= threshold || atkM.cardId === 'reaper' || atkM.cardId === 'lily')) {
          return { cardUid: sak.uid };
        }
      }

      // Bottomless on 1500+ summon
      const bth = cands.find((c) => c.cardId === 'bottomless');
      if (bth && pend.timing === 'summon') {
        const summoned = findCardOnField(state, pend.context.summonedUid)?.card;
        if (diff !== 'novice' || (summoned && getEffectiveAtk(state, summoned) >= 1800)) {
          return { cardUid: bth.uid };
        }
      }

      // Call of the Haunted -> Master AI chains Call to revive Jinzo and negate opponent Traps!
      const call = cands.find((c) => c.cardId === 'call_of_haunted');
      if (call) {
        const hasJinzoInGy = pl.gy.some((c) => c.cardId === 'jinzo');
        const topChain = state.chain[state.chain.length - 1];
        if (diff === 'master' && hasJinzoInGy && topChain && topChain.player !== ai && getCardDef(topChain.cardId)?.kind === 'trap') {
          return { cardUid: call.uid };
        }
        // Or block lethal direct attack
        if (pend.timing === 'attack' && pl.monsters.every((m) => !m) && op.monsters.some((m) => m && getEffectiveAtk(state, m) >= pl.lp)) {
          return { cardUid: call.uid };
        }
      }

      // Scapegoat to block direct attack or chain to MST/Heavy Storm
      const goat = cands.find((c) => c.cardId === 'scapegoat');
      if (goat) {
        const topChain = state.chain[state.chain.length - 1];
        if (diff !== 'novice' && topChain && ['heavy_storm', 'mst', 'dust_tornado', 'breaker'].includes(topChain.cardId)) {
          return { cardUid: goat.uid };
        }
        if (pend.timing === 'attack' && pl.monsters.every((m) => !m)) {
          return { cardUid: goat.uid };
        }
      }

      // Torrential Tribute when opponent has more/stronger monsters
      const tt = cands.find((c) => c.cardId === 'torrential');
      if (tt && pend.timing === 'summon') {
        const myM = pl.monsters.filter((m) => m && !m.isToken).length;
        const oppM = op.monsters.filter((m) => m).length;
        const summoned = findCardOnField(state, pend.context.summonedUid)?.card;
        if (oppM > myM || (summoned && getEffectiveAtk(state, summoned) >= 2400 && myM <= 1)) {
          return { cardUid: tt.uid };
        }
      }

      // Ring of Destruction (Pre-Errata!)
      const ring = cands.find((c) => c.cardId === 'ring');
      if (ring) {
        const allFaceUp = [...pl.monsters, ...op.monsters].filter((m) => m && m.faceUp);
        // Check lethal win! (Duelist & Master spot lethal; Master also spots emergency draw if facing lethal!)
        const winTarget = allFaceUp.find((m) => {
          const a = getEffectiveAtk(state, m);
          return a >= op.lp && a < pl.lp;
        });
        if (winTarget && diff !== 'novice') return { cardUid: ring.uid };
        if (pend.timing === 'attack' || pend.timing === 'summon') {
          const oppBig = op.monsters.find((m) => m && m.faceUp && getEffectiveAtk(state, m) >= 1900 && getEffectiveAtk(state, m) < pl.lp - 800);
          if (oppBig) return { cardUid: ring.uid };
        }
      }

      // MST / Dust Tornado chained to opponent's Equip/Continuous/Swords!
      const stPop = cands.find((c) => c.cardId === 'mst' || c.cardId === 'dust_tornado');
      if (stPop && diff !== 'novice') {
        const topChain = state.chain[state.chain.length - 1];
        if (topChain && topChain.player !== ai && ['premature_burial', 'call_of_haunted', 'snatch_steal', 'swords'].includes(topChain.cardId)) {
          return { cardUid: stPop.uid };
        }
      }

      return { pass: true };
    }

    case 'select_target_monster': {
      const oppTargets = pend.validUids
        .map((u) => findCardOnField(state, u))
        .filter((loc) => loc && loc.player === opp(ai));
      const allTargets = pend.validUids.map((u) => findCardOnField(state, u)).filter(Boolean);

      if (pend.purpose === 'ring') {
        // Lethal first!
        const lethal = allTargets.find((loc) => {
          const a = getEffectiveAtk(state, loc.card);
          return a >= op.lp && a < pl.lp;
        });
        if (lethal) return { cardUid: lethal.card.uid };
        const oppSafe = oppTargets.filter((loc) => getEffectiveAtk(state, loc.card) < pl.lp);
        if (oppSafe.length > 0) {
          oppSafe.sort((a, b) => getEffectiveAtk(state, b.card) - getEffectiveAtk(state, a.card));
          return { cardUid: oppSafe[0].card.uid };
        }
        allTargets.sort((a, b) => getEffectiveAtk(state, a.card) - getEffectiveAtk(state, b.card));
        return { cardUid: allTargets[0].card.uid };
      }

      const pool = oppTargets.length > 0 ? oppTargets : allTargets;
      pool.sort((a, b) => {
        const score = (loc) => {
          if (!loc.card.faceUp) return 1700;
          return getEffectiveAtk(state, loc.card) + (loc.card.cardId === 'reaper' ? 1600 : 0) + (loc.card.cardId === 'jinzo' ? 600 : 0);
        };
        return score(b) - score(a);
      });
      return { cardUid: pool[0].card.uid };
    }

    case 'select_target_st': {
      const oppSt = pend.validUids.map((u) => findCardOnField(state, u)).filter((l) => l && l.player === opp(ai));
      const pool = oppSt.length > 0 ? oppSt : pend.validUids.map((u) => findCardOnField(state, u)).filter(Boolean);
      // Prioritize face-up continuous/equip/swords!
      pool.sort((a, b) => {
        const prio = (l) => {
          if (!l.card.faceUp) return 50;
          if (['snatch_steal', 'premature_burial', 'call_of_haunted', 'swords'].includes(l.card.cardId)) return 100;
          return 10;
        };
        return prio(b) - prio(a);
      });
      return { cardUid: pool[0].card.uid };
    }

    case 'select_discard': {
      const cands = pend.validUids.map((u) => pl.hand.find((c) => c.uid === u)).filter(Boolean);
      const serp = cands.find((c) => c.cardId === 'serpent');
      if (serp) return { cardUid: serp.uid };
      cands.sort((a, b) => val(a) - val(b));
      return { cardUid: cands[0].uid };
    }

    case 'select_tiv_race': {
      // Pick the race with the highest net value on opponent's board vs own board
      let bestRace = pend.races[0];
      let bestScore = -99999;
      for (const r of pend.races) {
        let s = 0;
        for (const m of op.monsters) if (m && m.faceUp && getCardDef(m).race === r) s += getEffectiveAtk(state, m) + 500;
        for (const m of pl.monsters) if (m && m.faceUp && getCardDef(m).race === r) s -= getEffectiveAtk(state, m) + 400;
        if (s > bestScore) {
          bestScore = s;
          bestRace = r;
        }
      }
      return { race: bestRace };
    }

    case 'select_revive': {
      const cands = pend.validUids.map((u) => pl.gy.find((c) => c.uid === u)).filter(Boolean);
      // Never revive Spirit Reaper if another target exists (it self-destructs!)
      const nonReaper = cands.filter((c) => c.cardId !== 'reaper');
      const pool = nonReaper.length > 0 ? nonReaper : cands;
      // If reviving in response to opponent's trap, pick Jinzo!
      const topChain = state.chain[state.chain.length - 1];
      if (topChain && topChain.player !== ai && getCardDef(topChain.cardId)?.kind === 'trap') {
        const jinzo = pool.find((c) => c.cardId === 'jinzo');
        if (jinzo) return { cardUid: jinzo.uid };
      }
      pool.sort((a, b) => val(b) - val(a));
      return { cardUid: pool[0].uid };
    }

    case 'select_mof_target':
    case 'select_mof_battle': {
      const cands = pend.validUids.map((u) => pl.gy.find((c) => c.uid === u)).filter(Boolean);
      cands.sort((a, b) => val(b) - val(a));
      return { cardUid: cands[0].uid };
    }

    case 'select_rota': {
      const cands = pend.validUids.map((u) => pl.deck.find((c) => c.uid === u)).filter(Boolean);
      // If opponent has big/face-down monster -> Exiled Force or DDWL; if empty field -> Don Zaloog or Blade Knight
      const oppM = op.monsters.filter((m) => m !== null);
      if (oppM.length === 0) {
        const don = cands.find((c) => c.cardId === 'don_zaloog');
        if (don) return { cardUid: don.uid };
      }
      if (oppM.some((m) => !m.faceUp || getEffectiveAtk(state, m) >= 1900)) {
        const ef = cands.find((c) => c.cardId === 'exiled_force');
        if (ef) return { cardUid: ef.uid };
      }
      const ddwl = cands.find((c) => c.cardId === 'ddwl');
      if (ddwl) return { cardUid: ddwl.uid };
      return { cardUid: cands[0].uid };
    }

    case 'select_opp_hand': {
      const cands = pend.validUids.map((u) => op.hand.find((c) => c.uid === u)).filter(Boolean);
      // Don't discard Sinister Serpent with Confiscation if other cards exist!
      const pool = pend.sourceCardId === 'confiscation' && cands.length > 1
        ? cands.filter((c) => c.cardId !== 'serpent')
        : cands;
      pool.sort((a, b) => val(b) - val(a));
      return { cardUid: pool[0].uid };
    }

    case 'painful_pick5': {
      // Pick Serpent + Light + Dark + high value Spells (for MoF) / revivable monsters
      const deck = [...pl.deck];
      const priorityIds = ['serpent', 'pot_of_greed', 'heavy_storm', 'bls', 'jinzo', 'ddwl', 'kycoo', 'exiled_force', 'tiv', 'change_of_heart'];
      deck.sort((a, b) => {
        const aiIdx = priorityIds.indexOf(a.cardId);
        const biIdx = priorityIds.indexOf(b.cardId);
        const sa = aiIdx === -1 ? val(a) : 200 - aiIdx;
        const sb = biIdx === -1 ? val(b) : 200 - biIdx;
        return sb - sa;
      });
      return { cardUids: deck.slice(0, 5).map((c) => c.uid) };
    }

    case 'painful_opp_pick1': {
      const actDeck = state.players[pend.activator].deck;
      const cands = pend.revealedUids.map((u) => actDeck.find((c) => c.uid === u)).filter(Boolean);
      // Give opponent the least immediately dangerous card (avoid giving Pot of Greed / BLS / Heavy Storm)
      cands.sort((a, b) => val(a) - val(b));
      return { cardUid: cands[0].uid };
    }

    case 'dust_set': {
      const traps = pend.validUids.map((u) => pl.hand.find((c) => c.uid === u)).filter((c) => c && (getCardDef(c).kind === 'trap' || getCardDef(c).subtype === 'quick'));
      if (traps.length > 0 && op.st.filter((s) => s).length < 3) {
        return { cardUid: traps[0].uid };
      }
      return { pass: true };
    }

    case 'select_attack_target':
    case 'select_attack_target_replay': {
      const attacker = findCardOnField(state, pend.attackerUid)?.card;
      const atkVal = getEffectiveAtk(state, attacker);
      const targets = pend.validUids.map((u) => findCardOnField(state, u)?.card).filter(Boolean);
      // Score each target
      targets.sort((a, b) => scoreAttackTarget(state, attacker, atkVal, b) - scoreAttackTarget(state, attacker, atkVal, a));
      return { cardUid: targets[0].uid };
    }

    case 'exarion_pierce': {
      const target = state.battle?.targetUid ? findCardOnField(state, state.battle.targetUid)?.card : null;
      if (target && target.faceUp && getEffectiveDef(state, target) < 1400) return { yes: true };
      return { yes: false };
    }

    case 'lily_boost': {
      const b = state.battle;
      if (!b) return { yes: false };
      const isAtk = b.attackerPlayer === ai;
      const other = isAtk ? (b.targetUid ? findCardOnField(state, b.targetUid)?.card : null) : findCardOnField(state, b.attackerUid)?.card;
      if (!other) {
        // Direct attack for 3400!
        return { yes: op.lp <= 3400 || pl.lp >= 4200 };
      }
      const otherStat = other.pos === 'ATK' ? getEffectiveAtk(state, other) : getEffectiveDef(state, other);
      return { yes: otherStat >= 400 && otherStat < 3400 && (pl.lp > 2800 || otherStat >= 1900) };
    }

    case 'don_choice':
      return { choice: op.hand.length > 0 ? 'discard' : 'mill' };

    case 'kycoo_banish': {
      const targetGy = state.players[pend.targetPlayer].gy;
      const cands = pend.validUids.map((u) => targetGy.find((c) => c.uid === u)).filter(Boolean);
      // Banish Serpent, Jinzo, BLS, LIGHT/DARK monsters first!
      cands.sort((a, b) => {
        const s = (c) => (c.cardId === 'serpent' ? 200 : val(c) + (['LIGHT', 'DARK'].includes(getCardDef(c).attribute) ? 30 : 0));
        return s(b) - s(a);
      });
      return { cardUids: cands.slice(0, 2).map((c) => c.uid) };
    }

    case 'ddwl_banish': {
      const other = findCardOnField(state, pend.otherUid)?.card;
      if (!other) return { yes: false };
      const shouldBanish =
        other.cardId === 'fiber_jar' ||
        other.cardId === 'reaper' ||
        other.cardId === 'serpent' ||
        getEffectiveAtk(state, other) >= 1600 ||
        getEffectiveDef(state, other) >= 1600;
      return { yes: shouldBanish };
    }

    default:
      return { pass: true };
  }
}

function scoreAttackTarget(state, attacker, atkVal, target) {
  if (!target.faceUp) {
    // Blade Knight loves attacking face-downs; strong monsters prefer clearing face-up threats first
    return attacker?.cardId === 'blade_knight' ? 1200 : 400;
  }
  if (target.pos === 'ATK') {
    const tAtk = getEffectiveAtk(state, target);
    if (attacker?.cardId === 'lily' && state.players[attacker.controller].lp > 2000 && tAtk < 3400) return 2000 + tAtk;
    if (atkVal > tAtk) return 1500 + (atkVal - tAtk) + tAtk * 0.4;
    if (attacker?.cardId === 'ddwl' && tAtk >= 1800) return 1400 + tAtk;
    return -1000;
  } else {
    const tDef = getEffectiveDef(state, target);
    if (target.isToken) return attacker?.cardId === 'parshath' ? 2200 : 900;
    if (atkVal > tDef) return 1100 + tDef * 0.3;
    return -800;
  }
}

function decideMainAction(state, ai, actions, diff) {
  const pl = state.players[ai];
  const op = state.players[opp(ai)];
  const oppMonsters = op.monsters.filter((m) => m !== null);
  const oppFaceUp = oppMonsters.filter((m) => m.faceUp);
  const oppST = op.st.filter((s) => s !== null);
  const myST = pl.st.filter((s) => s !== null);

  if (state.phase === 'MP1' || state.phase === 'MP2') {
    // Master AI checks free Ring of Destruction lethal right in MP1/MP2!
    if (diff === 'master') {
      const freeRing = actions.find((x) => x.type === 'activate_trap_free' && findHandOrStCard(pl, x.cardUid)?.cardId === 'ring');
      if (freeRing) {
        const allFU = [...pl.monsters, ...op.monsters].filter((m) => m && m.faceUp);
        if (allFU.some((m) => getEffectiveAtk(state, m) >= op.lp && getEffectiveAtk(state, m) < pl.lp)) {
          return freeRing;
        }
      }
    }

    // 1. Free advantage spells first! (Novice may delay hand-control spells slightly)
    const freeOrder = diff === 'novice' ? ['pot_of_greed', 'rota'] : ['pot_of_greed', 'forceful_sentry', 'confiscation', 'rota'];
    for (const id of freeOrder) {
      const a = actions.find((x) => x.type === 'activate_spell' && findHandOrStCard(pl, x.cardUid)?.cardId === id);
      if (a) return a;
    }

    // 2. Heavy Storm if opponent has more backrow than AI (or Swords/Snatch)
    const heavy = actions.find((x) => x.type === 'activate_spell' && findHandOrStCard(pl, x.cardUid)?.cardId === 'heavy_storm');
    if (heavy && (oppST.length > myST.length || op.st.some((s) => s && s.faceUp && ['swords', 'snatch_steal'].includes(s.cardId)))) {
      return heavy;
    }

    // 3. Nobleman of Crossout on opponent's face-down monster
    const nob = actions.find((x) => x.type === 'activate_spell' && findHandOrStCard(pl, x.cardUid)?.cardId === 'nobleman');
    if (nob && op.monsters.some((m) => m && !m.faceUp)) return nob;

    // 4. Painful Choice early if GY lacks Light/Dark for Chaos setup
    const painful = actions.find((x) => x.type === 'activate_spell' && findHandOrStCard(pl, x.cardUid)?.cardId === 'painful_choice');
    if (painful && pl.deck.length >= 16) return painful;

    // 5. Lightning Vortex if opponent has 2+ face-up monsters (or 1 huge monster) & AI has Serpent or 3+ hand
    const vortex = actions.find((x) => x.type === 'activate_spell' && findHandOrStCard(pl, x.cardUid)?.cardId === 'lightning_vortex');
    if (vortex && (oppFaceUp.length >= 2 || oppFaceUp.some((m) => getEffectiveAtk(state, m) >= 2400)) && (pl.hand.some((c) => c.cardId === 'serpent') || pl.hand.length >= 3)) {
      return vortex;
    }

    // 6. Monster Ignitions on field (Breaker pop backrow, BLS banish threat, Exiled Force, TIV)
    for (const a of actions.filter((x) => x.type === 'activate_ignition')) {
      const m = findCardOnField(state, a.cardUid)?.card;
      if (!m) continue;
      if (m.cardId === 'breaker' && oppST.length > 0) return a;
      if (m.cardId === 'exiled_force' && oppMonsters.length > 0) return a;
      if (m.cardId === 'bls' && oppMonsters.some((x) => !x.faceUp || getEffectiveAtk(state, x) >= 2400 || x.cardId === 'reaper')) return a;
      if (m.cardId === 'tiv' && oppFaceUp.length > 0 && pl.hand.some((c) => c.cardId === 'serpent')) return a;
    }

    // 7. Flip summon Magician of Faith (if spell in GY) or Fiber Jar (if losing hard!)
    for (const a of actions.filter((x) => x.type === 'flip_summon')) {
      const m = findCardOnField(state, a.cardUid)?.card;
      if (!m) continue;
      if (m.cardId === 'mof' && pl.gy.some((c) => getCardDef(c).kind === 'spell')) return a;
      if (m.cardId === 'fiber_jar' && (oppMonsters.length >= 2 || pl.hand.length <= 1)) return a;
      if (!getCardDef(m).isFlip && getEffectiveAtk(state, m) >= 1400 && oppMonsters.every((x) => !x.faceUp || getEffectiveAtk(state, x) < getEffectiveAtk(state, m))) {
        return a;
      }
    }

    // 8. Change of Heart / Snatch Steal in MP1 (to attack or Tribute for Jinzo/Parshath!)
    if (state.phase === 'MP1') {
      const snatch = actions.find((x) => x.type === 'activate_spell' && findHandOrStCard(pl, x.cardUid)?.cardId === 'snatch_steal');
      if (snatch && oppFaceUp.some((m) => m.cardId !== 'reaper' && getEffectiveAtk(state, m) >= 1400)) return snatch;
      const coh = actions.find((x) => x.type === 'activate_spell' && findHandOrStCard(pl, x.cardUid)?.cardId === 'change_of_heart');
      if (coh && oppMonsters.length > 0 && (state.turn > 1 || pl.hand.some((c) => (getCardDef(c).tributes || 0) > 0))) return coh;
    }

    // 9. Special Summon BLS!
    const blsSummon = actions.find((x) => x.type === 'special_summon_bls');
    if (blsSummon) return blsSummon;

    // 10. Premature Burial if good monster in GY
    const prem = actions.find((x) => x.type === 'activate_spell' && findHandOrStCard(pl, x.cardUid)?.cardId === 'premature_burial');
    if (prem && pl.gy.some((c) => getCardDef(c).kind === 'monster' && c.cardId !== 'reaper' && (getCardDef(c).atk >= 1600 || c.cardId === 'exiled_force' || c.cardId === 'tiv')) && pl.lp > 1800) {
      return prem;
    }

    // 11. Normal / Tribute Summon or Set
    if (!pl.normalSummonedThisTurn && state.phase === 'MP1') {
      // Tribute Jinzo or Parshath if we stole a monster or have weak tribute fodder
      const tribSummons = actions.filter((x) => x.type === 'tribute_summon');
      if (tribSummons.length > 0) {
        const hasCheapFodder = pl.monsters.some((m) => m && !m.isToken && (m.owner !== ai || getEffectiveAtk(state, m) <= 1000));
        if (hasCheapFodder) {
          const jinzoAct = tribSummons.find((a) => findHandOrStCard(pl, a.cardUid)?.cardId === 'jinzo');
          return jinzoAct || tribSummons[0];
        }
      }

      // Evaluate Lv4 normal summon vs set
      const normals = actions.filter((x) => x.type === 'normal_summon');
      const sets = actions.filter((x) => x.type === 'set_monster');
      const maxOppAtk = Math.max(0, ...oppFaceUp.map((m) => getEffectiveAtk(state, m)));

      // Exiled Force if opponent has a strong monster
      const efSummon = normals.find((a) => findHandOrStCard(pl, a.cardUid)?.cardId === 'exiled_force');
      if (efSummon && oppMonsters.length > 0 && (maxOppAtk >= 1800 || oppMonsters.some((m) => !m.faceUp))) {
        return efSummon;
      }

      // Breaker if opponent has backrow
      const brSummon = normals.find((a) => findHandOrStCard(pl, a.cardUid)?.cardId === 'breaker');
      if (brSummon && oppST.length > 0) return brSummon;

      // Best attacker that can beat opponent's board (or attack Turn 2+)
      if (state.turn > 1) {
        const attackers = normals
          .map((a) => ({ a, c: findHandOrStCard(pl, a.cardUid) }))
          .filter(({ c }) => c && !getCardDef(c).isFlip && c.cardId !== 'serpent' && c.cardId !== 'reaper' && c.cardId !== 'exiled_force')
          .sort((x, y) => {
            const ax = x.c.cardId === 'lily' && pl.lp > 2600 ? 3400 : getCardDef(x.c).atk;
            const ay = y.c.cardId === 'lily' && pl.lp > 2600 ? 3400 : getCardDef(y.c).atk;
            return ay - ax;
          });

        if (attackers.length > 0) {
          const best = attackers[0];
          const bestAtk = best.c.cardId === 'lily' && pl.lp > 2600 ? 3400 : getCardDef(best.c).atk;
          if (bestAtk >= maxOppAtk || best.c.cardId === 'ddwl') {
            return best.a;
          }
        }
      }

      // Defensive Set (Flip monster, Reaper, Serpent, DDWL, Exarion on Turn 1 or behind)
      const setPriority = ['mof', 'fiber_jar', 'reaper', 'ddwl', 'exarion', 'serpent', 'don_zaloog', 'lily'];
      for (const id of setPriority) {
        const s = sets.find((a) => findHandOrStCard(pl, a.cardUid)?.cardId === id);
        if (s) {
          if (id === 'mof' && !pl.gy.some((c) => getCardDef(c).kind === 'spell') && state.turn > 1) continue;
          return s;
        }
      }
      if (normals.length > 0 && state.turn === 1) {
        // Turn 1: summon high ATK or set defensive monster
        const turn1Beat = normals
          .map((a) => ({ a, c: findHandOrStCard(pl, a.cardUid) }))
          .sort((x, y) => getCardDef(y.c).atk - getCardDef(x.c).atk)[0];
        if (turn1Beat && getCardDef(turn1Beat.c).atk >= 1800) return turn1Beat.a;
        if (sets.length > 0) return sets[0];
      }
    }

    // 12. Swords of Revealing Light if opponent has strong board and AI has no answer
    const swords = actions.find((x) => x.type === 'activate_spell' && findHandOrStCard(pl, x.cardUid)?.cardId === 'swords');
    if (swords && oppMonsters.length > 0 && pl.monsters.filter((m) => m).length < oppMonsters.length && !pl.st.some((s) => s && s.cardId === 'swords')) {
      return swords;
    }

    // 13. Enter Battle Phase if AI has a good attack!
    const toBp = actions.find((x) => x.type === 'to_bp');
    if (toBp && hasProfitableAttack(state, ai)) {
      return toBp;
    }

    // 14. Set Traps & Quick-Plays (Master plays strictly around Heavy Storm; Novice sets more loosely)
    const maxBackrow = diff === 'master' ? (pl.hand.length > 5 ? 3 : 2) : diff === 'novice' ? 1 : (pl.hand.length > 5 ? 4 : 2);
    if (myST.length < maxBackrow) {
      const setStActs = actions.filter((x) => x.type === 'set_st');
      const trapPrio = ['ring', 'bottomless', 'sakuretsu', 'torrential', 'scapegoat', 'call_of_haunted', 'mst', 'dust_tornado'];
      for (const id of trapPrio) {
        const act = setStActs.find((a) => findHandOrStCard(pl, a.cardUid)?.cardId === id);
        if (act) return act;
      }
    }

    // 15. End Turn
    return actions.find((x) => x.type === 'end_turn') || actions[0];
  }

  // Battle Phase
  if (state.phase === 'BP') {
    // Master AI uses Battle Phase Call of the Haunted / Ring for surprise lethal push!
    if (diff === 'master') {
      const bpRing = actions.find((x) => x.type === 'activate_bp_st' && findHandOrStCard(pl, x.cardUid)?.cardId === 'ring');
      if (bpRing) {
        const allFU = [...pl.monsters, ...op.monsters].filter((m) => m && m.faceUp);
        if (allFU.some((m) => getEffectiveAtk(state, m) >= op.lp && getEffectiveAtk(state, m) < pl.lp)) {
          return bpRing;
        }
      }
      const bpCall = actions.find((x) => x.type === 'activate_bp_st' && findHandOrStCard(pl, x.cardUid)?.cardId === 'call_of_haunted');
      if (bpCall && oppMonsters.length === 0 && pl.gy.some((c) => getCardDef(c).kind === 'monster' && c.cardId !== 'reaper' && (getCardDef(c).atk >= op.lp || (c.cardId === 'lily' && pl.lp > 2000 && op.lp <= 3400)))) {
        return bpCall;
      }
    }
    const atkActions = actions.filter((x) => x.type === 'declare_attack');
    for (const a of atkActions) {
      const m = findCardOnField(state, a.cardUid)?.card;
      if (m && shouldMonsterAttack(state, ai, m)) {
        return a;
      }
    }
    return actions.find((x) => x.type === 'to_mp2') || actions.find((x) => x.type === 'end_turn') || actions[0];
  }

  return actions[0];
}

function findHandOrStCard(pl, uid) {
  return pl.hand.find((c) => c.uid === uid) || pl.st.find((s) => s && s.uid === uid);
}

function shouldMonsterAttack(state, ai, m) {
  const op = state.players[opp(ai)];
  const oppMonsters = op.monsters.filter((x) => x !== null);
  const atkVal = getEffectiveAtk(state, m);
  if (oppMonsters.length === 0) {
    return atkVal > 0 || m.cardId === 'reaper';
  }
  if (m.cardId === 'lily' && state.players[ai].lp > 2400) return true;
  if (m.cardId === 'ddwl' && oppMonsters.some((x) => x.faceUp && getEffectiveAtk(state, x) >= 1600)) return true;
  for (const t of oppMonsters) {
    if (!t.faceUp) {
      if (atkVal >= 1400) return true;
    } else if (t.pos === 'ATK') {
      if (atkVal > getEffectiveAtk(state, t)) return true;
    } else {
      if (atkVal > getEffectiveDef(state, t)) return true;
    }
  }
  return false;
}

function hasProfitableAttack(state, ai) {
  if (state.turn === 1 || isSwordsBlocking(state, ai)) return false;
  const pl = state.players[ai];
  return pl.monsters.some((m) => m && m.faceUp && m.pos === 'ATK' && m.blsUsedBanishTurn !== state.turn && shouldMonsterAttack(state, ai, m));
}
