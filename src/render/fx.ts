import { mulberry32, seedFromString } from '../core/rng';
import { isWater, tileAt, type Island } from '../world/island';
import { isoX, isoY, TILE_H, TILE_W } from './iso';
import type { Season } from '../sim/clock';
import { BLADE, hsl } from './palette';
import { surfaceLevel } from './terrain';

/** Living details drawn every frame on top of the cached terrain. */
interface Sparkle {
  x: number;
  y: number;
  phase: number;
  speed: number;
  len: number;
}
interface Foam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  nx: number;
  ny: number;
  phase: number;
}
interface Blade {
  tile: number;
  x: number;
  y: number;
  h: number;
  lean: number;
  phase: number;
}
interface Flower {
  tile: number;
  x: number;
  y: number;
  h: number;
  hue: number;
  phase: number;
}
interface Cloud {
  x: number;
  y: number;
  r: number;
  stretch: number;
}

export class LivingWorld {
  sparkles: Sparkle[] = [];
  foam: Foam[] = [];
  blades: Blade[] = [];
  flowers: Flower[] = [];
  clouds: Cloud[] = [];
  private span = { minX: 0, maxX: 0, minY: 0, maxY: 0 };

  constructor(island: Island) {
    const rnd = mulberry32(seedFromString(island.seedCode) ^ 0x9e3779b9);
    const n = island.size;
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;

    for (let gy = 0; gy < n; gy++) {
      for (let gx = 0; gx < n; gx++) {
        const t = tileAt(island, gx, gy)!;
        const water = isWater(t.kind);
        const lvl = surfaceLevel(t.level, water);
        const cx = isoX(gx, gy);
        const cy = isoY(gx, gy, lvl);
        // Random point inside the inner part of the diamond.
        const inner = () => {
          const u = rnd() - 0.5;
          const v = rnd() - 0.5;
          return { x: cx + (u - v) * hw * 0.9, y: cy + (u + v) * hh * 0.9 };
        };

        if (water) {
          if (rnd() < 0.55) {
            const p = inner();
            this.sparkles.push({
              ...p,
              phase: rnd() * 100,
              speed: 0.5 + rnd() * 0.9,
              len: 4 + rnd() * 6,
            });
          }
          if (t.kind === 'water') {
            // Foam only on the back edges, where land meets water visibly.
            const backX = tileAt(island, gx - 1, gy);
            const backY = tileAt(island, gx, gy - 1);
            if (backX && !isWater(backX.kind))
              this.foam.push({
                x1: cx - hw,
                y1: cy,
                x2: cx,
                y2: cy - hh,
                nx: 0.45,
                ny: 0.89,
                phase: rnd() * 10,
              });
            if (backY && !isWater(backY.kind))
              this.foam.push({
                x1: cx,
                y1: cy - hh,
                x2: cx + hw,
                y2: cy,
                nx: -0.45,
                ny: 0.89,
                phase: rnd() * 10,
              });
          }
          continue;
        }

        // Grass only where nothing taller in front would cover it.
        const fl = tileAt(island, gx, gy + 1);
        const fr = tileAt(island, gx + 1, gy);
        const occluded = (fl && fl.level > t.level) || (fr && fr.level > t.level);
        if (occluded) continue;
        if ((t.kind === 'grass' || t.kind === 'meadow') && rnd() < 0.42) {
          const p = inner();
          const count = 3 + Math.floor(rnd() * 3);
          for (let i = 0; i < count; i++)
            this.blades.push({
              tile: gy * n + gx,
              x: p.x + (rnd() - 0.5) * 6,
              y: p.y + (rnd() - 0.5) * 2,
              h: 5 + rnd() * 5,
              lean: (rnd() - 0.5) * 0.6,
              phase: rnd() * 0.6,
            });
        }
        if (t.kind === 'meadow' && rnd() < 0.18) {
          const p = inner();
          const hues = [8, 45, 280, 330, 200];
          this.flowers.push({
            tile: gy * n + gx,
            ...p,
            h: 6 + rnd() * 4,
            hue: hues[Math.floor(rnd() * hues.length)]!,
            phase: rnd() * 6,
          });
        }
      }
    }

    // Painter's order for small sprites.
    this.blades.sort((a, b) => a.y - b.y);
    this.flowers.sort((a, b) => a.y - b.y);

    this.span = {
      minX: isoX(0, n - 1) - 300,
      maxX: isoX(n - 1, 0) + 300,
      minY: isoY(0, 0, island.maxLevel) - 300,
      maxY: isoY(n - 1, n - 1) + 300,
    };
    for (let i = 0; i < 6; i++)
      this.clouds.push({
        x: this.span.minX + rnd() * (this.span.maxX - this.span.minX),
        y: this.span.minY + rnd() * (this.span.maxY - this.span.minY),
        r: 140 + rnd() * 160,
        stretch: 0.45 + rnd() * 0.2,
      });
  }

  /** A few spots in the grass where fireflies dance on summer nights. */
  fireflySpots(count: number) {
    const out: { x: number; y: number; phase: number }[] = [];
    if (!this.blades.length) return out;
    for (let i = 0; i < count; i++) {
      const b = this.blades[(i * 7919) % this.blades.length]!;
      out.push({ x: b.x, y: b.y - 6, phase: i * 1.7 });
    }
    return out;
  }

  /** Wind: a slow-turning direction with gentle gusts. */
  wind(time: number) {
    const gust = 0.6 + 0.4 * Math.sin(time * 0.23) * Math.sin(time * 0.071 + 1.3);
    return { dx: Math.cos(time * 0.013) * 14 * gust, dy: Math.sin(time * 0.013) * 7 * gust, gust };
  }

  update(dt: number, time: number) {
    const w = this.wind(time);
    const s = this.span;
    for (const c of this.clouds) {
      c.x += w.dx * dt;
      c.y += w.dy * dt;
      const pad = c.r;
      if (c.x > s.maxX + pad) c.x = s.minX - pad;
      if (c.x < s.minX - pad) c.x = s.maxX + pad;
      if (c.y > s.maxY + pad) c.y = s.minY - pad;
      if (c.y < s.minY - pad) c.y = s.maxY + pad;
    }
  }

  /** Draw everything that lives on the water (below land sprites). */
  drawWater(
    ctx: CanvasRenderingContext2D,
    time: number,
    view: { minX: number; maxX: number; minY: number; maxY: number },
    motion: number,
  ) {
    // Shore foam: lines that breathe in and out from the beach.
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.6;
    for (const f of this.foam) {
      if (f.x2 < view.minX || f.x1 > view.maxX || f.y1 < view.minY - 20 || f.y1 > view.maxY + 20)
        continue;
      const k = 0.5 + 0.5 * Math.sin(time * 0.9 * motion + f.phase);
      const off = 1.5 + k * 5;
      ctx.strokeStyle = `rgba(255,255,255,${(0.55 - k * 0.35).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(f.x1 + f.nx * off, f.y1 + f.ny * off);
      ctx.lineTo(f.x2 + f.nx * off, f.y2 + f.ny * off);
      ctx.stroke();
    }
    // Sun glints.
    ctx.fillStyle = '#fff';
    for (const s of this.sparkles) {
      if (s.x < view.minX || s.x > view.maxX || s.y < view.minY || s.y > view.maxY) continue;
      const v = Math.sin(time * s.speed * motion + s.phase);
      if (v <= 0.55) continue;
      const a = Math.pow((v - 0.55) / 0.45, 2) * 0.75;
      ctx.globalAlpha = a;
      ctx.fillRect(s.x - s.len / 2, s.y, s.len, 1.4);
    }
    ctx.globalAlpha = 1;
  }

  /** Grass and flowers swaying in the wind. */
  drawLand(
    ctx: CanvasRenderingContext2D,
    time: number,
    view: { minX: number; maxX: number; minY: number; maxY: number },
    motion: number,
    occupied: (tile: number) => boolean = () => false,
    season: Season = 'spring',
  ) {
    const w = this.wind(time);
    const strength = (0.25 + w.gust * 0.35) * motion;
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.3;
    const [bh, bs, bl] = BLADE[season];
    ctx.strokeStyle = hsl(bh, bs, bl, 0.85);
    ctx.beginPath();
    for (const b of this.blades) {
      if (occupied(b.tile)) continue;
      if (b.x < view.minX || b.x > view.maxX || b.y < view.minY || b.y > view.maxY) continue;
      const sway = Math.sin(time * 1.7 + b.x * 0.021 + b.y * 0.013 + b.phase) * strength + b.lean;
      ctx.moveTo(b.x, b.y);
      ctx.quadraticCurveTo(b.x + sway * b.h * 0.3, b.y - b.h * 0.6, b.x + sway * b.h, b.y - b.h);
    }
    ctx.stroke();

    // Flowers rest in winter and thin out in autumn.
    if (season === 'winter') return;
    for (const f of this.flowers) {
      if (season === 'autumn' && f.phase > 2) continue;
      if (occupied(f.tile)) continue;
      if (f.x < view.minX || f.x > view.maxX || f.y < view.minY || f.y > view.maxY) continue;
      const sway = Math.sin(time * 1.5 + f.x * 0.02 + f.phase) * strength;
      const tx = f.x + sway * f.h;
      const ty = f.y - f.h;
      ctx.strokeStyle = hsl(105, 28, 42);
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.quadraticCurveTo(f.x + sway * f.h * 0.3, f.y - f.h * 0.6, tx, ty);
      ctx.stroke();
      ctx.fillStyle = hsl(f.hue, 70, 78);
      ctx.beginPath();
      ctx.arc(tx, ty, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hsl(48, 90, 70);
      ctx.fillRect(tx - 0.6, ty - 0.6, 1.2, 1.2);
    }
  }

  /** Slow cloud shadows gliding over everything. */
  drawClouds(ctx: CanvasRenderingContext2D, density = 1) {
    for (const c of this.clouds) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(1, c.stretch);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c.r);
      g.addColorStop(0, `rgba(40,60,80,${(0.1 * density).toFixed(3)})`);
      g.addColorStop(0.6, `rgba(40,60,80,${(0.05 * density).toFixed(3)})`);
      g.addColorStop(1, 'rgba(40,60,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-c.r, -c.r, c.r * 2, c.r * 2);
      ctx.restore();
    }
  }
}
