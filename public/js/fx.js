// 60fps Modern Game Canvas VFX Engine
// Renders ambient sacred duel circle, drifting golden/cyan embers, summon magic rings,
// kinetic attack trajectories + sword slashes, banish vortices, shatter explosions, and Fiber Jar time spirals.

class DuelVFX {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.raf = null;
    this.t = 0;
    this.mode = 'menu'; // 'menu' | 'duel'
    this.turnAccent = 'cyan'; // 'cyan' | 'crimson' | 'gold'
    this.ambient = [];
    this.particles = [];
    this.rings = [];
    this.beams = [];
    this.slashes = [];
    this.dragArrow = null; // { x1, y1, x2, y2, snapped }
    this.targetArcs = []; // [{ x1, y1, x2, y2, color, life }]
  }

  setDragArrow(arrow) {
    this.dragArrow = arrow;
  }

  addTargetArc(x1, y1, x2, y2, color = '#e5482b') {
    this.targetArcs.push({ x1, y1, x2, y2, color, life: 1 });
  }

  mount(canvas) {
    if (!canvas) return;
    if (this.canvas === canvas) return;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    if (!this._boundResize) {
      this._boundResize = () => this.resize();
      window.addEventListener('resize', this._boundResize);
    }
    this.seedAmbient();
    if (!this.raf) this.loop();
  }

  resize() {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * this.dpr);
    this.canvas.height = Math.floor(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setContext(mode, turnAccent = 'cyan') {
    this.mode = mode;
    this.turnAccent = turnAccent;
  }

  seedAmbient() {
    this.ambient = [];
    const count = this.w < 600 ? 18 : 30;
    for (let i = 0; i < count; i++) {
      this.ambient.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        r: 0.7 + Math.random() * 1.4,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -0.12 - Math.random() * 0.28,
        alpha: 0.08 + Math.random() * 0.24,
        gold: Math.random() < 0.52,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  // ===== EFFECT SPAWNERS =====

  spawnSummon(x, y, boss = false) {
    const color = boss ? '#f2c15a' : '#f3ece0';
    const color2 = boss ? '#e5482b' : '#d89b3c';
    this.rings.push({ x, y, r: 10, maxR: boss ? 190 : 105, alpha: 1, color, lw: boss ? 4 : 2.6, speed: boss ? 5.6 : 3.8, hex: true });
    this.rings.push({ x, y, r: 4, maxR: boss ? 130 : 72, alpha: 0.9, color: color2, lw: 2, speed: boss ? 4.2 : 2.8, hex: false });
    const n = boss ? 52 : 24;
    for (let i = 0; i < n; i++) {
      const ang = (Math.PI * 2 * i) / n + Math.random() * 0.25;
      const spd = (boss ? 2.5 : 1.5) + Math.random() * (boss ? 6.5 : 4);
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (boss ? 1.2 : 0.6),
        r: (boss ? 2.2 : 1.6) + Math.random() * 2.4,
        life: 1,
        decay: 0.018 + Math.random() * 0.016,
        color: i % 2 === 0 ? color : color2,
        glow: true,
      });
    }
  }

  spawnActivate(x, y, isTrap = false) {
    const color = isTrap ? '#e5482b' : '#2db883';
    this.rings.push({ x, y, r: 8, maxR: 115, alpha: 1, color, lw: 3, speed: 4.5, hex: true });
    for (let i = 0; i < 20; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 4.2;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 1.5 + Math.random() * 2.2,
        life: 1,
        decay: 0.024 + Math.random() * 0.015,
        color,
        glow: true,
      });
    }
  }

  spawnAttack(x1, y1, x2, y2, isPlayer = true) {
    const color = isPlayer ? '#f2c15a' : '#e5482b';
    const core = isPlayer ? '#fffaf0' : '#ffd8cf';
    this.beams.push({ x1, y1, x2, y2, progress: 0, life: 1, color, core });
    setTimeout(() => {
      this.slashes.push({ x: x2, y: y2, angle: -0.65 + (Math.random() - 0.5) * 0.5, len: 135, life: 1, color, core });
      this.slashes.push({ x: x2, y: y2, angle: 0.65 + (Math.random() - 0.5) * 0.4, len: 95, life: 1, color: '#e5482b', core: '#ffffff' });
      this.rings.push({ x: x2, y: y2, r: 10, maxR: 120, alpha: 1, color, lw: 3.5, speed: 6.2, hex: false });
      for (let i = 0; i < 34; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.2 + Math.random() * 7.5;
        this.particles.push({
          x: x2, y: y2,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 1.8 + Math.random() * 2.8,
          life: 1,
          decay: 0.025 + Math.random() * 0.02,
          color: i % 3 === 0 ? '#f3ece0' : color,
          glow: true,
        });
      }
      this.triggerShake();
    }, 150);
  }

  spawnBurst(x, y, kind = 'destroy') {
    const isBanish = kind === 'banish';
    const color = isBanish ? '#a96eff' : '#ff6b4a';
    const color2 = isBanish ? '#38d6ff' : '#f5cb5c';
    this.rings.push({ x, y, r: isBanish ? 95 : 10, maxR: isBanish ? 8 : 135, alpha: 1, color, lw: 3.5, speed: isBanish ? -4.5 : 5.4, hex: isBanish });
    for (let i = 0; i < 36; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 6.5;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2 + Math.random() * 3,
        life: 1,
        decay: 0.02 + Math.random() * 0.018,
        color: i % 2 === 0 ? color : color2,
        glow: true,
      });
    }
    this.triggerShake();
  }

  spawnFiberJar() {
    const cx = this.w / 2;
    const cy = this.h / 2;
    for (let k = 0; k < 3; k++) {
      this.rings.push({ x: cx, y: cy, r: 20 + k * 35, maxR: Math.max(this.w, this.h) * 0.65, alpha: 1, color: k % 2 === 0 ? '#2ee59d' : '#f5cb5c', lw: 3.5, speed: 7 + k * 1.5, hex: true });
    }
    for (let i = 0; i < 65; i++) {
      const ang = (Math.PI * 2 * i) / 65;
      const spd = 3 + Math.random() * 8;
      this.particles.push({
        x: cx, y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2 + Math.random() * 3.2,
        life: 1,
        decay: 0.015 + Math.random() * 0.012,
        color: i % 2 === 0 ? '#2ee59d' : '#f5cb5c',
        glow: true,
      });
    }
    this.triggerShake();
  }

  triggerShake() {
    const stage = document.querySelector('.md-stage');
    if (!stage) return;
    stage.classList.remove('vfx-shake');
    void stage.offsetWidth;
    stage.classList.add('vfx-shake');
  }

  // ===== RENDER LOOP =====

  loop() {
    this.raf = requestAnimationFrame(() => this.loop());
    const ctx = this.ctx;
    if (!ctx) return;
    this.t += 0.012;
    ctx.clearRect(0, 0, this.w, this.h);

    // 1. Rotating Sacred Geometry Duel Circle in background
    this.drawSacredCircle(ctx);

    // 2. Ambient drifting embers
    for (const p of this.ambient) {
      p.x += p.vx + Math.sin(this.t + p.phase) * 0.14;
      p.y += p.vy;
      if (p.y < -10) { p.y = this.h + 10; p.x = Math.random() * this.w; }
      if (p.x < -10) p.x = this.w + 10;
      if (p.x > this.w + 10) p.x = -10;
      const flicker = 0.65 + 0.35 * Math.sin(this.t * 3 + p.phase);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.gold
        ? `rgba(229, 72, 43, ${p.alpha * flicker})`
        : this.turnAccent === 'crimson'
          ? `rgba(229, 72, 43, ${p.alpha * flicker})`
          : `rgba(243, 236, 224, ${p.alpha * flicker})`;
      ctx.fill();
    }

    // 3. Expanding/Imploding Magic Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.r += r.speed;
      r.alpha -= 0.026;
      const done = r.alpha <= 0 || (r.speed > 0 ? r.r >= r.maxR : r.r <= r.maxR);
      if (done) { this.rings.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lw;
      ctx.shadowBlur = 16;
      ctx.shadowColor = r.color;
      ctx.beginPath();
      if (r.hex) {
        const sides = 6;
        for (let s = 0; s <= sides; s++) {
          const a = (Math.PI * 2 * s) / sides + this.t * 2;
          const px = r.x + Math.cos(a) * r.r;
          const py = r.y + Math.sin(a) * r.r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      } else {
        ctx.arc(r.x, r.y, Math.max(1, r.r), 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 4. Attack Energy Trajectories
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.progress = Math.min(1, b.progress + 0.14);
      if (b.progress >= 1) b.life -= 0.07;
      if (b.life <= 0) { this.beams.splice(i, 1); continue; }

      const cx = b.x1 + (b.x2 - b.x1) * b.progress;
      const cy = b.y1 + (b.y2 - b.y1) * b.progress;
      const tailP = Math.max(0, b.progress - 0.45);
      const tx = b.x1 + (b.x2 - b.x1) * tailP;
      const ty = b.y1 + (b.y2 - b.y1) * tailP;

      ctx.save();
      ctx.globalAlpha = Math.max(0, b.life);
      ctx.lineCap = 'round';
      ctx.shadowBlur = 22;
      ctx.shadowColor = b.color;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 10 * b.life;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      ctx.strokeStyle = b.core;
      ctx.lineWidth = 4 * b.life;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, 7 * b.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Kinetic Impact Slashes
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= 0.055;
      if (s.life <= 0) { this.slashes.splice(i, 1); continue; }
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = Math.max(0, s.life);
      const half = s.len * (1.2 - s.life * 0.4);
      ctx.shadowBlur = 20;
      ctx.shadowColor = s.color;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(-half, 0);
      ctx.quadraticCurveTo(0, -10 * s.life, half, 0);
      ctx.quadraticCurveTo(0, 10 * s.life, -half, 0);
      ctx.fill();
      ctx.fillStyle = s.core;
      ctx.beginPath();
      ctx.moveTo(-half * 0.8, 0);
      ctx.quadraticCurveTo(0, -4 * s.life, half * 0.8, 0);
      ctx.quadraticCurveTo(0, 4 * s.life, -half * 0.8, 0);
      ctx.fill();
      ctx.restore();
    }

    // 6. Burst Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= p.decay;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      if (p.glow) {
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Temporary Targeting Arcs (AI actions / Chain links)
    for (let i = this.targetArcs.length - 1; i >= 0; i--) {
      const a = this.targetArcs[i];
      a.life -= 0.016;
      if (a.life <= 0) { this.targetArcs.splice(i, 1); continue; }
      this.drawCurvedArrow(ctx, a.x1, a.y1, a.x2, a.y2, a.color, Math.min(1, a.life * 1.4), true);
    }

    // 8. Live Interactive Drag-to-Attack Targeting Arrow
    if (this.dragArrow) {
      const d = this.dragArrow;
      this.drawCurvedArrow(ctx, d.x1, d.y1, d.x2, d.y2, d.snapped ? '#e5482b' : '#f3ece0', 0.95, d.snapped);
    }
  }

  drawCurvedArrow(ctx, x1, y1, x2, y2, color, alpha, hot) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - Math.min(70, Math.hypot(x2 - x1, y2 - y1) * 0.25);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = hot ? 4.5 : 3;
    ctx.lineCap = 'round';
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -this.t * 110;
    ctx.shadowBlur = hot ? 16 : 8;
    ctx.shadowColor = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();

    // Arrowhead at (x2, y2) tangent to curve end (mx, my) -> (x2, y2)
    const ang = Math.atan2(y2 - my, x2 - mx);
    const size = hot ? 15 : 12;
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - size * Math.cos(ang - 0.45), y2 - size * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - size * Math.cos(ang + 0.45), y2 - size * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();

    if (hot) {
      ctx.strokeStyle = '#f3ece0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x2, y2, 16 + Math.sin(this.t * 10) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawSacredCircle(ctx) {
    const cx = this.mode === 'duel' && this.w >= 960 ? (this.w + 292) / 2 : this.w / 2;
    const cy = this.mode === 'duel' ? this.h * 0.46 : this.h * 0.34;
    const baseR = Math.min(this.w, this.h) * (this.mode === 'duel' ? 0.28 : 0.36);
    const strokeMain = this.turnAccent === 'crimson'
      ? 'rgba(229, 72, 43, 0.075)'
      : 'rgba(243, 236, 224, 0.055)';
    const strokeGold = 'rgba(216, 155, 60, 0.055)';

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.t * 0.18);

    // Outer dashed rune ring
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, baseR, 0, Math.PI * 2);
    ctx.stroke();

    // Inner solid gold ring
    ctx.setLineDash([]);
    ctx.strokeStyle = strokeGold;
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating inscribed 6-point star / hexagon
    ctx.rotate(-this.t * 0.34);
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = 1;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (Math.PI * 2 * i) / 3 + (k * Math.PI) / 3;
        const x = Math.cos(a) * baseR * 0.78;
        const y = Math.sin(a) * baseR * 0.78;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

export const vfx = new DuelVFX();
