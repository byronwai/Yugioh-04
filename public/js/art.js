// Procedural Crisp SVG Artwork for all 36 unique 04 Format cards + Sheep Token + Card Back
// Zero external dependencies — loads instantaneously offline and on Cloudflare Edge.

import { CARDS } from './cards.js';

const MOTIFS = {
  bls: `<circle cx="50" cy="46" r="24" fill="none" stroke="#f6d365" stroke-width="2" opacity="0.7"/>
        <path d="M50 12 L58 46 L50 82 L42 46 Z" fill="#f6d365"/>
        <path d="M22 30 L78 66" stroke="#c39bd3" stroke-width="4" stroke-linecap="round"/>
        <path d="M78 30 L22 66" stroke="#f9e79f" stroke-width="4" stroke-linecap="round"/>
        <circle cx="50" cy="46" r="7" fill="#fff"/>`,
  jinzo: `<rect x="26" y="22" width="48" height="46" rx="16" fill="#2c3e50" stroke="#c0392b" stroke-width="3"/>
          <rect x="30" y="36" width="40" height="10" rx="4" fill="#e74c3c"/>
          <path d="M20 46 Q50 8 80 46" fill="none" stroke="#af7ac5" stroke-width="2.5" stroke-dasharray="4 3"/>
          <line x1="34" y1="56" x2="66" y2="56" stroke="#bdc3c7" stroke-width="3"/>`,
  parshath: `<path d="M12 48 Q30 16 50 38 Q70 16 88 48 Q68 44 50 58 Q32 44 12 48 Z" fill="#fef9e7" opacity="0.9"/>
             <path d="M50 14 L54 78 L46 78 Z" fill="#f4d03f"/>
             <circle cx="50" cy="36" r="6" fill="#5dade2"/>`,
  exarion: `<circle cx="50" cy="46" r="26" fill="none" stroke="#d4ac0d" stroke-width="2" stroke-dasharray="5 3"/>
            <path d="M24 68 Q50 14 76 68" fill="none" stroke="#85c1e9" stroke-width="4"/>
            <polygon points="50,16 58,42 50,52 42,42" fill="#f4d03f"/>
            <circle cx="30" cy="26" r="3" fill="#fff"/><circle cx="72" cy="24" r="2.5" fill="#fff"/>`,
  kycoo: `<circle cx="50" cy="46" r="22" fill="#1a1026" stroke="#48c9b0" stroke-width="3"/>
          <path d="M32 68 Q50 22 68 68 Z" fill="#6c3483" opacity="0.85"/>
          <circle cx="50" cy="42" r="9" fill="#48c9b0"/>
          <circle cx="50" cy="42" r="4" fill="#0d0f18"/>`,
  tiv: `<circle cx="50" cy="46" r="18" fill="#1abc9c" opacity="0.85"/>
        <circle cx="32" cy="30" r="8" fill="#a3e4d7"/><circle cx="70" cy="34" r="7" fill="#48c9b0"/>
        <circle cx="36" cy="66" r="7" fill="#48c9b0"/><circle cx="66" cy="64" r="9" fill="#a3e4d7"/>
        <circle cx="44" cy="44" r="3" fill="#0d0f18"/><circle cx="56" cy="44" r="3" fill="#0d0f18"/>`,
  blade_knight: `<path d="M50 10 L58 64 L50 76 L42 64 Z" fill="#ecf0f1" stroke="#2980b9" stroke-width="2"/>
                 <rect x="34" y="60" width="32" height="6" rx="2" fill="#f4d03f"/>
                 <rect x="46" y="66" width="8" height="14" fill="#d4ac0d"/>`,
  breaker: `<polygon points="50,14 76,34 68,72 32,72 24,34" fill="#922b21" stroke="#f1c40f" stroke-width="3"/>
            <circle cx="50" cy="44" r="12" fill="#f1c40f"/>
            <polygon points="50,34 56,44 50,54 44,44" fill="#c0392b"/>`,
  ddwl: `<ellipse cx="50" cy="46" rx="28" ry="18" fill="none" stroke="#85c1e9" stroke-width="3" transform="rotate(-25 50 46)"/>
         <ellipse cx="50" cy="46" rx="22" ry="12" fill="none" stroke="#f7dc6f" stroke-width="2" transform="rotate(35 50 46)"/>
         <path d="M26 70 L74 22" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
         <circle cx="50" cy="46" r="6" fill="#5dade2"/>`,
  don_zaloog: `<path d="M24 22 L72 70" stroke="#d4ac0d" stroke-width="4.5" stroke-linecap="round"/>
               <path d="M76 22 L28 70" stroke="#e5e7e9" stroke-width="4.5" stroke-linecap="round"/>
               <circle cx="50" cy="46" r="10" fill="#7b241c" stroke="#f4d03f" stroke-width="2.5"/>`,
  exiled_force: `<path d="M24 72 L76 20 M76 72 L24 20" stroke="#f39c12" stroke-width="5" stroke-linecap="round"/>
                 <polygon points="50,18 62,36 38,36" fill="#e74c3c"/>
                 <circle cx="50" cy="54" r="10" fill="#d35400" stroke="#fdebd0" stroke-width="2"/>`,
  fiber_jar: `<ellipse cx="50" cy="52" rx="24" ry="22" fill="#27ae60" stroke="#82e0aa" stroke-width="3"/>
              <rect x="36" y="20" width="28" height="10" rx="4" fill="#5d4037"/>
              <path d="M36 48 Q50 62 64 48" fill="none" stroke="#fef9e7" stroke-width="3"/>
              <circle cx="42" cy="42" r="3" fill="#fef9e7"/><circle cx="58" cy="42" r="3" fill="#fef9e7"/>`,
  lily: `<path d="M28 66 L72 22" stroke="#f8bbd0" stroke-width="8" stroke-linecap="round"/>
         <path d="M22 72 L32 62" stroke="#fff" stroke-width="3"/>
         <circle cx="50" cy="44" r="14" fill="#e91e63" opacity="0.8"/>
         <path d="M50 35 L53 42 L60 44 L53 47 L50 54 L47 47 L40 44 L47 42 Z" fill="#fff"/>`,
  reaper: `<path d="M30 74 Q42 22 76 26 Q56 36 52 74" fill="none" stroke="#d5dbdb" stroke-width="4.5" stroke-linecap="round"/>
           <circle cx="48" cy="36" r="11" fill="#1c2833" stroke="#85929e" stroke-width="2.5"/>
           <circle cx="44" cy="35" r="2" fill="#e74c3c"/><circle cx="52" cy="35" r="2" fill="#e74c3c"/>`,
  mof: `<circle cx="50" cy="34" r="16" fill="none" stroke="#f5b041" stroke-width="3"/>
        <polygon points="50,18 66,68 34,68" fill="#5499c7" stroke="#fef9e7" stroke-width="2"/>
        <circle cx="50" cy="46" r="6" fill="#fef9e7"/>`,
  serpent: `<path d="M24 66 Q24 30 50 42 Q76 54 68 24" fill="none" stroke="#2ecc71" stroke-width="8" stroke-linecap="round"/>
            <circle cx="68" cy="24" r="6" fill="#16a085"/>
            <circle cx="70" cy="22" r="1.8" fill="#f1c40f"/>`,
  sheep_token: `<circle cx="42" cy="48" r="15" fill="#fff"/><circle cx="58" cy="48" r="15" fill="#fff"/>
                <circle cx="50" cy="38" r="15" fill="#fff"/>
                <circle cx="50" cy="54" r="11" fill="#f5cba7"/>
                <circle cx="46" cy="52" r="2" fill="#2c3e50"/><circle cx="54" cy="52" r="2" fill="#2c3e50"/>`,
  // Spells
  heavy_storm: `<path d="M20 26 Q50 18 80 26 Q68 42 32 42 Q64 56 40 62 Q58 72 50 78" fill="none" stroke="#aed6f1" stroke-width="4.5" stroke-linecap="round"/>
                <circle cx="50" cy="30" r="6" fill="#fff" opacity="0.7"/>`,
  rota: `<polygon points="50,16 74,40 64,74 36,74 26,40" fill="#1b4f72" stroke="#f39c12" stroke-width="3"/>
         <path d="M50 24 L50 64 M34 44 L66 44" stroke="#f39c12" stroke-width="4"/>`,
  pot_of_greed: `<ellipse cx="50" cy="52" rx="24" ry="22" fill="#27ae60" stroke="#f7dc6f" stroke-width="3"/>
                 <rect x="34" y="20" width="32" height="10" rx="5" fill="#1e8449" stroke="#f7dc6f" stroke-width="2"/>
                 <path d="M36 52 Q50 66 64 52" fill="#f7dc6f"/>
                 <circle cx="41" cy="42" r="4" fill="#fef9e7"/><circle cx="59" cy="42" r="4" fill="#fef9e7"/>`,
  forceful_sentry: `<rect x="28" y="20" width="44" height="52" rx="6" fill="#2c3e50" stroke="#f4d03f" stroke-width="3"/>
                    <circle cx="50" cy="44" r="12" fill="none" stroke="#f4d03f" stroke-width="3"/>
                    <circle cx="50" cy="44" r="4" fill="#e74c3c"/>`,
  confiscation: `<rect x="24" y="24" width="32" height="44" rx="4" fill="#f5b041" transform="rotate(-10 40 46)"/>
                 <rect x="44" y="24" width="32" height="44" rx="4" fill="#922b21" stroke="#f9e79f" stroke-width="2" transform="rotate(10 60 46)"/>
                 <line x1="22" y1="70" x2="78" y2="22" stroke="#fff" stroke-width="4"/>`,
  change_of_heart: `<path d="M50 72 C24 52 18 32 32 24 C42 18 50 28 50 28 C50 28 58 18 68 24 C82 32 76 52 50 72 Z" fill="#ecf0f1"/>
                    <path d="M50 72 C50 72 50 28 50 28 C50 28 58 18 68 24 C82 32 76 52 50 72 Z" fill="#2c3e50"/>`,
  snatch_steal: `<circle cx="36" cy="46" r="14" fill="none" stroke="#f4d03f" stroke-width="4"/>
                 <circle cx="64" cy="46" r="14" fill="none" stroke="#e74c3c" stroke-width="4"/>
                 <path d="M36 46 L64 46" stroke="#fff" stroke-width="4"/>`,
  lightning_vortex: `<polygon points="56,14 32,48 48,48 40,78 70,40 52,40" fill="#f1c40f" stroke="#fff" stroke-width="2"/>`,
  nobleman: `<circle cx="50" cy="46" r="24" fill="none" stroke="#d4ac0d" stroke-width="3"/>
             <path d="M32 28 L68 64 M68 28 L32 64" stroke="#f4d03f" stroke-width="5"/>`,
  swords: `<line x1="32" y1="16" x2="32" y2="74" stroke="#f9e79f" stroke-width="4.5"/>
           <line x1="50" y1="12" x2="50" y2="78" stroke="#ffffff" stroke-width="5"/>
           <line x1="68" y1="16" x2="68" y2="74" stroke="#f9e79f" stroke-width="4.5"/>
           <line x1="22" y1="28" x2="78" y2="28" stroke="#5dade2" stroke-width="3"/>`,
  painful_choice: `<rect x="18" y="34" width="16" height="24" rx="2" fill="#f4d03f"/>
                   <rect x="32" y="28" width="16" height="24" rx="2" fill="#a569bd"/>
                   <rect x="46" y="22" width="16" height="24" rx="2" fill="#5dade2"/>
                   <rect x="60" y="30" width="16" height="24" rx="2" fill="#e74c3c"/>
                   <rect x="42" y="50" width="18" height="26" rx="2" fill="#2ecc71" stroke="#fff" stroke-width="2"/>`,
  mst: `<ellipse cx="50" cy="46" rx="26" ry="20" fill="none" stroke="#d6eaf8" stroke-width="4"/>
        <ellipse cx="50" cy="46" rx="15" ry="11" fill="none" stroke="#5dade2" stroke-width="3.5"/>
        <circle cx="50" cy="46" r="5" fill="#fff"/>`,
  scapegoat: `<circle cx="34" cy="36" r="10" fill="#f9e79f"/><circle cx="66" cy="36" r="10" fill="#f5b7b1"/>
              <circle cx="34" cy="60" r="10" fill="#aed6f1"/><circle cx="66" cy="60" r="10" fill="#abebc6"/>`,
  premature_burial: `<polygon points="36,16 64,16 70,74 30,74" fill="#4a235a" stroke="#d2b4de" stroke-width="3"/>
                     <line x1="50" y1="26" x2="50" y2="62" stroke="#f4d03f" stroke-width="4"/>
                     <line x1="38" y1="40" x2="62" y2="40" stroke="#f4d03f" stroke-width="4"/>`,
  // Traps
  bottomless: `<ellipse cx="50" cy="56" rx="28" ry="14" fill="#0b101a" stroke="#5dade2" stroke-width="3"/>
               <ellipse cx="50" cy="56" rx="16" ry="7" fill="#1b4f72"/>
               <path d="M50 16 L50 50 M40 40 L50 52 L60 40" fill="none" stroke="#f1c40f" stroke-width="4" stroke-linecap="round"/>`,
  torrential: `<path d="M14 54 Q32 30 50 54 T86 54" fill="none" stroke="#aed6f1" stroke-width="5"/>
               <path d="M14 38 Q32 14 50 38 T86 38" fill="none" stroke="#5dade2" stroke-width="4"/>
               <path d="M14 68 Q32 48 50 68 T86 68" fill="none" stroke="#d6eaf8" stroke-width="4"/>`,
  sakuretsu: `<polygon points="50,14 60,36 84,36 64,52 72,76 50,60 28,76 36,52 16,36 40,36" fill="#f39c12" stroke="#e74c3c" stroke-width="3"/>
              <circle cx="50" cy="48" r="9" fill="#fff"/>`,
  dust_tornado: `<path d="M24 22 L76 22 L62 46 L38 46 Z" fill="#d4ac0d" opacity="0.85"/>
                 <path d="M36 48 L64 48 L56 74 L44 74 Z" fill="#b7950b"/>
                 <path d="M20 34 Q50 28 80 34" fill="none" stroke="#fef9e7" stroke-width="3"/>`,
  ring: `<circle cx="50" cy="46" r="24" fill="none" stroke="#f1c40f" stroke-width="6"/>
         <circle cx="50" cy="46" r="14" fill="none" stroke="#e74c3c" stroke-width="4" stroke-dasharray="6 4"/>
         <circle cx="50" cy="46" r="6" fill="#fff"/>`,
  call_of_haunted: `<path d="M30 76 L30 36 Q50 14 70 36 L70 76 Z" fill="#1b2631" stroke="#85c1e9" stroke-width="3"/>
                    <path d="M40 66 L44 44 L50 54 L56 40 L60 66" fill="none" stroke="#a569bd" stroke-width="4" stroke-linecap="round"/>`,
};

export function renderCardArtSvg(cardId) {
  const def = CARDS[cardId];
  if (!def) return '';
  const [c1, c2, c3] = def.palette || ['#34495e', '#1c2833', '#f1c40f'];
  const motif = MOTIFS[cardId] || `<circle cx="50" cy="46" r="20" fill="${c3}"/>`;
  const gid = `g_${cardId}`;
  return `<svg viewBox="0 0 100 92" class="card-art-svg" aria-hidden="true">
    <defs>
      <radialGradient id="${gid}" cx="50%" cy="42%" r="65%">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="65%" stop-color="${c2}"/>
        <stop offset="100%" stop-color="${c3}"/>
      </radialGradient>
    </defs>
    <rect width="100" height="92" fill="url(#${gid})"/>
    <circle cx="50" cy="46" r="40" fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="1"/>
    ${motif}
  </svg>`;
}

export function renderCardBackSvg() {
  return `<svg viewBox="0 0 100 140" class="card-back-svg" aria-hidden="true">
    <defs>
      <radialGradient id="cb_grad" cx="50%" cy="50%" r="60%">
        <stop offset="0%" stop-color="#1a0d08"/>
        <stop offset="55%" stop-color="#5d2e14"/>
        <stop offset="100%" stop-color="#2c1408"/>
      </radialGradient>
    </defs>
    <rect x="2" y="2" width="96" height="136" rx="6" fill="#8b5a2b" stroke="#d4af37" stroke-width="2.5"/>
    <rect x="9" y="9" width="82" height="122" rx="4" fill="url(#cb_grad)" stroke="#c89b3c" stroke-width="1.5"/>
    <ellipse cx="50" cy="70" rx="26" ry="44" fill="#120804" stroke="#b9770e" stroke-width="3"/>
    <ellipse cx="50" cy="70" rx="16" ry="28" fill="none" stroke="#d4af37" stroke-width="1.5" opacity="0.6"/>
  </svg>`;
}
