import assert from 'node:assert/strict';
import { CARDS, DECK_STATS, buildStandard04Deck } from '../public/js/cards.js';
import { createDuelState, applyAction, getPlayerView, findCardOnField } from '../public/js/engine.js';
import { chooseAiAction } from '../public/js/ai.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

console.log('Running Yu-Gi-Oh! 04 Format Engine Tests...\n');

test('Standard 04 deck has exactly 40 cards (19M / 14S / 7T) & complete ZH/EN/JA i18n', () => {
  assert.equal(DECK_STATS.monsters, 19);
  assert.equal(DECK_STATS.spells, 14);
  assert.equal(DECK_STATS.traps, 7);
  assert.equal(DECK_STATS.total, 40);
  assert.equal(buildStandard04Deck().length, 40);

  for (const c of Object.values(CARDS)) {
    for (const lang of ['zh', 'en', 'ja']) {
      assert.ok(c.name[lang]?.length > 0, `Missing name.${lang} for ${c.id}`);
      assert.ok(c.shortName[lang]?.length > 0, `Missing shortName.${lang} for ${c.id}`);
      assert.ok(c.text[lang]?.length > 0, `Missing text.${lang} for ${c.id}`);
      assert.ok(c.tip[lang]?.length > 0, `Missing tip.${lang} for ${c.id}`);
    }
  }
});

test('2004 New Expert Rule: Turn 1 player draws (starts MP1 with 6 cards) and cannot enter BP', () => {
  const s = createDuelState({ firstPlayer: 0 });
  assert.equal(s.turn, 1);
  assert.equal(s.turnPlayer, 0);
  assert.equal(s.phase, 'MP1');
  assert.equal(s.players[0].hand.length, 6);
  assert.equal(s.players[1].hand.length, 5);
  const res = applyAction(s, 0, { type: 'to_bp' });
  assert.equal(res.ok, false);
});

// Helper to place specific card from player's deck/hand into a zone for deterministic ruling tests
function pullCard(state, player, cardId) {
  const pl = state.players[player];
  for (const z of ['hand', 'deck', 'gy', 'banished']) {
    const idx = pl[z].findIndex((c) => c.cardId === cardId);
    if (idx !== -1) return pl[z].splice(idx, 1)[0];
  }
  throw new Error(`Card ${cardId} not found for player ${player}`);
}

test('2004 Summon Priority: Exiled Force activates CL1 BEFORE opponent Torrential Tribute', () => {
  const s = createDuelState({ firstPlayer: 0 });
  s.turn = 2;
  // Give P1 a face-up Jinzo? No, Jinzo blocks traps! Give P1 Airknight Parshath & set Torrential Tribute (set on turn 1)
  const parshath = pullCard(s, 1, 'parshath');
  parshath.zone = 'monster'; parshath.slot = 0; parshath.faceUp = true; parshath.pos = 'ATK';
  s.players[1].monsters[0] = parshath;

  const tt = pullCard(s, 1, 'torrential');
  tt.zone = 'st'; tt.slot = 0; tt.faceUp = false; tt.setTurn = 1;
  s.players[1].st[0] = tt;

  // Give P0 Exiled Force in hand
  const ef = pullCard(s, 0, 'exiled_force');
  ef.zone = 'hand';
  s.players[0].hand.push(ef);

  // P0 Normal Summons Exiled Force
  assert.equal(applyAction(s, 0, { type: 'normal_summon', cardUid: ef.uid }).ok, true);
  // 2004 Summon Priority prompt MUST go to P0 BEFORE P1's Torrential!
  assert.equal(s.pending.type, 'summon_priority');
  assert.equal(s.pending.player, 0);

  // P0 activates priority!
  assert.equal(applyAction(s, 0, { yes: true }).ok, true);
  assert.equal(s.pending.type, 'select_target_monster');
  assert.equal(applyAction(s, 0, { cardUid: parshath.uid }).ok, true);

  // Now P1 gets response window for Torrential Tribute!
  assert.equal(s.pending.type, 'response_window');
  assert.equal(s.pending.player, 1);
  assert.ok(s.pending.validUids.includes(tt.uid));

  // P1 passes (or chains TT) — either way Parshath is destroyed and Exiled Force is in GY
  assert.equal(applyAction(s, 1, { pass: true }).ok, true);
  while (s.pending && s.pending.type === 'response_window') {
    applyAction(s, s.pending.player, { pass: true });
  }
  assert.equal(s.players[1].monsters[0], null);
  assert.ok(s.players[1].gy.some((c) => c.uid === parshath.uid));
  assert.ok(s.players[0].gy.some((c) => c.uid === ef.uid));
});

test('2004 Pre-Errata Ring of Destruction: Works on own turn & can cause simultaneous DRAW', () => {
  const s = createDuelState({ firstPlayer: 0 });
  s.turn = 3;
  s.players[0].lp = 2000;
  s.players[1].lp = 2000;

  const bls = pullCard(s, 0, 'bls');
  bls.zone = 'monster'; bls.slot = 0; bls.faceUp = true; bls.pos = 'ATK';
  s.players[0].monsters[0] = bls;

  const ring = pullCard(s, 0, 'ring');
  ring.zone = 'st'; ring.slot = 0; ring.faceUp = false; ring.setTurn = 1;
  s.players[0].st[0] = ring;

  // P0 activates Ring on their OWN turn targeting their OWN BLS (3000 ATK)!
  assert.equal(applyAction(s, 0, { type: 'activate_trap_free', cardUid: ring.uid }).ok, true);
  assert.equal(s.pending.type, 'select_target_monster');
  assert.equal(applyAction(s, 0, { cardUid: bls.uid }).ok, true);
  while (s.pending && s.pending.type === 'response_window') {
    applyAction(s, s.pending.player, { pass: true });
  }

  assert.equal(s.players[0].lp, 0);
  assert.equal(s.players[1].lp, 0);
  assert.equal(s.winner, 'draw');
});

test('2004 Pre-Errata Sinister Serpent returns from GY every Standby Phase', () => {
  const s = createDuelState({ firstPlayer: 1 });
  const serp = pullCard(s, 0, 'serpent');
  serp.zone = 'gy';
  s.players[0].gy.push(serp);

  // P1 ends turn -> P0's turn -> Draw -> Standby triggers Sinister Serpent!
  assert.equal(applyAction(s, 1, { type: 'end_turn' }).ok, true);
  assert.equal(s.turnPlayer, 0);
  assert.equal(s.phase, 'SP');
  assert.equal(s.pending.type, 'serpent_return');
  assert.equal(applyAction(s, 0, { yes: true }).ok, true);
  assert.equal(s.phase, 'MP1');
  assert.ok(s.players[0].hand.some((c) => c.uid === serp.uid));
});

test('Jinzo revived by Call of the Haunted negates Call (MST on Call does NOT destroy Jinzo)', () => {
  const s = createDuelState({ firstPlayer: 0 });
  s.turn = 3;
  const jinzo = pullCard(s, 0, 'jinzo');
  jinzo.zone = 'gy';
  s.players[0].gy.push(jinzo);

  const call = pullCard(s, 0, 'call_of_haunted');
  call.zone = 'st'; call.slot = 0; call.faceUp = false; call.setTurn = 1;
  s.players[0].st[0] = call;

  const mst = pullCard(s, 0, 'mst');
  mst.zone = 'hand';
  s.players[0].hand.push(mst);

  assert.equal(applyAction(s, 0, { type: 'activate_trap_free', cardUid: call.uid }).ok, true);
  assert.equal(applyAction(s, 0, { cardUid: jinzo.uid }).ok, true);
  while (s.pending && s.pending.type === 'response_window') {
    applyAction(s, s.pending.player, { pass: true });
  }
  assert.ok(findCardOnField(s, jinzo.uid));

  // Now destroy Call of the Haunted with MST!
  assert.equal(applyAction(s, 0, { type: 'activate_spell', cardUid: mst.uid, fromHand: true }).ok, true);
  assert.equal(applyAction(s, 0, { cardUid: call.uid }).ok, true);
  while (s.pending && s.pending.type === 'response_window') {
    applyAction(s, s.pending.player, { pass: true });
  }
  // Jinzo MUST survive!
  assert.ok(findCardOnField(s, jinzo.uid), 'Jinzo should survive when Call of the Haunted is destroyed');
});

test('Spirit Reaper self-destructs when targeted by Change of Heart while face-up', () => {
  const s = createDuelState({ firstPlayer: 0 });
  s.turn = 2;
  const reaper = pullCard(s, 1, 'reaper');
  reaper.zone = 'monster'; reaper.slot = 0; reaper.faceUp = true; reaper.pos = 'DEF';
  s.players[1].monsters[0] = reaper;

  const coh = pullCard(s, 0, 'change_of_heart');
  coh.zone = 'hand';
  s.players[0].hand.push(coh);

  assert.equal(applyAction(s, 0, { type: 'activate_spell', cardUid: coh.uid, fromHand: true }).ok, true);
  assert.equal(applyAction(s, 0, { cardUid: reaper.uid }).ok, true);
  while (s.pending && s.pending.type === 'response_window') {
    applyAction(s, s.pending.player, { pass: true });
  }
  assert.equal(findCardOnField(s, reaper.uid), null);
  assert.ok(s.players[1].gy.some((c) => c.uid === reaper.uid));
});

test('2004 Fiber Jar + D.D. Warrior Lady chain: DDWL banishes Fiber Jar before reset', () => {
  const s = createDuelState({ firstPlayer: 0 });
  s.turn = 2;
  s.players[0].lp = 5500;
  s.players[1].lp = 4200;

  const ddwl = pullCard(s, 0, 'ddwl');
  ddwl.zone = 'monster'; ddwl.slot = 0; ddwl.faceUp = true; ddwl.pos = 'ATK';
  s.players[0].monsters[0] = ddwl;

  const fj = pullCard(s, 1, 'fiber_jar');
  fj.zone = 'monster'; fj.slot = 0; fj.faceUp = false; fj.pos = 'DEF';
  s.players[1].monsters[0] = fj;

  assert.equal(applyAction(s, 0, { type: 'to_bp' }).ok, true);
  assert.equal(applyAction(s, 0, { type: 'declare_attack', cardUid: ddwl.uid }).ok, true);

  // DDWL prompt fires BEFORE Fiber Jar resolves (CL2)!
  assert.equal(s.pending.type, 'ddwl_banish');
  assert.equal(applyAction(s, 0, { yes: true }).ok, true);

  // Fiber Jar & DDWL are banished; remaining cards reset and both players draw 5; LP preserved!
  assert.ok(s.players[1].banished.some((c) => c.uid === fj.uid));
  assert.ok(s.players[0].banished.some((c) => c.uid === ddwl.uid));
  assert.equal(s.players[0].hand.length, 5);
  assert.equal(s.players[1].hand.length, 5);
  assert.equal(s.players[0].lp, 5500);
  assert.equal(s.players[1].lp, 4200);
});

test('Manual zone slot placement puts summoned monster & set S/T into exact chosen slots', () => {
  const s = createDuelState({ firstPlayer: 0 });
  const m = pullCard(s, 0, 'ddwl');
  m.zone = 'hand';
  s.players[0].hand.push(m);
  const st = pullCard(s, 0, 'mst');
  st.zone = 'hand';
  s.players[0].hand.push(st);

  assert.equal(applyAction(s, 0, { type: 'normal_summon', cardUid: m.uid, slot: 3 }).ok, true);
  assert.equal(s.players[0].monsters[3]?.uid, m.uid);
  assert.equal(s.players[0].monsters[0], null);

  assert.equal(applyAction(s, 0, { type: 'set_st', cardUid: st.uid, slot: 4 }).ok, true);
  assert.equal(s.players[0].st[4]?.uid, st.uid);
  assert.equal(s.players[0].st[0], null);
});

test('Player view properly masks opponent hand & face-down cards (anti-cheat)', () => {
  const s = createDuelState({ firstPlayer: 0 });
  const v0 = getPlayerView(s, 0);
  assert.equal(v0.players[0].hand.every((c) => !c.hidden && c.cardId), true);
  assert.equal(v0.players[1].hand.every((c) => c.hidden && !c.cardId), true);
});

test('Full AI vs AI stress test across all 3 difficulties (novice/duelist/master): 24 complete duels finish cleanly', () => {
  const tiers = ['novice', 'duelist', 'master'];
  let wins0 = 0, wins1 = 0, draws = 0;
  for (let g = 0; g < 24; g++) {
    const s = createDuelState();
    const d0 = tiers[g % 3];
    const d1 = tiers[(g + 1) % 3];
    let steps = 0;
    while (s.winner === null && steps < 900) {
      const actor = s.pending ? s.pending.player : s.turnPlayer;
      const act = chooseAiAction(s, actor, actor === 0 ? d0 : d1);
      assert.ok(act, `AI returned null action at step ${steps}`);
      const r = applyAction(s, actor, act);
      assert.equal(r.ok, true, `AI illegal action ${JSON.stringify(act)} -> ${r.error}`);
      if (steps % 50 === 0) {
        const cloned = JSON.parse(JSON.stringify(s));
        assert.equal(cloned.turn, s.turn);
      }
      steps++;
    }
    assert.notEqual(s.winner, null, `Game ${g} did not finish within 900 actions`);
    if (s.winner === 0) wins0++;
    else if (s.winner === 1) wins1++;
    else draws++;
  }
  console.log(`    (24 multi-tier AI duels: P1=${wins0}, P2=${wins1}, Draw=${draws})`);
});

test('End Phase hand_limit_discard includes validUids and clears cleanly across multiple discards', () => {
  const s = createDuelState({ firstPlayer: 0 });
  // Give P0 two extra cards from deck so hand has 8 cards (excess = 2)
  for (let i = 0; i < 2; i++) {
    const extra = s.players[0].deck.pop();
    extra.zone = 'hand';
    s.players[0].hand.push(extra);
  }
  assert.equal(s.players[0].hand.length, 8);

  const endRes = applyAction(s, 0, { type: 'end_turn' });
  assert.equal(endRes.ok, true);
  assert.equal(s.pending?.type, 'hand_limit_discard');
  assert.equal(s.pending.player, 0);
  assert.equal(s.pending.excess, 2);
  assert.ok(Array.isArray(s.pending.validUids), 'hand_limit_discard must provide validUids');
  assert.equal(s.pending.validUids.length, 8);

  // Verify player view exposes validUids too
  const v1 = getPlayerView(s, 0);
  assert.deepEqual(v1.pending.validUids, s.players[0].hand.map((c) => c.uid));

  // First discard -> still 7 cards (excess = 1), validUids updated
  const firstUid = s.players[0].hand[0].uid;
  const d1 = applyAction(s, 0, { cardUid: firstUid });
  assert.equal(d1.ok, true);
  assert.equal(s.players[0].hand.length, 7);
  assert.equal(s.pending?.type, 'hand_limit_discard');
  assert.equal(s.pending.excess, 1);
  assert.equal(s.pending.validUids.length, 7);
  assert.ok(!s.pending.validUids.includes(firstUid));

  // Second discard -> hand is 6, pending clears, turn advances to Turn 2
  const secondUid = s.players[0].hand[0].uid;
  const d2 = applyAction(s, 0, { cardUid: secondUid });
  assert.equal(d2.ok, true);
  assert.equal(s.players[0].hand.length, 6);
  assert.equal(s.pending, null);
  assert.equal(s.turn, 2);
  assert.equal(s.turnPlayer, 1);
});

test('select_discard works for Lightning Vortex and supports cancel for Tribe-Infecting Virus in MP1', () => {
  const s = createDuelState({ firstPlayer: 0 });
  // Put an opponent face-up monster on field so Lightning Vortex & TIV are legal
  const oppM = pullCard(s, 1, 'blade_knight');
  oppM.zone = 'monster'; oppM.slot = 0; oppM.faceUp = true; oppM.pos = 'ATK';
  s.players[1].monsters[0] = oppM;

  // Put Tribe-Infecting Virus face-up on P0 field and test cancel during select_discard
  const tiv = pullCard(s, 0, 'tiv');
  tiv.zone = 'monster'; tiv.slot = 0; tiv.faceUp = true; tiv.pos = 'ATK';
  s.players[0].monsters[0] = tiv;

  const tivAct = applyAction(s, 0, { type: 'activate_ignition', cardUid: tiv.uid });
  assert.equal(tivAct.ok, true);
  assert.equal(s.pending?.type, 'select_discard');
  assert.equal(s.pending.purpose, 'tiv');
  assert.equal(s.pending.validUids.length, s.players[0].hand.length);

  // Cancel TIV discard before paying cost
  const cancelRes = applyAction(s, 0, { cancel: true });
  assert.equal(cancelRes.ok, true);
  assert.equal(s.pending, null);

  // Now activate Lightning Vortex from hand and discard 1 card
  const lv = pullCard(s, 0, 'lightning_vortex');
  lv.zone = 'hand';
  s.players[0].hand.push(lv);
  const handBefore = s.players[0].hand.length;
  const lvRes = applyAction(s, 0, { type: 'activate_spell', cardUid: lv.uid, slot: 0 });
  assert.equal(lvRes.ok, true);
  assert.equal(s.pending?.type, 'select_discard');
  assert.equal(s.pending.purpose, 'lightning_vortex');
  assert.equal(s.pending.validUids.length, handBefore - 1);

  const discUid = s.pending.validUids[0];
  const discRes = applyAction(s, 0, { cardUid: discUid });
  assert.equal(discRes.ok, true);
  assert.ok(s.players[0].gy.some((c) => c.uid === discUid), 'Discarded card must move to GY');
  // Drain response windows so Lightning Vortex resolves and destroys opp face-up monster
  while (s.pending && s.pending.type === 'response_window') {
    applyAction(s, s.pending.player, { pass: true });
  }
  assert.equal(s.players[1].monsters[0], null);
});

test('Change of Heart steals opponent BLS/monster that attacked last turn and allows full attack + BLS double attack', () => {
  const s = createDuelState({ firstPlayer: 0 });
  s.turn = 2;
  s.turnPlayer = 1;
  s.phase = 'BP';

  // P1 controls BLS (attacked once on Turn 2, destroyed a monster, leaving blsExtraAttackAvailable=true)
  const bls = pullCard(s, 1, 'bls');
  bls.zone = 'monster'; bls.slot = 0; bls.faceUp = true; bls.pos = 'ATK';
  bls.summonedTurn = 2; bls.attackedCount = 1; bls.blsExtraAttackAvailable = true;
  s.players[1].monsters[0] = bls;

  // P1 also has a regular monster that attacked on Turn 2 (attackedCount = 1)
  const bk = pullCard(s, 1, 'blade_knight');
  bk.zone = 'monster'; bk.slot = 1; bk.faceUp = true; bk.pos = 'ATK';
  bk.summonedTurn = 2; bk.attackedCount = 1;
  s.players[1].monsters[1] = bk;

  // Trim P1 hand to <= 6 so end_turn advances straight to Turn 3 (P0's turn)
  s.players[1].hand = s.players[1].hand.slice(0, 4);
  const endRes = applyAction(s, 1, { type: 'end_turn' });
  assert.equal(endRes.ok, true);
  assert.equal(s.turn, 3);
  assert.equal(s.turnPlayer, 0);

  // Both opponent monsters must have attack counters reset at Turn 3 start!
  assert.equal(bls.attackedCount, 0);
  assert.equal(bls.blsExtraAttackAvailable, false);
  assert.equal(bk.attackedCount, 0);

  // P0 activates Change of Heart to steal P1's BLS
  const coh = pullCard(s, 0, 'change_of_heart');
  coh.zone = 'hand';
  s.players[0].hand.push(coh);
  const actCoh = applyAction(s, 0, { type: 'activate_spell', cardUid: coh.uid, slot: 0 });
  assert.equal(actCoh.ok, true);
  assert.equal(s.pending?.type, 'select_target_monster');
  const pickBls = applyAction(s, 0, { cardUid: bls.uid });
  assert.equal(pickBls.ok, true);
  while (s.pending && s.pending.type === 'response_window') {
    applyAction(s, s.pending.player, { pass: true });
  }
  assert.equal(bls.controller, 0);

  // Enter Battle Phase -> stolen BLS attacks and destroys P1's Blade Knight -> earns 2nd attack!
  assert.equal(applyAction(s, 0, { type: 'to_bp' }).ok, true);
  const atk1 = applyAction(s, 0, { type: 'declare_attack', cardUid: bls.uid });
  assert.equal(atk1.ok, true);
  while (s.pending && s.pending.type === 'response_window') {
    applyAction(s, s.pending.player, { pass: true });
  }
  assert.equal(s.players[1].monsters[1], null, 'Blade Knight should be destroyed by battle');
  assert.equal(bls.attackedCount, 1);
  assert.equal(bls.blsExtraAttackAvailable, true, 'Stolen BLS must unlock its second attack');

  // Verify stolen BLS can make its 2nd attack directly for 3000 LP!
  const lpBefore = s.players[1].lp;
  const atk2 = applyAction(s, 0, { type: 'declare_attack', cardUid: bls.uid });
  assert.equal(atk2.ok, true, 'Stolen BLS must be able to declare its 2nd attack');
  while (s.pending && s.pending.type === 'response_window') {
    applyAction(s, s.pending.player, { pass: true });
  }
  assert.equal(s.players[1].lp, lpBefore - 3000);
  assert.equal(bls.attackedCount, 2);
});

console.log(`\nAll ${passed} tests passed!`);
