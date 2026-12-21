// Yu-Gi-Oh! 04 Format (2004 New Expert Rules) Complete 40-Card Mirror Deck Database
// Reference: https://theygopedia.blogspot.com/2021/01/04.html

export const ATTRIBUTES = {
  LIGHT: { zh: '光', en: 'LIGHT', ja: '光', color: '#f4d03f' },
  DARK: { zh: '闇', en: 'DARK', ja: '闇', color: '#9b59b6' },
  EARTH: { zh: '地', en: 'EARTH', ja: '地', color: '#c88a4b' },
  WATER: { zh: '水', en: 'WATER', ja: '水', color: '#3498db' },
  FIRE: { zh: '炎', en: 'FIRE', ja: '炎', color: '#e74c3c' },
  WIND: { zh: '風', en: 'WIND', ja: '風', color: '#2ecc71' },
};

export const RACES = {
  Warrior: { zh: '戰士族', en: 'Warrior', ja: '戦士族' },
  Machine: { zh: '機械族', en: 'Machine', ja: '機械族' },
  Fairy: { zh: '天使族', en: 'Fairy', ja: '天使族' },
  'Beast-Warrior': { zh: '獸戰士族', en: 'Beast-Warrior', ja: '獣戦士族' },
  Spellcaster: { zh: '魔法使族', en: 'Spellcaster', ja: '魔法使い族' },
  Aqua: { zh: '水族', en: 'Aqua', ja: '水族' },
  Plant: { zh: '植物族', en: 'Plant', ja: '植物族' },
  Zombie: { zh: '不死族', en: 'Zombie', ja: 'アンデット族' },
  Reptile: { zh: '爬蟲類族', en: 'Reptile', ja: '爬虫類族' },
  Beast: { zh: '獸族', en: 'Beast', ja: '獣族' },
};

export const SPELL_SUBTYPES = {
  normal: { zh: '通常魔法', en: 'Normal Spell', ja: '通常魔法' },
  quick: { zh: '速攻魔法', en: 'Quick-Play Spell', ja: '速攻魔法' },
  equip: { zh: '裝備魔法', en: 'Equip Spell', ja: '装備魔法' },
};

export const TRAP_SUBTYPES = {
  normal: { zh: '通常陷阱', en: 'Normal Trap', ja: '通常罠' },
  continuous: { zh: '永續陷阱', en: 'Continuous Trap', ja: '永続罠' },
};

export const CARDS = {
  // ==================== MONSTERS (19) ====================
  bls: {
    id: 'bls',
    count: 1,
    kind: 'monster',
    attribute: 'LIGHT',
    race: 'Warrior',
    level: 8,
    atk: 3000,
    def: 2500,
    specialOnly: true,
    hasIgnition: true,
    palette: ['#f6d365', '#4a1c6b', '#1b2845'],
    name: {
      zh: '混沌士兵－開闢的使者－',
      en: 'Black Luster Soldier - Envoy of the Beginning',
      ja: 'カオス・ソルジャー －開闢の使者－',
    },
    shortName: {
      zh: '開闢的使者',
      en: 'BLS - Envoy',
      ja: '開闢の使者',
    },
    text: {
      zh: '此卡不能通常召喚。從我方墓地把光屬性和闇屬性怪獸各1體除外的場合才能特殊召喚。此卡的①②效果1回合僅能使用其中1個。\n①：以場上1體怪獸為對象才能發動。該怪獸除外。此效果發動的回合，此卡不能攻擊。\n②：此卡攻擊破壞對方怪獸時才能發動。此卡僅再1次可以繼續攻擊。',
      en: 'Cannot be Normal Summoned/Set. Must first be Special Summoned (from your hand) by banishing 1 LIGHT and 1 DARK monster from your GY. Once per turn, you can activate 1 of these effects:\n● Target 1 monster on the field; banish it. This card cannot attack the turn you activate this effect.\n● If this attacking card destroys an opponent\'s monster by battle: It can make a second attack in a row.',
      ja: 'このカードは通常召喚できない。自分の墓地の光属性と闇属性モンスターを１体ずつゲームから除外して特殊召喚する。自分のターンに１度だけ、次の効果から１つを選択して発動する事ができる。\n●フィールド上に存在するモンスター１体をゲームから除外する。この効果を発動する場合、このターンこのカードは攻撃する事ができない。\n●このカードが戦闘によって相手モンスターを破壊した場合、もう一度だけ続けて攻撃を行う事ができる。',
    },
    tip: {
      zh: '04環境王牌！利用「召喚優先權」，特召成功當下可直接宣言除外1體怪獸，即使對手連鎖奈落或激流也不會虧牌。',
      en: 'Ace of 04 Format! With 2004 Summon Priority, you can immediately declare its banish effect on summon before Bottomless or Torrential can chain.',
      ja: '04環境のエース！起動効果の優先権により、特殊召喚成功時に即座に除外効果を宣言でき、奈落や激流葬を撃たれても損しにくい。',
    },
  },

  jinzo: {
    id: 'jinzo',
    count: 1,
    kind: 'monster',
    attribute: 'DARK',
    race: 'Machine',
    level: 6,
    atk: 2400,
    def: 1500,
    tributes: 1,
    palette: ['#8e44ad', '#2c3e50', '#c0392b'],
    name: {
      zh: '人造人間－念力震懾者',
      en: 'Jinzo',
      ja: '人造人間－サイコ・ショッカー',
    },
    shortName: {
      zh: '人造人間',
      en: 'Jinzo',
      ja: 'サイコショッカー',
    },
    text: {
      zh: '①：只要此卡於怪獸區域表側表示存在，雙方不能發動場上陷阱卡的效果，場上的陷阱卡效果無效化。',
      en: 'Trap Cards, and their effects on the field, cannot be activated. Negate all Trap effects on the field.',
      ja: 'このカードがフィールド上に表側表示で存在する限り、罠カードを発動する事はできず、フィールド上の罠カードの効果は無効になる。',
    },
    tip: {
      zh: '完全封印雙方後台陷阱！搭配心變/強奪解放對方怪獸出場極強；被「活死人的呼喚聲」復活時會無效活死人，變成完全蘇生！',
      en: 'Locks down all Traps! Pairs great with Change of Heart/Snatch Steal. If revived by Call of the Haunted, Jinzo negates Call so destroying Call won\'t destroy Jinzo.',
      ja: '罠を完全封殺！心変わりや強奪で奪ったモンスターをリリースして出すのが強力。リビングデッドで蘇生すると自身で無効化し完全蘇生になる。',
    },
  },

  parshath: {
    id: 'parshath',
    count: 1,
    kind: 'monster',
    attribute: 'LIGHT',
    race: 'Fairy',
    level: 5,
    atk: 1900,
    def: 1400,
    tributes: 1,
    palette: ['#f9e79f', '#5dade2', '#ffffff'],
    name: {
      zh: '天空騎士 珀修斯',
      en: 'Airknight Parshath',
      ja: '天空騎士パーシアス',
    },
    shortName: {
      zh: '天空騎士',
      en: 'Parshath',
      ja: 'パーシアス',
    },
    text: {
      zh: '①：此卡向守備表示怪獸攻擊的場合，給予攻擊力超過那個守備力數值的戰鬥傷害。\n②：此卡給予對方戰鬥傷害時發動。我方從牌組抽1張卡。',
      en: 'If this card attacks a Defense Position monster, inflict piercing battle damage. If this card inflicts battle damage to your opponent: Draw 1 card.',
      ja: 'このカードが守備表示モンスターを攻撃した時、その守備力を攻撃力が越えていれば、その数値だけ相手ライフに戦闘ダメージを与える。このカードが相手ライフに戦闘ダメージを与えた時、自分のデッキからカードを１枚ドローする。',
    },
    tip: {
      zh: '貫穿＋抽牌！面對對手的「沉睡的綿羊」或「削魂的死靈」時威脅極大，打到就賺血又賺牌。',
      en: 'Piercing + Draw 1! Destroys Scapegoat tokens and Spirit Reaper stalls while generating huge card advantage.',
      ja: '貫通＋1ドロー！相手のスケープ・ゴートや削魂の死霊に対して圧倒的なプレッシャーを与える。',
    },
  },

  exarion: {
    id: 'exarion',
    count: 1,
    kind: 'monster',
    attribute: 'DARK',
    race: 'Beast-Warrior',
    level: 4,
    atk: 1800,
    def: 1900,
    palette: ['#5b2c6f', '#1f618d', '#d4ac0d'],
    name: {
      zh: '宇宙人馬',
      en: 'Exarion Universe',
      ja: 'イグザリオン・ユニバース',
    },
    shortName: {
      zh: '宇宙人馬',
      en: 'Exarion',
      ja: 'イグザリオン',
    },
    text: {
      zh: '①：此卡向守備表示怪獸攻擊的戰鬥步驟才能發動。直到回合結束，此卡攻擊力下降400，給予攻擊力超過守備力數值的戰鬥傷害。',
      en: 'During your Battle Step, if this card attacks a Defense Position monster: You can make this card lose 400 ATK until the end of this turn, and if it does, it inflicts piercing battle damage.',
      ja: '自分のバトルステップ時、このカードが守備表示モンスターを攻撃する場合に発動する事ができる。エンドフェイズ時までこのカードの攻撃力を４００ポイントダウンし、貫通ダメージを与える。',
    },
    tip: {
      zh: '04環境雙圍最優秀的下怪（1800/1900）。注意貫穿效果要在翻開蓋怪前的戰鬥步驟宣言，降到1400攻時小心撞到高守怪！',
      en: 'Best statline Lv4 in 04 (1800/1900). Declare piercing in Battle Step BEFORE face-down monsters flip—watch out for 1500+ DEF!',
      ja: '04環境最高クラスのステータス(1800/1900)。貫通効果は裏守備がめくれる前のバトルステップに宣言するため要注意。',
    },
  },

  kycoo: {
    id: 'kycoo',
    count: 1,
    kind: 'monster',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 4,
    atk: 1800,
    def: 700,
    palette: ['#2e4053', '#8e44ad', '#48c9b0'],
    name: {
      zh: '靈滅術師 空海',
      en: 'Kycoo the Ghost Destroyer',
      ja: '霊滅術師 カイクウ',
    },
    shortName: {
      zh: '靈滅術師',
      en: 'Kycoo',
      ja: 'カイクウ',
    },
    text: {
      zh: '①：此卡給予對方戰鬥傷害時，以對方墓地最多2體怪獸為對象才能發動。那些怪獸除外。\n②：只要此卡在場上表側表示存在，對方不能將雙方墓地的卡片除外。',
      en: 'When this card inflicts battle damage to your opponent: You can target up to 2 monsters in their GY; banish those targets. Your opponent cannot banish cards from either GY.',
      ja: 'このカードが相手ライフに戦闘ダメージを与えた時、相手の墓地に存在するモンスターを２体まで選択しゲームから除外する事ができる。このカードがフィールド上に表側表示で存在する限り、相手は墓地のカードをゲームから除外する事はできない。',
    },
    tip: {
      zh: '1800打點＋封印對方開闢特召！打中可直接挖掉對方墓地的殺手蛇與光闇怪獸（注意剛戰破的怪尚未進墓地）。',
      en: '1800 ATK + blocks opponent from summoning BLS! Banish their Sinister Serpent or Chaos fodder (the monster just destroyed by battle is not in GY yet).',
      ja: '1800打点＋相手の開闢を封殺！戦闘ダメージ時に相手のキラー・スネークや光・闇モンスターを除外できる。',
    },
  },

  tiv: {
    id: 'tiv',
    count: 1,
    kind: 'monster',
    attribute: 'WATER',
    race: 'Aqua',
    level: 4,
    atk: 1600,
    def: 1000,
    hasIgnition: true,
    palette: ['#1abc9c', '#154360', '#a3e4d7'],
    name: {
      zh: '同族感染病毒',
      en: 'Tribe-Infecting Virus',
      ja: '同族感染ウィルス',
    },
    shortName: {
      zh: '同族感染',
      en: 'Tribe Virus',
      ja: '同族感染',
    },
    text: {
      zh: '①：捨棄1張手牌，宣言1個種族才能發動。場上表側表示存在宣言的種族怪獸全部破壞。',
      en: 'Discard 1 card and declare 1 Monster Type; destroy all face-up monsters on the field with that Type.',
      ja: '手札を１枚捨て、モンスターの種族を１つ宣言して発動する。フィールド上に表側表示で存在する宣言した種族のモンスターを全て破壊する。',
    },
    tip: {
      zh: '沒有回合限制的強力清場！配合召喚優先權，進場就能確定炸掉對手大怪，與殺手蛇搭配堪稱無限炸場。',
      en: 'No once-per-turn limit! With Summon Priority, guaranteed to clear threats on summon. Combos infinitely with Sinister Serpent.',
      ja: 'ターン制限なしの全体除去！召喚優先権で着地即発動でき、キラー・スネークをコストにすれば手札消費ゼロ。',
    },
  },

  blade_knight: {
    id: 'blade_knight',
    count: 1,
    kind: 'monster',
    attribute: 'LIGHT',
    race: 'Warrior',
    level: 4,
    atk: 1600,
    def: 1000,
    palette: ['#f4d03f', '#7f8c8d', '#2980b9'],
    name: {
      zh: '鋼刀騎士',
      en: 'Blade Knight',
      ja: 'ブレイドナイト',
    },
    shortName: {
      zh: '鋼刀騎士',
      en: 'Blade Knight',
      ja: 'ブレイドナイト',
    },
    text: {
      zh: '①：我方手牌1張以下時，此卡攻擊力上升400。\n②：我方場上沒有此卡以外的怪獸存在的場合，此卡戰鬥破壞的反轉怪獸效果無效化。',
      en: 'Gain 400 ATK while you have 1 or less cards in your hand. If you control no other monsters, the effects of Flip monsters destroyed by battle with this card are negated.',
      ja: '自分の手札が１枚以下の場合、このカードの攻撃力は４００ポイントアップする。また、自分フィールド上にこのカード以外のモンスターが存在しない場合、このカードが戦闘によって破壊したリバース効果モンスターの効果は無効化される。',
    },
    tip: {
      zh: '專砍蓋著的神聖魔術師與樹壺！單站場時可無效被戰破的反轉效果，手牌≤1張時高達2000打點。',
      en: 'Flip-monster hunter! When alone on your field, negates Magician of Faith & Fiber Jar on battle destruction. Hits 2000 ATK with ≤1 card in hand.',
      ja: 'リバースモンスター対策の要！単騎なら聖なる魔術師やファイバーポッドの効果を無効化。手札1枚以下で攻撃力2000。',
    },
  },

  breaker: {
    id: 'breaker',
    count: 1,
    kind: 'monster',
    attribute: 'DARK',
    race: 'Spellcaster',
    level: 4,
    atk: 1600,
    def: 1000,
    hasIgnition: true,
    palette: ['#c0392b', '#4a235a', '#f1c40f'],
    name: {
      zh: '魔導戰士 破壞者',
      en: 'Breaker the Magical Warrior',
      ja: '魔導戦士 ブレイカー',
    },
    shortName: {
      zh: '魔導戰士',
      en: 'Breaker',
      ja: 'ブレイカー',
    },
    text: {
      zh: '①：此卡通常召喚成功的場合發動。給此卡放置1個魔力計數器（最多1個）。\n②：此卡攻擊力上升此卡放置的魔力計數器數量×300。\n③：取除此卡1個魔力計數器，以場上1張魔法・陷阱卡為對象才能發動。該卡破壞。',
      en: 'If this card is Normal Summoned: Place 1 Spell Counter on it (max. 1). Gains 300 ATK for each Spell Counter on it. You can remove 1 Spell Counter from this card, then target 1 Spell/Trap on the field; destroy that target.',
      ja: 'このカードが召喚に成功した時、このカードに魔力カウンターを１個置く（最大１個まで）。魔力カウンター１個につき、このカードの攻撃力は３００ポイントアップする。また、魔力カウンターを１個取り除く事で、フィールド上の魔法・罠カード１枚を破壊する。',
    },
    tip: {
      zh: '0換1拆後台神器，也能以1900打點進攻。注意他是「魔法使族」而非戰士族，不能被增援檢索！',
      en: 'Free Spell/Trap removal or a 1900 beater! Remember: despite its name, it is Spellcaster-Type, NOT Warrior (cannot be searched by ROTA).',
      ja: '0:1交換でバックを割れる万能下級。魔法使い族なので増援でサーチできない点に注意！',
    },
  },

  ddwl: {
    id: 'ddwl',
    count: 3,
    kind: 'monster',
    attribute: 'LIGHT',
    race: 'Warrior',
    level: 4,
    atk: 1500,
    def: 1600,
    palette: ['#5dade2', '#f7dc6f', '#1b4f72'],
    name: {
      zh: '異次元的女戰士',
      en: 'D.D. Warrior Lady',
      ja: '異次元の女戦士',
    },
    shortName: {
      zh: '異次元女戰士',
      en: 'D.D. Lady',
      ja: '異次元の女戦士',
    },
    text: {
      zh: '①：此卡與對方怪獸進行戰鬥的傷害計算後才能發動。此卡與該對方怪獸除外。',
      en: 'After damage calculation, when this card battles an opponent\'s monster: You can banish that monster, also banish this card.',
      ja: 'このカードが相手モンスターと戦闘を行った時、ダメージ計算後にその相手モンスターとこのカードをゲームから除外する事ができる。',
    },
    tip: {
      zh: '滿編3張的04最強解場下怪！可與開闢、人造人或死靈同歸於盡，砍到樹壺時更能作為C2先將樹壺除外！',
      en: '3-of staple! Trades 1-for-1 with BLS, Jinzo, or Spirit Reaper. Against Fiber Jar, chains as CL2 to banish Fiber Jar before it shuffles back!',
      ja: '3枚投入の万能除去下級！開闢や死霊も道連れにでき、ファイバーポッドを殴った際はチェーン2で先に除外可能。',
    },
  },

  don_zaloog: {
    id: 'don_zaloog',
    count: 1,
    kind: 'monster',
    attribute: 'DARK',
    race: 'Warrior',
    level: 4,
    atk: 1400,
    def: 1500,
    palette: ['#2c3e50', '#b7950b', '#7b241c'],
    name: {
      zh: '首領 查路特',
      en: 'Don Zaloog',
      ja: '首領・ザルーグ',
    },
    shortName: {
      zh: '首領查路特',
      en: 'Don Zaloog',
      ja: 'ザルーグ',
    },
    text: {
      zh: '①：此卡給予對方戰鬥傷害時，可從以下效果選1個發動：\n●隨機選對方1張手牌捨棄。\n●從對方牌組上方把2張卡送去墓地。',
      en: 'When this card inflicts battle damage to your opponent: You can activate 1 of these effects;\n● Discard 1 random card from their hand.\n● Send the top 2 cards of their Deck to the GY.',
      ja: 'このカードが相手ライフに戦闘ダメージを与えた時、次の効果から１つを選択して発動する事ができる。\n●相手の手札をランダムに１枚捨てる。\n●相手のデッキの上からカードを２枚墓地へ送る。',
    },
    tip: {
      zh: '1400攻剛好閃過「奈落的落穴」！1500守又能擋異次元女戰士，還可被增援檢索，打中就削對手手牌。',
      en: '1400 ATK dodges Bottomless Trap Hole! 1500 DEF blocks D.D. Warrior Lady, searchable by ROTA, and shreds opponent\'s hand.',
      ja: '攻撃力1400で奈落を回避しつつ、守備1500で女戦士も止められる。増援対応の優秀なハンデスアタッカー。',
    },
  },

  exiled_force: {
    id: 'exiled_force',
    count: 1,
    kind: 'monster',
    attribute: 'EARTH',
    race: 'Warrior',
    level: 4,
    atk: 1000,
    def: 1000,
    hasIgnition: true,
    palette: ['#d35400', '#6e2c00', '#f39c12'],
    name: {
      zh: '無賴者傭兵部隊',
      en: 'Exiled Force',
      ja: 'ならず者傭兵部隊',
    },
    shortName: {
      zh: '傭兵部隊',
      en: 'Exiled Force',
      ja: 'ならず者傭兵',
    },
    text: {
      zh: '①：把此卡解放，以場上1體怪獸為對象才能發動。該怪獸破壞。',
      en: 'You can Tribute this card, then target 1 monster on the field; destroy that target.',
      ja: 'このカードを生け贄に捧げる事で、フィールド上のモンスター１体を破壊する。',
    },
    tip: {
      zh: '召喚優先權代表卡！進場即可先解放自身炸掉場上任意表裏側怪獸（含樹壺/人造人），不怕激流葬與破壞輪干擾。',
      en: 'Poster child of 2004 Summon Priority! Can Tribute itself immediately on summon to destroy any face-up or face-down monster before Torrential/Ring.',
      ja: '召喚優先権の象徴！着地と同時に自身をリリースして裏守備ごと破壊でき、激流葬や破壊輪に妨害されない。',
    },
  },

  fiber_jar: {
    id: 'fiber_jar',
    count: 1,
    kind: 'monster',
    attribute: 'EARTH',
    race: 'Plant',
    level: 3,
    atk: 500,
    def: 500,
    isFlip: true,
    preErrata: true,
    palette: ['#27ae60', '#82e0aa', '#5d4037'],
    name: {
      zh: '樹壺',
      en: 'Fiber Jar',
      ja: 'ファイバーポッド',
    },
    shortName: {
      zh: '樹壺',
      en: 'Fiber Jar',
      ja: 'ファイバーポッド',
    },
    text: {
      zh: '【2004判例】反轉：雙方手牌・場上・墓地全部的卡回到牌組洗牌（即使此卡被戰鬥破壞也一併回牌組）。那之後，雙方各抽5張卡。',
      en: '[2004 Ruling] FLIP: Each player shuffles all cards from their hand, field, and GY into the Deck (including this card even if destroyed by battle), then draws 5 cards.',
      ja: '【04裁定】リバース：お互いの手札・フィールド・墓地のカードを全てデッキに戻してシャッフルする（戦闘破壊確定でも自身も戻る）。その後、お互いデッキから５枚ドローする。',
    },
    tip: {
      zh: '逆轉乾坤的盤面重置壺！保留LP與除外區，其餘全部重洗重抽5張。小心鋼刀騎士、抹殺使徒、傭兵與異次元女戰士！',
      en: 'Total board reset! Keeps LP and Banished zones intact, shuffles everything else back and draws 5. Watch out for Blade Knight, Nobleman, Exiled, and DDWL!',
      ja: 'LPと除外ゾーン以外を全リセット！劣勢を一発で覆せるが、ブレイドナイトや抹殺の使徒、異次元の女戦士に注意。',
    },
  },

  lily: {
    id: 'lily',
    count: 1,
    kind: 'monster',
    attribute: 'EARTH',
    race: 'Spellcaster',
    level: 3,
    atk: 400,
    def: 1500,
    palette: ['#e91e63', '#f8bbd0', '#880e4f'],
    name: {
      zh: '注射天使 莉莉',
      en: 'Injection Fairy Lily',
      ja: 'お注射天使リリー',
    },
    shortName: {
      zh: '注射天使莉莉',
      en: 'Fairy Lily',
      ja: 'リリー',
    },
    text: {
      zh: '①：此卡進行戰鬥的傷害計算時，支付2000生命值才能發動（1次戰鬥限1次）。此卡攻擊力僅在該次傷害計算時上升3000。',
      en: 'Once per battle, during damage calculation, if this card battles (Quick Effect): You can pay 2000 LP; this card gains 3000 ATK during that damage calculation only.',
      ja: 'このカードが戦闘を行うダメージ計算時に１度だけ、２０００ライフポイントを払って発動する事ができる。このカードの攻撃力は、そのダメージ計算時のみ３０００ポイントアップする。',
    },
    tip: {
      zh: '衝上3400攻的斬殺王！傷害計算時才支付2000LP，完全不會發生付血後中炸裂裝甲的慘劇。',
      en: 'Hits 3400 ATK to crush BLS or finish games! Pays 2000 LP during Damage Calculation—safely past Sakuretsu Armor timing.',
      ja: '瞬間打点3400のフィニッシャー！ダメージ計算時にライフを払うため、炸裂装甲で無駄払いする心配がない。',
    },
  },

  reaper: {
    id: 'reaper',
    count: 1,
    kind: 'monster',
    attribute: 'DARK',
    race: 'Zombie',
    level: 3,
    atk: 300,
    def: 200,
    palette: ['#34495e', '#1c2833', '#7f8c8d'],
    name: {
      zh: '削魂的死靈',
      en: 'Spirit Reaper',
      ja: '魂を削る死霊',
    },
    shortName: {
      zh: '削魂的死靈',
      en: 'Spirit Reaper',
      ja: '魂を削る死霊',
    },
    text: {
      zh: '①：此卡不會被戰鬥破壞。\n②：此卡成為魔法・陷阱・效果怪獸效果對象的場合，此卡破壞。\n③：此卡直接攻擊給予對方戰鬥傷害時發動。對方隨機捨棄1張手牌。',
      en: 'Cannot be destroyed by battle. After resolving a card effect that targets this face-up card, destroy this card. When this card inflicts battle damage to your opponent by a direct attack: Discard 1 random card from their hand.',
      ja: 'このカードは戦闘によっては破壊されない。このカードが魔法・罠・効果モンスターの効果の対象になった時、このカードを破壊する。また、このカードが直接攻撃によって相手ライフに戦闘ダメージを与えた時、相手の手札をランダムに１枚捨てる。',
    },
    tip: {
      zh: '最強戰破抗性肉盾＋直擊削手牌！注意成為對象就會自爆，所以不能用過早埋葬/活死人復活，但被心變強奪時也會自爆防搶怪。',
      en: 'Indestructible wall in battle + direct-attack hand rip! Self-destructs if targeted (so Premature/Call kill it, but Change of Heart/Snatch Steal do too!).',
      ja: '戦闘破壊耐性の鉄壁＋直接攻撃ハンデス！対象になると自壊するため蘇生不可だが、心変わりや強奪で奪われない利点も。',
    },
  },

  mof: {
    id: 'mof',
    count: 2,
    kind: 'monster',
    attribute: 'LIGHT',
    race: 'Spellcaster',
    level: 1,
    atk: 300,
    def: 400,
    isFlip: true,
    palette: ['#f5b041', '#5499c7', '#fef9e7'],
    name: {
      zh: '神聖魔術師',
      en: 'Magician of Faith',
      ja: '聖なる魔術師',
    },
    shortName: {
      zh: '神聖魔術師',
      en: 'Magician of Faith',
      ja: '聖なる魔術師',
    },
    text: {
      zh: '反轉：以我方墓地1張魔法卡為對象發動。該卡加入手牌。',
      en: 'FLIP: Target 1 Spell in your GY; add that target to your hand.',
      ja: 'リバース：自分の墓地から魔法カードを１枚選択し、手札に加える。',
    },
    tip: {
      zh: '回收強欲之壺、大嵐、心變、光封的資源核心，也是開闢的光屬性素材！',
      en: 'Recycles Pot of Greed, Heavy Storm, Change of Heart, or Swords—and fuels BLS as LIGHT fodder!',
      ja: '強欲な壺・大嵐・心変わりなどを回収できるリソース源。開闢の光コストにもなる！',
    },
  },

  serpent: {
    id: 'serpent',
    count: 1,
    kind: 'monster',
    attribute: 'WATER',
    race: 'Reptile',
    level: 1,
    atk: 300,
    def: 250,
    preErrata: true,
    palette: ['#16a085', '#1b4f72', '#2ecc71'],
    name: {
      zh: '殺手蛇',
      en: 'Sinister Serpent',
      ja: 'キラー・スネーク',
    },
    shortName: {
      zh: '殺手蛇',
      en: 'Sinister Serpent',
      ja: 'キラー・スネーク',
    },
    text: {
      zh: '【2004舊效果】①：我方準備階段時此卡在墓地存在的場合才能發動。此卡加入手牌。',
      en: '[2004 Pre-Errata] During your Standby Phase, if this card is in your GY: You can return it to your hand.',
      ja: '【04旧テキスト】自分のスタンバイフェイズ時にこのカードが墓地に存在する場合、このカードを手札に戻す事ができる。',
    },
    tip: {
      zh: '2004未改版神蛇！每回合準備階段無限回手，為同族感染病毒與閃電雷擊提供免費手牌代價。',
      en: 'Classic 2004 pre-errata Serpent! Returns to hand every Standby Phase with no downside—infinite discard fodder for Tribe-Infecting Virus & Lightning Vortex.',
      ja: 'エラッタ前の旧効果！毎ターン自分のスタンバイフェイズに墓地から無限回収でき、同族感染やライトニング・ボルテックスの最強コスト。',
    },
  },

  // Token
  sheep_token: {
    id: 'sheep_token',
    count: 0,
    kind: 'monster',
    attribute: 'EARTH',
    race: 'Beast',
    level: 1,
    atk: 0,
    def: 0,
    isToken: true,
    palette: ['#f5cba7', '#ecf0f1', '#7dcea0'],
    name: {
      zh: '羊衍生物',
      en: 'Sheep Token',
      ja: '羊トークン',
    },
    shortName: {
      zh: '羊衍生物',
      en: 'Sheep Token',
      ja: '羊トークン',
    },
    text: {
      zh: '由「沉睡的綿羊」特殊召喚。此衍生物不能為上級召喚而解放。',
      en: 'Special Summoned by "Scapegoat". Cannot be Tributed for a Tribute Summon.',
      ja: '「スケープ・ゴート」の効果で特殊召喚。アドバンス召喚のためにはリリースできない。',
    },
    tip: { zh: '可擋下一次非貫穿攻擊。', en: 'Blocks one non-piercing attack.', ja: '貫通以外の攻撃を1回防ぐ。' },
  },

  // ==================== SPELLS (14) ====================
  heavy_storm: {
    id: 'heavy_storm',
    count: 1,
    kind: 'spell',
    subtype: 'normal',
    palette: ['#1abc9c', '#2c3e50', '#aed6f1'],
    name: { zh: '大嵐', en: 'Heavy Storm', ja: '大嵐' },
    shortName: { zh: '大嵐', en: 'Heavy Storm', ja: '大嵐' },
    text: {
      zh: '①：場上的魔法・陷阱卡全部破壞。',
      en: 'Destroy all Spell and Trap Cards on the field.',
      ja: 'フィールド上の魔法・罠カードを全て破壊する。',
    },
    tip: {
      zh: '清光雙方全部後台！注意不要過早把自己的魔陷全蓋光，免得反被對方大嵐一掃而空。',
      en: 'Wipes all Spells & Traps on both sides! Always play around Heavy Storm before over-setting backrow.',
      ja: 'お互いの魔法・罠を全破壊！伏せすぎると相手の大嵐で一気にアド差をつけられる。',
    },
  },

  rota: {
    id: 'rota',
    count: 1,
    kind: 'spell',
    subtype: 'normal',
    palette: ['#16a085', '#f39c12', '#1b4f72'],
    name: { zh: '增援', en: 'Reinforcement of the Army', ja: '増援' },
    shortName: { zh: '增援', en: 'ROTA', ja: '増援' },
    text: {
      zh: '①：從牌組將1體等級4以下的戰士族怪獸加入手牌。',
      en: 'Add 1 Level 4 or lower Warrior monster from your Deck to your hand.',
      ja: '自分のデッキからレベル４以下の戦士族モンスター１体を手札に加える。',
    },
    tip: {
      zh: '可檢索鋼刀騎士、首領查路特、異次元女戰士、無賴者傭兵部隊四種戰術工具！',
      en: 'Searches Blade Knight, Don Zaloog, D.D. Warrior Lady, or Exiled Force to answer any board!',
      ja: 'ブレイドナイト・ザルーグ・女戦士・ならず者傭兵の4種から状況に応じてサーチ！',
    },
  },

  pot_of_greed: {
    id: 'pot_of_greed',
    count: 1,
    kind: 'spell',
    subtype: 'normal',
    palette: ['#27ae60', '#145a32', '#f7dc6f'],
    name: { zh: '強欲之壺', en: 'Pot of Greed', ja: '強欲な壺' },
    shortName: { zh: '強欲之壺', en: 'Pot of Greed', ja: '強欲な壺' },
    text: {
      zh: '①：我方從牌組抽2張牌。',
      en: 'Draw 2 cards.',
      ja: '自分のデッキからカードを２枚ドローする。',
    },
    tip: {
      zh: '經典無條件1換2！配神聖魔術師回收更能拉開龐大資源差距。',
      en: 'The iconic +1 draw! Recycling it with Magician of Faith swings the duel massively.',
      ja: '最強の無条件2ドロー！聖なる魔術師で使い回すと圧倒的アドバンテージ。',
    },
  },

  forceful_sentry: {
    id: 'forceful_sentry',
    count: 1,
    kind: 'spell',
    subtype: 'normal',
    palette: ['#1abc9c', '#5b2c6f', '#f4d03f'],
    name: { zh: '強引的番兵', en: 'The Forceful Sentry', ja: '強引な番兵' },
    shortName: { zh: '強引的番兵', en: 'Forceful Sentry', ja: '強引な番兵' },
    text: {
      zh: '①：確認對方的手牌，選那之中1張回到對方牌組洗牌。',
      en: 'Look at your opponent\'s hand, choose 1 card in it, and shuffle it into the Deck.',
      ja: '相手の手札を確認し、その中からカードを１枚選択して持ち主のデッキに戻してシャッフルする。',
    },
    tip: {
      zh: '無代價看全手牌＋洗回1張最強解場或開闢，也不會幫對手堆墓地！',
      en: 'Free full hand reveal + shuffles their best threat into the Deck without feeding their GY!',
      ja: 'ノーコストでピーピング＋デッキバウンス。墓地肥やしさせない超強力なハンデス。',
    },
  },

  confiscation: {
    id: 'confiscation',
    count: 1,
    kind: 'spell',
    subtype: 'normal',
    palette: ['#117a65', '#922b21', '#f5b041'],
    name: { zh: '押收', en: 'Confiscation', ja: '押収' },
    shortName: { zh: '押收', en: 'Confiscation', ja: '押収' },
    text: {
      zh: '①：支付1000生命值才能發動。確認對方的手牌，選那之中1張捨棄。',
      en: 'Pay 1000 LP, then look at your opponent\'s hand and discard 1 card from it.',
      ja: '１０００ライフポイントを払う。相手の手札を確認し、その中からカードを１枚選択して墓地へ捨てる。',
    },
    tip: {
      zh: '支付1000LP看對手手牌並精準丟棄1張，先攻第一回合發動能徹底掌握情報優勢！',
      en: 'Pay 1000 LP to inspect opponent\'s hand and discard 1 key card. Brutal on Turn 1!',
      ja: '1000LP払ってピーピング＆ハンデス。先攻1ターン目に撃つと情報アドバンテージが絶大。',
    },
  },

  change_of_heart: {
    id: 'change_of_heart',
    count: 1,
    kind: 'spell',
    subtype: 'normal',
    palette: ['#1abc9c', '#ecf0f1', '#2c3e50'],
    name: { zh: '心變', en: 'Change of Heart', ja: '心変わり' },
    shortName: { zh: '心變', en: 'Change of Heart', ja: '心変わり' },
    text: {
      zh: '①：以對方場上1體怪獸為對象才能發動。直到結束階段，得到該怪獸的控制權。',
      en: 'Target 1 monster your opponent controls; take control of it until the End Phase.',
      ja: '相手フィールド上に存在するモンスター１体のコントロールをエンドフェイズ時まで得る。',
    },
    tip: {
      zh: '表裏側皆可搶！可抓對手的蓋怪翻開神聖魔術師、當作人造人的祭品，或抓異次元女戰士自殺除外。',
      en: 'Steals face-up OR face-down monsters! Flip their Magician of Faith, Tribute for Jinzo, or crash their D.D. Warrior Lady.',
      ja: '裏守備も奪える！聖なる魔術師を反転奪取したり、サイコショッカーのリリース要員にするのが定番。',
    },
  },

  snatch_steal: {
    id: 'snatch_steal',
    count: 1,
    kind: 'spell',
    subtype: 'equip',
    palette: ['#16a085', '#d4ac0d', '#7b241c'],
    name: { zh: '強奪', en: 'Snatch Steal', ja: '強奪' },
    shortName: { zh: '強奪', en: 'Snatch Steal', ja: '強奪' },
    text: {
      zh: '僅能裝備於對方場上的表側表示怪獸。\n①：得到裝備怪獸的控制權。\n②：對方準備階段時發動。對方回復1000生命值。',
      en: 'Equip only to a face-up monster your opponent controls. Take control of the equipped monster. During each of your opponent\'s Standby Phases: They gain 1000 LP.',
      ja: '相手フィールド上の表側表示モンスターに装備する。装備モンスターのコントロールを得る。相手のスタンバイフェイズ毎に、相手は１０００ライフポイント回復する。',
    },
    tip: {
      zh: '永久搶怪裝備！小心被旋風/砂塵拆掉，若將搶來的怪解放上級召喚就不用再幫對手補血了。',
      en: 'Permanent steal! Vulnerable to MST/Dust Tornado—Tribute the stolen monster to avoid giving 1000 LP.',
      ja: '永久コントロール奪取！サイクロンに弱いが、そのままリリースすれば回復デメリットも消せる。',
    },
  },

  lightning_vortex: {
    id: 'lightning_vortex',
    count: 1,
    kind: 'spell',
    subtype: 'normal',
    palette: ['#1abc9c', '#f1c40f', '#2471a3'],
    name: { zh: '閃電雷擊', en: 'Lightning Vortex', ja: 'ライトニング・ボルテックス' },
    shortName: { zh: '閃電雷擊', en: 'Lightning Vortex', ja: 'ボルテックス' },
    text: {
      zh: '①：捨棄1張手牌才能發動。對方場上表側表示的怪獸全部破壞。',
      en: 'Discard 1 card; destroy all face-up monsters your opponent controls.',
      ja: '手札を１枚捨てて発動する。相手フィールド上に表側表示で存在するモンスターを全て破壊する。',
    },
    tip: {
      zh: '掃光對手全部表側怪獸與綿羊！丟殺手蛇發動更是零手牌消耗。',
      en: 'Clears all opponent face-up monsters & Sheep Tokens! Discard Sinister Serpent for zero cost.',
      ja: '相手の表側モンスターと羊を一掃！キラー・スネークを捨てれば実質ノーコスト。',
    },
  },

  nobleman: {
    id: 'nobleman',
    count: 1,
    kind: 'spell',
    subtype: 'normal',
    palette: ['#148f77', '#d4ac0d', '#1c2833'],
    name: { zh: '抹殺的使徒', en: 'Nobleman of Crossout', ja: '抹殺の使徒' },
    shortName: { zh: '抹殺的使徒', en: 'Nobleman', ja: '抹殺の使徒' },
    text: {
      zh: '①：以場上1體裏側守備表示怪獸為對象才能發動。該怪獸破壞並除外。該怪獸為反轉怪獸的場合，確認雙方牌組並將全部同名卡除外。',
      en: 'Target 1 face-down monster on the field; destroy that target, and if you do, banish it, then, if it was a Flip monster, each player banishes all cards with the same name from their Deck.',
      ja: 'フィールド上に裏側表示で存在するモンスター１体を破壊してゲームから除外する。それがリバース効果モンスターだった場合、お互いのデッキから同名カードを全てゲームから除外する。',
    },
    tip: {
      zh: '專解蓋怪！炸中神聖魔術師或樹壺時會直接將雙方牌組裡的同名卡全部除外！',
      en: 'Deletes face-down monsters! Hitting Magician of Faith or Fiber Jar banishes all copies from BOTH decks!',
      ja: '裏守備を除外！聖なる魔術師やファイバーポッドを抜けばお互いのデッキからも同名カードを全除外！',
    },
  },

  swords: {
    id: 'swords',
    count: 1,
    kind: 'spell',
    subtype: 'normal',
    palette: ['#1abc9c', '#f9e79f', '#5dade2'],
    name: { zh: '光之護封劍', en: 'Swords of Revealing Light', ja: '光の護封剣' },
    shortName: { zh: '光之護封劍', en: 'Swords of Light', ja: '光の護封剣' },
    text: {
      zh: '此卡發動後留在場上，以對方回合計算3回合後的對方結束階段破壞。\n①：發動時將對方場上裏側表示怪獸全部變為表側守備表示。\n②：此卡表側存在期間，對方怪獸不能攻擊宣言。',
      en: 'After this card\'s activation, it remains on the field, but destroy it during the End Phase of your opponent\'s 3rd turn. When this card is activated: Flip all face-down monsters your opponent controls face-up. Your opponent\'s monsters cannot declare an attack.',
      ja: '発動後、このカードはフィールド上に残り続け、相手ターンで数えて３ターン後のエンドフェイズに破壊される。発動時に相手フィールド上の裏側表示モンスターを全て表側守備表示にする。このカードが存在する限り、相手モンスターは攻撃宣言できない。',
    },
    tip: {
      zh: '04最強防禦魔法！封鎖對手3回合攻擊，注意翻開蓋怪時會觸發反轉效果（小心翻到樹壺）。',
      en: 'Stalls opponent attacks for 3 of their turns! Be careful: flipping face-down monsters triggers Flip effects (watch out for Fiber Jar!).',
      ja: '相手ターン3回分の攻撃を封鎖！発動時に相手の裏守備をめくるため、ファイバーポッドを踏まないよう注意。',
    },
  },

  painful_choice: {
    id: 'painful_choice',
    count: 1,
    kind: 'spell',
    subtype: 'normal',
    palette: ['#117a65', '#6c3483', '#f4d03f'],
    name: { zh: '痛苦的抉擇', en: 'Painful Choice', ja: '苦渋の選択' },
    shortName: { zh: '痛苦的抉擇', en: 'Painful Choice', ja: '苦渋の選択' },
    text: {
      zh: '①：從我方牌組選5張卡給對方觀看，對方從中選1張加入我方手牌，其餘4張全部送去墓地。',
      en: 'Select 5 cards from your Deck and show them to your opponent. Your opponent selects 1 card among them. Add that card to your hand and discard the remaining cards to the GY.',
      ja: '自分のデッキからカードを５枚選択して相手に見せる。相手はその中から１枚を選択する。相手が選択したカード１枚を自分の手札に加え、残りのカードは墓地へ捨てる。',
    },
    tip: {
      zh: '04最具深度的卡片！可選光闇怪獸幫開闢堆墓、選殺手蛇＋強力魔法，或選傭兵/同族配蘇生卡。',
      en: 'Deepest skill-testing card in 04! Bin LIGHT/DARK for BLS, Sinister Serpent, or Spells for Magician of Faith!',
      ja: '04環境屈指の頭脳カード！開闢用の光・闇やキラー・スネーク、蘇生先を一気に墓地へ送れる。',
    },
  },

  mst: {
    id: 'mst',
    count: 1,
    kind: 'spell',
    subtype: 'quick',
    palette: ['#1abc9c', '#3498db', '#d6eaf8'],
    name: { zh: '旋風', en: 'Mystical Space Typhoon', ja: 'サイクロン' },
    shortName: { zh: '旋風', en: 'MST', ja: 'サイクロン' },
    text: {
      zh: '①：以場上1張魔法・陷阱卡為對象才能發動。該卡破壞。',
      en: 'Target 1 Spell/Trap on the field; destroy that target.',
      ja: 'フィールド上の魔法・罠カード１枚を破壊する。',
    },
    tip: {
      zh: '珍貴速攻拆後台！可連鎖破壞對方的強奪、過早的埋葬、活死人的呼喚聲或光之護封劍！',
      en: 'Precious Quick-Play removal! Chain to Snatch Steal, Premature Burial, Call of the Haunted, or Swords of Revealing Light!',
      ja: '貴重な速攻魔法除去！強奪・早すぎた埋葬・リビングデッド・光の護封剣にチェーンして破壊しよう。',
    },
  },

  scapegoat: {
    id: 'scapegoat',
    count: 1,
    kind: 'spell',
    subtype: 'quick',
    palette: ['#16a085', '#f5cba7', '#82e0aa'],
    name: { zh: '沉睡的綿羊', en: 'Scapegoat', ja: 'スケープ・ゴート' },
    shortName: { zh: '沉睡的綿羊', en: 'Scapegoat', ja: 'スケープ・ゴート' },
    text: {
      zh: '此卡發動的回合，我方不能用此卡以外把怪獸召喚・反轉召喚・特殊召喚。\n①：在我方場上把4體「羊衍生物」（獸族・地・星1・攻/守0）守備表示特殊召喚（不能用於上級召喚解放）。',
      en: 'Special Summon 4 "Sheep Tokens" (Beast/EARTH/Level 1/ATK 0/DEF 0) in Defense Position. They cannot be Tributed for a Tribute Summon. You cannot Summon other monsters the turn you activate this card.',
      ja: 'このカードを発動するターン、自分はこのカードの効果以外ではモンスターを召喚・反転召喚・特殊召喚できない。自分フィールド上に「羊トークン」（獣族・地・星１・攻／守０）を４体守備表示で特殊召喚する（アドバンス召喚のためにはリリースできない）。',
    },
    tip: {
      zh: '蓋著並在對方回合發動即可避開召喚限制！一口氣擋4次攻擊，也能騙對手旋風。',
      en: 'Set it and activate on your opponent\'s turn to bypass the summon restriction! Blocks 4 attacks or baits MST.',
      ja: '相手ターンに発動すれば召喚制限を回避！4回の攻撃を止められる最強の防御速攻魔法。',
    },
  },

  premature_burial: {
    id: 'premature_burial',
    count: 1,
    kind: 'spell',
    subtype: 'equip',
    palette: ['#117a65', '#4a235a', '#a569bd'],
    name: { zh: '過早的埋葬', en: 'Premature Burial', ja: '早すぎた埋葬' },
    shortName: { zh: '過早的埋葬', en: 'Premature Burial', ja: '早すぎた埋葬' },
    text: {
      zh: '①：支付800生命值，以我方墓地1體怪獸為對象才能發動。該怪獸表側攻擊表示特殊召喚並裝備此卡。此卡破壞時，裝備怪獸破壞。',
      en: 'Activate this card by paying 800 LP, then target 1 monster in your GY; Special Summon that target in Attack Position and equip it with this card. When this card is destroyed, destroy the equipped monster.',
      ja: '８００ライフポイントを払う。自分の墓地からモンスター１体を選択し、攻撃表示で特殊召喚してこのカードを装備する。このカードが破壊された時、装備モンスターを破壊する。',
    },
    tip: {
      zh: '萬用蘇生裝備！可復活同族感染/傭兵利用召喚優先權解場（注意不要復活削魂的死靈，會自爆！）。',
      en: 'Versatile revival! Revive Tribe Virus or Exiled Force with Summon Priority—never target Spirit Reaper or it self-destructs!',
      ja: '万能蘇生！同族感染や傭兵を蘇生して召喚優先権で除去可能（魂を削る死霊は対象になると自壊するので注意）。',
    },
  },

  // ==================== TRAPS (7) ====================
  bottomless: {
    id: 'bottomless',
    count: 1,
    kind: 'trap',
    subtype: 'normal',
    palette: ['#8e44ad', '#1c2833', '#2e86c1'],
    name: { zh: '奈落的落穴', en: 'Bottomless Trap Hole', ja: '奈落の落とし穴' },
    shortName: { zh: '奈落的落穴', en: 'Bottomless', ja: '奈落の落とし穴' },
    text: {
      zh: '①：對方將攻擊力1500以上的怪獸召喚・反轉召喚・特殊召喚成功時才能發動。那些怪獸破壞並除外。',
      en: 'When your opponent Summons a monster(s) with 1500 or more ATK: Destroy that monster(s) with 1500 or more ATK, and if you do, banish it.',
      ja: '相手が攻撃力１５００以上のモンスターを召喚・反転召喚・特殊召喚した時に発動する事ができる。そのモンスターを破壊しゲームから除外する。',
    },
    tip: {
      zh: '直接除外對手1500攻以上的主力怪獸（開闢、人造人、魔導戰士、女戰士等），不留墓地資源！',
      en: 'Destroys and banishes 1500+ ATK threats (BLS, Jinzo, Breaker, DDWL) so they can never be revived!',
      ja: '攻撃力1500以上のモンスターを破壊して除外！蘇生を許さない超強力な召喚反応罠。',
    },
  },

  torrential: {
    id: 'torrential',
    count: 1,
    kind: 'trap',
    subtype: 'normal',
    palette: ['#9b59b6', '#1f618d', '#aed6f1'],
    name: { zh: '激流葬', en: 'Torrential Tribute', ja: '激流葬' },
    shortName: { zh: '激流葬', en: 'Torrential', ja: '激流葬' },
    text: {
      zh: '①：怪獸召喚・反轉召喚・特殊召喚成功時才能發動。場上的怪獸全部破壞。',
      en: 'When a monster(s) is Summoned: Destroy all monsters on the field.',
      ja: 'モンスターが召喚・反転召喚・特殊召喚された時に発動する事ができる。フィールド上のモンスターを全て破壊する。',
    },
    tip: {
      zh: '全場怪獸清光（連同裏側蓋怪與綿羊）！自己或對方召喚時都能發動，逆轉局面神器。',
      en: 'Wipes every monster on the field (including face-downs & Sheep Tokens)! Triggerable on either player\'s summon.',
      ja: '裏守備や羊トークンごと場のモンスターを全破壊！自分の召喚をトリガーにすることも可能。',
    },
  },

  sakuretsu: {
    id: 'sakuretsu',
    count: 2,
    kind: 'trap',
    subtype: 'normal',
    palette: ['#a93226', '#7d3c98', '#f39c12'],
    name: { zh: '炸裂裝甲', en: 'Sakuretsu Armor', ja: '炸裂装甲' },
    shortName: { zh: '炸裂裝甲', en: 'Sakuretsu', ja: '炸裂装甲' },
    text: {
      zh: '①：對方怪獸攻擊宣言時，以1體攻擊怪獸為對象才能發動。該攻擊怪獸破壞。',
      en: 'When an opponent\'s monster declares an attack: Target the attacking monster; destroy that target.',
      ja: '相手モンスターの攻撃宣言時に発動する事ができる。その攻撃モンスター１体を破壊する。',
    },
    tip: {
      zh: '投入2張的經典攻宣坑！專擋開闢、天空騎士、首領查路特與削魂死靈的進攻。',
      en: '2-of classic battle trap! Stops BLS, Parshath, Don Zaloog, and Spirit Reaper cold.',
      ja: '2枚採用の定番攻撃反応罠！開闢・パーシアス・ザルーグ・死霊の攻撃を確実に止める。',
    },
  },

  dust_tornado: {
    id: 'dust_tornado',
    count: 1,
    kind: 'trap',
    subtype: 'normal',
    palette: ['#8e44ad', '#b7950b', '#6e2c00'],
    name: { zh: '砂塵大龍卷', en: 'Dust Tornado', ja: '砂塵の大竜巻' },
    shortName: { zh: '砂塵大龍卷', en: 'Dust Tornado', ja: '砂塵の大竜巻' },
    text: {
      zh: '①：以對方場上1張魔法・陷阱卡為對象才能發動。該卡破壞。那之後，我方可從手牌覆蓋1張魔法・陷阱卡。',
      en: 'Target 1 Spell/Trap your opponent controls; destroy that target, then you can Set 1 Spell/Trap from your hand.',
      ja: '相手フィールド上の魔法・罠カード１枚を破壊する。破壊した後、自分の手札から魔法または罠カードを１枚セットする事ができる。',
    },
    tip: {
      zh: '拆對方後台並順便從手牌蓋一張魔陷，對手結束階段開最賺，也能拆光封、強奪、活死人！',
      en: 'Destroys opponent backrow and lets you Set a Spell/Trap from hand—best used in opponent\'s End Phase or against Swords/Snatch/Call!',
      ja: '相手のバックを割りつつ手札から1枚伏せられる。相手エンドフェイズや強奪・光封へのチェーンが強力。',
    },
  },

  ring: {
    id: 'ring',
    count: 1,
    kind: 'trap',
    subtype: 'normal',
    preErrata: true,
    palette: ['#c0392b', '#8e44ad', '#f1c40f'],
    name: { zh: '破壞輪', en: 'Ring of Destruction', ja: '破壊輪' },
    shortName: { zh: '破壞輪', en: 'Ring of Destr.', ja: '破壊輪' },
    text: {
      zh: '【2004舊效果】①：以場上1體表側表示怪獸為對象才能發動。該怪獸破壞，雙方同時受到該怪獸攻擊力數值的傷害。',
      en: '[2004 Pre-Errata] Target 1 face-up monster on the field; destroy it, and if you do, both players simultaneously take damage equal to its ATK.',
      ja: '【04旧テキスト】フィールド上に表側表示で存在するモンスター１体を破壊し、お互いにそのモンスターの攻撃力分のダメージを受ける。',
    },
    tip: {
      zh: '2004未改版神坑！雙方回合皆可發動、可炸自己高攻怪補刀尾殺，甚至在絕境中同時歸零拚平手！',
      en: '2004 Pre-Errata! Works on either turn, can target your own monster to close out a game, or force a DRAW if both LP hit 0 simultaneously!',
      ja: 'エラッタ前の旧効果！自分ターンでも自爆でも発動可能。攻撃後の追撃フィニッシュや、劣勢からの引き分け狙いも可能！',
    },
  },

  call_of_haunted: {
    id: 'call_of_haunted',
    count: 1,
    kind: 'trap',
    subtype: 'continuous',
    palette: ['#6c3483', '#1b2631', '#5dade2'],
    name: { zh: '活死人的呼喚聲', en: 'Call of the Haunted', ja: 'リビングデッドの呼び声' },
    shortName: { zh: '活死人的呼喚', en: 'Call Haunted', ja: 'リビングデッド' },
    text: {
      zh: '①：以我方墓地1體怪獸為對象才能發動。該怪獸攻擊表示特殊召喚。此卡離場時該怪獸破壞；該怪獸破壞時此卡破壞。',
      en: 'Activate this card by targeting 1 monster in your GY; Special Summon that target in Attack Position. When this card leaves the field, destroy that monster. When that monster is destroyed, destroy this card.',
      ja: '自分の墓地からモンスター１体を選択し、攻撃表示で特殊召喚する。このカードがフィールド上から離れた時、そのモンスターを破壊する。そのモンスターが破壊された時、このカードを破壊する。',
    },
    tip: {
      zh: '可在戰鬥階段奇襲復活莉莉斬殺，也能連鎖對方陷阱復活人造人間直接無效該陷阱並達成完全蘇生！',
      en: 'Surprise Battle Phase revival for Lily lethal, or chain to an opponent\'s Trap to revive Jinzo and negate it completely!',
      ja: 'バトルフェイズの奇襲蘇生や、相手罠にチェーンしてサイコショッカーを蘇生し無効化するコンボが熱い！',
    },
  },
};

export function buildStandard04Deck() {
  const deck = [];
  for (const card of Object.values(CARDS)) {
    for (let i = 0; i < (card.count || 0); i++) {
      deck.push(card.id);
    }
  }
  return deck; // Always exactly 40 cards
}

export const DECK_STATS = (() => {
  let monsters = 0, spells = 0, traps = 0;
  for (const c of Object.values(CARDS)) {
    if (!c.count) continue;
    if (c.kind === 'monster') monsters += c.count;
    else if (c.kind === 'spell') spells += c.count;
    else if (c.kind === 'trap') traps += c.count;
  }
  return { monsters, spells, traps, total: monsters + spells + traps };
})();
