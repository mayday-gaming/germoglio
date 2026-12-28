import { hash2 } from '../core/rng';
import { MAX_STAGE } from '../sim/data/seeds';
import type { Plant, Sim } from '../sim/sim';
import { isWater, tileAt } from '../world/island';
import { depth, isoX, isoY, LEVEL_H } from './iso';
import type { Drawable } from './life';

/**
 * Animals: sheep in the gardens, ducks on the ponds, bees around the hives.
 * Like the inhabitants they are only for the eyes and are never saved.
 */

interface Sheep {
  home: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  wait: number;
  phase: number;
  dark: boolean;
}

const MAX_SHEEP = 14;
const SHEEP_SPEED = 0.25;

export class Fauna {
  private sheep = new Map<number, Sheep>();
  private timer = 0;
  private ponds: number[] = [];
  private hives: { k: number; targets: number[] }[] = [];

  private grassy(sim: Sim, x: number, y: number) {
    const t = tileAt(sim.island, Math.round(x), Math.round(y));
    if (!t || isWater(t.kind) || t.kind === 'rock' || t.kind === 'sand') return false;
    const p = sim.plants.get(sim.idx(Math.round(x), Math.round(y)));
    return !p || p.kind === 'moss' || p.kind === 'flowers';
  }

  update(sim: Sim, dt: number, night: number) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 1;
      const gardens: number[] = [];
      const ponds: number[] = [];
      const hives: Plant[] = [];
      for (const [k, p] of sim.plants) {
        if (p.kind === 'moss' && p.stage >= 2 && p.gen === 0) gardens.push(k);
        if (p.kind === 'water' && p.stage === MAX_STAGE && !p.form) ponds.push(k);
        if (p.kind === 'hive' && p.stage >= 2) hives.push(p);
      }
      gardens.sort((a, b) => a - b);
      ponds.sort((a, b) => a - b);

      this.ponds = ponds.slice(0, 24);
      // Bees visit flower beds and gardens close to their hive.
      this.hives = hives.slice(0, 10).map((h) => {
        const targets: number[] = [];
        for (let dy = -3; dy <= 3; dy++)
          for (let dx = -3; dx <= 3; dx++) {
            const n = sim.plantAt(h.gx + dx, h.gy + dy);
            if (
              n &&
              (n.kind === 'flowers' || n.kind === 'moss' || n.kind === 'tree') &&
              n.stage >= 2
            )
              targets.push(sim.idx(n.gx, n.gy));
          }
        return { k: sim.idx(h.gx, h.gy), targets };
      });
      // One sheep for every second garden.
      const homes = new Set(gardens.filter((_, i) => i % 2 === 0).slice(0, MAX_SHEEP));
      for (const k of this.sheep.keys()) if (!homes.has(k)) this.sheep.delete(k);
      for (const k of homes) {
        if (this.sheep.has(k)) continue;
        const gx = k % sim.size;
        const gy = Math.floor(k / sim.size);
        this.sheep.set(k, {
          home: k,
          x: gx,
          y: gy,
          tx: gx,
          ty: gy,
          wait: hash2(gx, gy, 7) * 3,
          phase: hash2(gx, gy, 8) * 10,
          dark: hash2(gx, gy, 9) < 0.15,
        });
      }
    }
    for (const s of this.sheep.values()) {
      const dx = s.tx - s.x;
      const dy = s.ty - s.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.02) {
        const step = Math.min(d, SHEEP_SPEED * dt);
        s.x += (dx / d) * step;
        s.y += (dy / d) * step;
        continue;
      }
      s.wait -= dt;
      if (s.wait > 0) continue;
      // Sheep sleep at night, nibble during the day.
      s.wait = night > 0.6 ? 6 : 2 + Math.random() * 5;
      if (night > 0.6) continue;
      const gx = s.home % sim.size;
      const gy = Math.floor(s.home / sim.size);
      for (let tries = 0; tries < 6; tries++) {
        const tx = gx + (Math.random() * 2 - 1) * 2.4;
        const ty = gy + (Math.random() * 2 - 1) * 2.4;
        if (this.grassy(sim, tx, ty) && this.grassy(sim, (tx + s.x) / 2, (ty + s.y) / 2)) {
          s.tx = tx;
          s.ty = ty;
          break;
        }
      }
    }
  }

  drawables(sim: Sim, time: number, night: number, motion: number, snow: number): Drawable[] {
    const out: Drawable[] = [];
    const level = (x: number, y: number) =>
      (tileAt(sim.island, Math.round(x), Math.round(y))?.level ?? 0) * LEVEL_H;

    for (const s of this.sheep.values()) {
      const z = level(s.x, s.y);
      const x = isoX(s.x, s.y);
      const y = isoY(s.x, s.y) - z + 3;
      const moving = Math.hypot(s.tx - s.x, s.ty - s.y) > 0.02;
      const face = isoX(s.tx, s.ty) >= x ? 1 : -1;
      const bob = moving ? Math.abs(Math.sin((time * 7 + s.phase) * motion)) * 0.8 : 0;
      const graze =
        !moving && night < 0.6 ? Math.max(0, Math.sin((time * 0.8 + s.phase) * motion)) : 0;
      const asleep = night > 0.6;
      out.push({
        d: depth(s.x, s.y) + 0.35,
        x,
        y: y - 4,
        draw: (ctx) => {
          ctx.fillStyle = 'rgba(30,40,30,0.2)';
          ctx.beginPath();
          ctx.ellipse(x, y, 5, 2, 0, 0, Math.PI * 2);
          ctx.fill();
          // Legs.
          if (!asleep) {
            ctx.strokeStyle = 'hsl(220,15%,25%)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (const lx of [-2.5, -1, 1.5, 3]) {
              ctx.moveTo(x + lx * face, y - 3 - bob);
              ctx.lineTo(x + lx * face, y - 0.3);
            }
            ctx.stroke();
          }
          const by = y - (asleep ? 2.5 : 5) - bob;
          const wool = s.dark ? 'hsl(25,12%,34%)' : `hsl(40,20%,${94 - snow * 4}%)`;
          ctx.fillStyle = wool;
          for (const [ox, oy, r] of [
            [-2, 0, 2.8],
            [1.2, -0.6, 3],
            [-0.4, -1.6, 2.6],
            [2.8, 0.4, 2.2],
          ] as const) {
            ctx.beginPath();
            ctx.arc(x + ox * face, by + oy, r, 0, Math.PI * 2);
            ctx.fill();
          }
          // Head, lowered while grazing.
          const hx = x + 5 * face;
          const hy = by - 1 + graze * 3.5;
          ctx.fillStyle = 'hsl(25,18%,26%)';
          ctx.beginPath();
          ctx.ellipse(hx, hy, 1.9, 1.5, face * 0.3, 0, Math.PI * 2);
          ctx.fill();
          if (asleep) {
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.font = '600 6px system-ui, sans-serif';
            const zz = (time * 0.6 + s.phase) % 1;
            ctx.globalAlpha = 1 - zz;
            ctx.fillText('z', x + 3, by - 6 - zz * 6);
            ctx.globalAlpha = 1;
          }
        },
      });
    }

    // Ducks paddle in small circles on the ponds.
    for (const k of this.ponds) {
      if (snow > 0.6) break; // frozen ponds: the ducks are away
      const gx = k % sim.size;
      const gy = Math.floor(k / sim.size);
      const n = hash2(gx, gy, 11) < 0.5 ? 1 : 2;
      for (let i = 0; i < n; i++) {
        const a = (time * 0.35 + i * Math.PI + hash2(gx, gy, 12) * 6) * motion;
        const u = gx + Math.cos(a) * 0.2;
        const v = gy + Math.sin(a) * 0.2;
        const x = isoX(u, v);
        const y = isoY(u, v) - level(gx, gy) + 1;
        const face = Math.cos(a + Math.PI / 2) - Math.sin(a + Math.PI / 2) >= 0 ? 1 : -1;
        const baby = i === 1;
        const r = baby ? 0.65 : 1;
        out.push({
          d: depth(gx, gy) + 0.2,
          draw: (ctx) => {
            ctx.strokeStyle = 'rgba(255,255,255,0.45)';
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.ellipse(x - face * 2, y + 0.6, 4 * r, 1.3 * r, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = baby ? 'hsl(50,80%,70%)' : 'hsl(30,30%,90%)';
            ctx.beginPath();
            ctx.ellipse(x, y - 1.5 * r, 3.2 * r, 1.8 * r, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = baby ? 'hsl(50,80%,66%)' : 'hsl(150,45%,34%)';
            ctx.beginPath();
            ctx.arc(x + 2.6 * r * face, y - 3.8 * r, 1.5 * r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'hsl(36,90%,56%)';
            ctx.fillRect(x + (face > 0 ? 3.8 : -5.2) * r, y - 4 * r, 1.4 * r, 0.8 * r);
          },
        });
      }
    }

    // Bees: tiny dots flying to nearby flowers and back. Asleep at night and in winter.
    if (night < 0.55 && snow < 0.5) {
      for (const h of this.hives) {
        const hx = h.k % sim.size;
        const hy = Math.floor(h.k / sim.size);
        const hp = sim.plants.get(h.k);
        const top = (hp?.stage === MAX_STAGE ? 20 : 14) + level(hx, hy);
        for (let b = 0; b < 5; b++) {
          const seed = hash2(hx, hy, 20 + b);
          const period = 5 + seed * 4;
          const t = ((time * motion) / period + seed) % 1;
          const target = h.targets.length
            ? h.targets[Math.floor((time * motion) / period + seed * 7) % h.targets.length]!
            : h.k;
          const tx = target % sim.size;
          const ty = Math.floor(target / sim.size);
          // Out and back on a gentle arc, with a little buzz.
          const k = Math.sin(t * Math.PI);
          const u = hx + (tx - hx) * k + Math.sin(time * 9 + b) * 0.08;
          const v = hy + (ty - hy) * k + Math.cos(time * 8 + b) * 0.08;
          const z = top * (1 - k) + (level(tx, ty) + 8) * k + Math.sin(t * Math.PI) * 10;
          const x = isoX(u, v);
          const y = isoY(u, v) - z;
          out.push({
            d: depth(u, v) + 0.6,
            draw: (ctx) => {
              ctx.fillStyle = 'rgba(255,255,255,0.7)';
              const flap = Math.sin(time * 60 + b) > 0 ? 1.2 : 0.7;
              ctx.beginPath();
              ctx.ellipse(x - 0.4, y - 1.2, 1, flap, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = 'hsl(46,95%,52%)';
              ctx.beginPath();
              ctx.ellipse(x, y, 1.4, 1, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = 'hsl(30,30%,18%)';
              ctx.fillRect(x - 0.2, y - 1, 0.6, 2);
            },
          });
        }
      }
    }
    return out;
  }

  /** Count of animals, for the achievement and the welcome card. */
  count() {
    return this.sheep.size + this.ponds.length;
  }
}
