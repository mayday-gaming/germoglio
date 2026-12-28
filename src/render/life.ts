import { hash2 } from '../core/rng';
import { MAX_STAGE } from '../sim/data/seeds';
import type { Sim } from '../sim/sim';
import { isWater, tileAt } from '../world/island';
import { depth, isoX, isoY, LEVEL_H } from './iso';
import type { Light } from './plants';

/**
 * The little people of the island. They are purely for the eyes: they
 * live in houses, stroll around, sit on bridges, and light lanterns at
 * night. Derived from the village each frame, never saved.
 */

interface Person {
  home: number;
  /** Current and next tile, and progress between them. */
  x: number;
  y: number;
  nx: number;
  ny: number;
  k: number;
  wait: number;
  hue: number;
  hat: number;
  phase: number;
  /** Carries a lantern on night walks. */
  lantern: boolean;
}

export interface Drawable {
  d: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
  /** World position of a small creature: when hidden behind something tall, it shows through. */
  x?: number;
  y?: number;
}

const SPEED = 0.55; // tiles per second
const MAX_PEOPLE = 40;

export class Inhabitants {
  private people = new Map<number, Person>();
  private timer = 0;

  /** Homes are mature-ish houses; a few special buildings have a keeper too. */
  private homes(sim: Sim) {
    const homes: number[] = [];
    for (const [k, p] of sim.plants) {
      const house = p.kind === 'wood' && p.form !== 'bridge' && p.stage >= 2;
      const keeper =
        (p.kind === 'lighthouse' || p.kind === 'mill' || p.kind === 'bell') &&
        p.stage === MAX_STAGE;
      if (house || keeper) homes.push(k);
    }
    return homes.sort((a, b) => a - b).slice(0, MAX_PEOPLE);
  }

  private walkable(sim: Sim, x: number, y: number, home: number) {
    const t = tileAt(sim.island, x, y);
    if (!t) return false;
    const p = sim.plants.get(sim.idx(x, y));
    if (isWater(t.kind)) return p?.form === 'bridge' && p.stage >= 2;
    if (!p) return true;
    // Gardens, lawns and puddles can be walked on; buildings cannot (except one's own door).
    return p.kind === 'moss' || (p.kind === 'water' && p.stage <= 1) || sim.idx(x, y) === home;
  }

  update(sim: Sim, dt: number, night: number) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 1;
      const homes = this.homes(sim);
      const set = new Set(homes);
      for (const k of this.people.keys()) if (!set.has(k)) this.people.delete(k);
      for (const k of homes) {
        if (this.people.has(k)) continue;
        const gx = k % sim.size;
        const gy = Math.floor(k / sim.size);
        const r = (n: number) => hash2(gx, gy, n);
        this.people.set(k, {
          home: k,
          x: gx,
          y: gy,
          nx: gx,
          ny: gy,
          k: 1,
          wait: r(1) * 4,
          hue: Math.floor(r(2) * 360),
          hat: Math.floor(r(3) * 3),
          phase: r(4) * 10,
          lantern: r(5) < 0.5,
        });
      }
    }
    for (const p of this.people.values()) {
      if (p.k < 1) {
        p.k = Math.min(1, p.k + dt * SPEED);
        if (p.k >= 1) {
          p.x = p.nx;
          p.y = p.ny;
        }
        continue;
      }
      p.wait -= dt;
      if (p.wait > 0) continue;
      const gx = p.home % sim.size;
      const gy = Math.floor(p.home / sim.size);
      // At night most go home and stay; lantern carriers keep strolling.
      const goHome = night > 0.6 && !p.lantern;
      const dirs: [number, number][] = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      const options = dirs.filter(([dx, dy]) => {
        const x = p.x + dx;
        const y = p.y + dy;
        if (Math.max(Math.abs(x - gx), Math.abs(y - gy)) > 5) return false;
        return this.walkable(sim, x, y, p.home);
      });
      if (!options.length) {
        p.wait = 2;
        continue;
      }
      let pick: [number, number];
      if (goHome) {
        options.sort(
          (a, b) =>
            Math.hypot(p.x + a[0] - gx, p.y + a[1] - gy) -
            Math.hypot(p.x + b[0] - gx, p.y + b[1] - gy),
        );
        pick = options[0]!;
        if (Math.hypot(p.x - gx, p.y - gy) <= 1) {
          p.wait = 4;
          continue;
        }
      } else pick = options[Math.floor(Math.random() * options.length)]!;
      p.nx = p.x + pick[0];
      p.ny = p.y + pick[1];
      p.k = 0;
      // Sometimes they stop to look around, sit on a bridge, or chat.
      const onBridge = isWater(tileAt(sim.island, p.nx, p.ny)!.kind);
      p.wait = Math.random() < 0.3 ? (onBridge ? 6 + Math.random() * 6 : 1 + Math.random() * 3) : 0;
    }
  }

  /** Each person as a depth-sorted drawable, plus their lantern lights. */
  drawables(
    sim: Sim,
    time: number,
    night: number,
    motion: number,
    lights: Light[],
    wishHomes: Set<number>,
  ): Drawable[] {
    const out: Drawable[] = [];
    for (const p of this.people.values()) {
      const e = p.k < 1 ? p.k * p.k * (3 - 2 * p.k) : 1;
      const fx = p.x + (p.nx - p.x) * e;
      const fy = p.y + (p.ny - p.y) * e;
      const surface = (x: number, y: number) => {
        const t = tileAt(sim.island, x, y)!;
        if (isWater(t.kind)) {
          // On a bridge deck.
          return LEVEL_H;
        }
        return t.level * LEVEL_H;
      };
      const z = surface(p.x, p.y) + (surface(p.nx, p.ny) - surface(p.x, p.y)) * e;
      const x = isoX(fx, fy);
      const y = isoY(fx, fy) - z + 4;
      const walking = p.k < 1;
      const bob = walking ? Math.abs(Math.sin((time * 9 + p.phase) * motion)) * 1.2 : 0;
      const carry = p.lantern && night > 0.4;
      if (carry) lights.push({ x: x + 3, y: y - 7, r: 22, hue: 42, a: 0.6 });
      const wish = wishHomes.has(p.home);
      out.push({
        d: depth(fx, fy) + 0.3,
        x,
        y: y - 5,
        draw: (ctx) => {
          ctx.fillStyle = 'rgba(30,40,30,0.22)';
          ctx.beginPath();
          ctx.ellipse(x, y, 3.2, 1.4, 0, 0, Math.PI * 2);
          ctx.fill();
          // Legs, body, head, hat.
          ctx.strokeStyle = 'hsl(220, 20%, 28%)';
          ctx.lineWidth = 1.1;
          const step = walking ? Math.sin((time * 9 + p.phase) * motion) * 1.2 : 0;
          ctx.beginPath();
          ctx.moveTo(x - 0.8, y - 3);
          ctx.lineTo(x - 0.8 + step, y);
          ctx.moveTo(x + 0.8, y - 3);
          ctx.lineTo(x + 0.8 - step, y);
          ctx.stroke();
          ctx.fillStyle = `hsl(${p.hue}, 45%, 58%)`;
          ctx.beginPath();
          ctx.ellipse(x, y - 5.5 - bob, 2.3, 3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'hsl(28, 45%, 80%)';
          ctx.beginPath();
          ctx.arc(x, y - 10 - bob, 1.9, 0, Math.PI * 2);
          ctx.fill();
          if (p.hat === 1) {
            ctx.fillStyle = `hsl(${(p.hue + 180) % 360}, 35%, 40%)`;
            ctx.fillRect(x - 2.4, y - 12.2 - bob, 4.8, 1.2);
            ctx.fillRect(x - 1.4, y - 13.6 - bob, 2.8, 1.6);
          } else if (p.hat === 2) {
            ctx.fillStyle = 'hsl(45, 50%, 70%)';
            ctx.beginPath();
            ctx.ellipse(x, y - 11.6 - bob, 3, 1, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          if (carry) {
            ctx.fillStyle = 'hsl(44, 95%, 70%)';
            ctx.fillRect(x + 2, y - 8 - bob, 2.2, 2.6);
          }
          if (wish) {
            // A little thought bubble with a star: someone is wishing for something.
            const by = y - 22 - Math.sin(time * 2 + p.phase) * 1.5;
            ctx.fillStyle = 'rgba(255,255,255,0.95)';
            ctx.beginPath();
            ctx.ellipse(x + 5, by, 6, 4.6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(x + 2, by + 6, 1.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'hsl(45, 90%, 55%)';
            star(ctx, x + 5, by, 2.8);
          }
        },
      });
    }
    return out;
  }

  /** Screen-independent positions of people who are wishing, for tapping. */
  wishers(sim: Sim, wishHomes: Set<number>) {
    const out: { home: number; x: number; y: number }[] = [];
    for (const p of this.people.values()) {
      if (!wishHomes.has(p.home)) continue;
      const t = tileAt(sim.island, p.x, p.y)!;
      out.push({ home: p.home, x: isoX(p.x, p.y), y: isoY(p.x, p.y, t.level) - 22 });
    }
    return out;
  }
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}
