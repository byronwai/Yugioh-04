// Authentic Dynamic Multilingual Yu-Gi-Oh! Card Face Renderer
// Combines real official Konami cropped artwork (/assets/art/*.jpg) with an authentic
// Yu-Gi-Oh! card frame whose Name, Attribute Orb, Type/Race, Effect Text, and ATK/DEF
// update live whenever the user switches between 繁體中文 / English / 日本語!

import { CARDS, ATTRIBUTES, RACES, SPELL_SUBTYPES, TRAP_SUBTYPES } from './cards.js';

const ATTR_CHAR = {
  LIGHT: { zh: '光', en: 'L', ja: '光', cls: 'attr-light' },
  DARK: { zh: '闇', en: 'D', ja: '闇', cls: 'attr-dark' },
  EARTH: { zh: '地', en: 'E', ja: '地', cls: 'attr-earth' },
  WATER: { zh: '水', en: 'W', ja: '水', cls: 'attr-water' },
  SPELL: { zh: '魔', en: 'S', ja: '魔', cls: 'attr-spell' },
  TRAP: { zh: '陷', en: 'T', ja: '罠', cls: 'attr-trap' },
};

const EFFECT_TAG = {
  zh: '效果',
  en: 'Effect',
  ja: '効果',
};

const FLIP_TAG = {
  zh: '反轉',
  en: 'Flip',
  ja: 'リバース',
};

const SUBTYPE_GLYPH = {
  quick: '⚡',
  equip: '✚',
  continuous: '∞',
};

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

export function getArtUrl(cardId) {
  if (!cardId || !CARDS[cardId]) return '/assets/art/card_back.jpg';
  return `/assets/art/${cardId}.jpg`;
}

export function renderCardBackImage(cls = 'ygo-back-img') {
  return `<img src="/assets/art/card_back.jpg" alt="Yu-Gi-Oh! Card Back" class="${cls}" draggable="false" />`;
}

/**
 * Renders an authentic Yu-Gi-Oh! card with real official artwork & dynamic ZH/EN/JA card-face text!
 * @param {string} cardId
 * @param {'zh'|'en'|'ja'} lang
 * @param {'full'|'hand'|'field'|'thumb'} variant
 * @param {{ effectiveAtk?: number, effectiveDef?: number, foil?: boolean }} opts
 */
export function renderAuthenticCard(cardId, lang = 'zh', variant = 'hand', opts = {}) {
  const def = CARDS[cardId];
  if (!def) return renderCardBackImage();

  const frameCls = def.isToken ? 'frame-token' : `frame-${def.kind}`;
  const isFoil = opts.foil || ['bls', 'jinzo', 'parshath', 'pot_of_greed', 'heavy_storm', 'ring', 'fiber_jar', 'ddwl', 'change_of_heart'].includes(cardId);
  const attrKey = def.kind === 'monster' ? def.attribute : def.kind.toUpperCase();
  const attrInfo = ATTR_CHAR[attrKey] || ATTR_CHAR.DARK;
  const displayName = variant === 'field' ? (def.shortName?.[lang] || def.name[lang]) : def.name[lang];

  // Minimal high-clarity thumbnail (e.g. GY pile top or Codex row)
  if (variant === 'thumb') {
    return `<div class="ygo-card ygo-thumb ${frameCls}">
      <div class="ygo-art-frame"><img src="${getArtUrl(cardId)}" alt="${esc(def.name[lang])}" class="ygo-art-img" draggable="false" /></div>
    </div>`;
  }

  // Level stars or Spell/Trap type line
  let subRowHtml = '';
  if (def.kind === 'monster') {
    const stars = Math.min(def.level || 1, 12);
    subRowHtml = `<div class="ygo-stars">${'<span class="ygo-star"></span>'.repeat(stars)}</div>`;
  } else {
    const label = def.kind === 'spell' ? SPELL_SUBTYPES[def.subtype]?.[lang] : TRAP_SUBTYPES[def.subtype]?.[lang];
    const glyph = SUBTYPE_GLYPH[def.subtype] || '';
    subRowHtml = `<div class="ygo-st-type">[${esc(label)}${glyph ? ` ${glyph}` : ''}]</div>`;
  }

  // Monster type/race bracket line & ATK/DEF footer
  const raceLabel = def.kind === 'monster'
    ? `[${RACES[def.race]?.[lang] || def.race}${def.isFlip ? `／${FLIP_TAG[lang]}` : ''}${!def.isToken ? `／${EFFECT_TAG[lang]}` : ''}]`
    : '';
  const atkVal = opts.effectiveAtk ?? def.atk;
  const defVal = opts.effectiveDef ?? def.def;

  // Compact Field Variant (maximizes real artwork visibility + localized name header on 3D mat!)
  if (variant === 'field') {
    return `<div class="ygo-card ygo-field ${frameCls} ${isFoil ? 'ygo-foil' : ''}">
      <div class="ygo-head">
        <span class="ygo-title">${esc(displayName)}</span>
        <span class="ygo-attr ${attrInfo.cls}">${attrInfo[lang]}</span>
      </div>
      <div class="ygo-art-frame">
        <img src="${getArtUrl(cardId)}" alt="${esc(def.name[lang])}" class="ygo-art-img" draggable="false" />
        ${isFoil ? '<div class="ygo-foil-sheen"></div>' : ''}
      </div>
    </div>`;
  }

  // Hand / Picker Variant — Master Duel crisp clean design:
  // Maximizes real official Konami artwork + crisp localized header + bold legible stats (no 5px unreadable text!)
  if (variant === 'hand') {
    const stFooter = def.kind !== 'monster'
      ? (def.kind === 'spell' ? SPELL_SUBTYPES[def.subtype]?.[lang] : TRAP_SUBTYPES[def.subtype]?.[lang])
      : '';
    return `<div class="ygo-card ygo-hand ${frameCls} ${isFoil ? 'ygo-foil' : ''}">
      <div class="ygo-head">
        <span class="ygo-title">${esc(def.shortName?.[lang] || def.name[lang])}</span>
        <span class="ygo-attr ${attrInfo.cls}">${attrInfo[lang]}</span>
      </div>
      ${def.kind === 'monster' ? subRowHtml : ''}
      <div class="ygo-art-frame">
        <img src="${getArtUrl(cardId)}" alt="${esc(def.name[lang])}" class="ygo-art-img" draggable="false" />
        ${isFoil ? '<div class="ygo-foil-sheen"></div>' : ''}
      </div>
      ${def.kind === 'monster'
        ? `<div class="ygo-hand-bar"><span class="ygo-atk">${atkVal}</span><span class="ygo-sep">/</span><span class="ygo-def">${defVal}</span></div>`
        : `<div class="ygo-hand-bar ygo-st-bar">${esc(stFooter)}</div>`}
    </div>`;
  }

  // Full Inspector / Showcase Variant (100% readable authentic Yu-Gi-Oh! card in ZH / EN / JA!)
  return `<div class="ygo-card ygo-full ${frameCls} ${isFoil ? 'ygo-foil' : ''}">
    <div class="ygo-head">
      <span class="ygo-title">${esc(def.name[lang])}</span>
      <span class="ygo-attr ${attrInfo.cls}">${attrInfo[lang]}</span>
    </div>
    ${subRowHtml}
    <div class="ygo-art-frame">
      <img src="${getArtUrl(cardId)}" alt="${esc(def.name[lang])}" class="ygo-art-img" draggable="false" />
      ${isFoil ? '<div class="ygo-foil-sheen"></div>' : ''}
    </div>
    <div class="ygo-textbox">
      ${raceLabel ? `<div class="ygo-race-line">${esc(raceLabel)}</div>` : ''}
      <div class="ygo-desc-full">${esc(def.text[lang])}</div>
      ${def.kind === 'monster' ? `<div class="ygo-stats"><span>ATK / ${atkVal}</span><span>DEF / ${defVal}</span></div>` : ''}
    </div>
  </div>`;
}
