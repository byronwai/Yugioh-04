# Yu-Gi-Oh! 04 Format Duel (遊戲王 04 環境決鬥 / 遊戯王 04環境デュエル)

Mobile-first trilingual (**繁體中文 / English / 日本語**) Yu-Gi-Oh! **04 Format (2004 New Expert Rules)** web duel game, built for both **Local Mobile LAN Web** and **Cloudflare Workers + Durable Objects**.

Based on the classic 40-card mirror format guide: https://theygopedia.blogspot.com/2021/01/04.html

## Features
- **Exact 40-Card 04 Mirror Deck** (19 Monsters / 14 Spells / 7 Traps) with bespoke offline SVG card artwork & full ZH / EN / JA names, texts, and tactical tips.
- **Authentic 2004 New Expert Rules**:
  - Turn 1 player draws on Turn 1 (cannot attack Turn 1).
  - **2004 Summon Priority**: Turn player can immediately fire Ignition Effects (`Exiled Force`, `Tribe-Infecting Virus`, `Black Luster Soldier - Envoy of the Beginning`) as CL1 on summon before opponent can chain `Bottomless Trap Hole`, `Torrential Tribute`, or `Ring of Destruction`.
  - **2004 Pre-Errata Rulings**: Infinite `Sinister Serpent`, any-turn/self-target/draw-capable `Ring of Destruction`, `Fiber Jar` shuffling itself even on battle destruction (and `D.D. Warrior Lady` chaining as CL2 to banish `Fiber Jar`), `Jinzo` + `Call of the Haunted` full revival, `Spirit Reaper` targeting self-destruct.
- **3 Play Modes**:
  1. **Solo vs 04 Tactical AI**
  2. **Online / LAN PvP Room** (4-letter room code + invite link)
  3. **Pass & Play** (local 2-player on one phone with turn privacy screens)

## 1. Local Mobile Web Version (Zero Dependencies)
```bash
npm run dev:local
```
- Desktop: `http://localhost:8788`
- Mobile (same Wi-Fi): open the LAN IP URL printed in the terminal (e.g. `http://192.168.x.x:8788`).

## 2. Cloudflare Worker Version (Auto-Deployed via GitHub)
- Live URL: https://yugioh-04-duel.byronwai.workers.dev
- GitHub Repo: https://github.com/byronwai/Yugioh-04
- Connected to **Cloudflare Workers Builds** on branch `main` (`npm ci && npm test` → `npx wrangler deploy`).

Local Worker preview:
```bash
npm install
npm run dev:worker
```
Manual deploy (optional):
```bash
npx wrangler login
npm run deploy:worker
```

## Run Tests
```bash
npm test
```
