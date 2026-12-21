// Authentic Official Yu-Gi-Oh! Card Image Renderer
// Uses locally bundled official card scans (/assets/cards/*.jpg) for instant offline & Cloudflare Edge loading.

import { CARDS } from './cards.js';

export function getCardImageUrl(cardId) {
  if (!cardId || !CARDS[cardId]) return '/assets/cards/card_back.jpg';
  return `/assets/cards/${cardId}.jpg`;
}

export function getCardBackUrl() {
  return '/assets/cards/card_back.jpg';
}

export function renderCardImage(cardId, alt = '', cls = 'real-card-img') {
  const src = getCardImageUrl(cardId);
  const safeAlt = String(alt || cardId || '').replace(/"/g, '&quot;');
  return `<img src="${src}" alt="${safeAlt}" class="${cls}" draggable="false" loading="eager" decoding="async" />`;
}

export function renderCardBackImage(cls = 'real-card-img') {
  return `<img src="${getCardBackUrl()}" alt="Card Back" class="${cls}" draggable="false" loading="eager" decoding="async" />`;
}
