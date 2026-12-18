import { MAX_STAGE, SEEDS, type SeedKind } from '../sim/data/seeds';
import type { Plant, Sim, SimEvent } from '../sim/sim';
import { isWater, tileAt, type Island } from '../world/island';
import { FORM_HEIGHT, FORMS, type FormCtx } from './forms';
import { isoX, isoY } from './iso';
import type { Particles } from './particles';
import { drawTile, surfaceLevel } from './terrain';

const easeOutBack = (t: number) => {
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeInQuad = (t: number) => t * t;

interface Anim {
  stage: number;
  prev: number;
  /** Seconds since the last stage change. */
  t: number;
  /** Seconds since the seed was planted (drives the falling seed). */
  plantT: number;
  /** Whether the seed fell from the pouch (player) or popped up by itself (sown). */
  fell: boolean;
}

const GROW_TIME = 0.9;
const FADE_OUT = 0.45;
const FALL_TIME = 0.5;

/** Draws plants and structures with smooth growth transitions. */
export class PlantLayer {
  private anims = new Map<number, Anim>();

  reset() {
    this.anims.clear();
  }

  /** Feed simulation events: spawn animations and particles. */
  handle(events: SimEvent[], sim: Sim, particles: Particles) {
    for (const e of events) {
      const c = this.center(sim.island, e.gx, e.gy);
      if (e.type === 'planted' || e.type === 'sown') {
        this.anims.set(sim.idx(e.gx, e.gy), {
          stage: 0,
          prev: -1,
          t: 0,
          plantT: 0,
          fell: e.type === 'planted',
        });
        if (e.type === 'sown')
          particles.burst({
            x: c.x,
            y: c.y - 3,
            count: 8,
            hue: SEEDS[e.kind].hue,
            shape: 'leaf',
            speed: 16,
            up: 14,
          });
      } else if (e.type === 'grew') {
        const a = this.anims.get(sim.idx(e.gx, e.gy));
        if (a) {
          a.prev = a.stage;
          a.stage = e.stage;
          a.t = 0;
        }
        this.growBurst(particles, e.kind, c.x, c.y, e.stage);
      } else if (e.type === 'watered') {
        particles.burst({
          x: c.x,
          y: c.y - 46,
          count: 18,
          hue: 200,
          sat: 60,
          light: 82,
          shape: 'drop',
          speed: 10,
          up: -30,
          gravity: 160,
          life: 0.55,
          size: 1.5,
          spread: 22,
          floor: c.y,
        });
      }
    }
  }

  private growBurst(particles: Particles, kind: SeedKind, x: number, y: number, stage: number) {
    const h = FORM_HEIGHT[kind][stage]!;
    const base = { x, y: y - h * 0.5, count: 10 + stage * 4 };
    if (kind === 'moss' || kind === 'wood')
      particles.burst({
        ...base,
        hue: kind === 'moss' ? 100 : 90,
        sat: 45,
        light: 55,
        shape: 'leaf',
        speed: 30,
        up: 20,
        gravity: 25,
        life: 1.4,
        spread: 14,
      });
    if (kind === 'stone' || kind === 'wood')
      particles.burst({
        ...base,
        y: y,
        hue: 35,
        sat: 15,
        light: 78,
        speed: 34,
        up: 8,
        gravity: 10,
        life: 0.9,
        size: 2.4,
        spread: 16,
      });
    if (kind === 'glass')
      particles.burst({
        ...base,
        hue: 185,
        sat: 70,
        light: 90,
        speed: 26,
        up: 26,
        gravity: -6,
        life: 1.3,
        size: 1.3,
        spread: 12,
      });
    if (kind === 'water')
      particles.burst({
        ...base,
        hue: 198,
        sat: 60,
        light: 80,
        shape: 'drop',
        speed: 26,
        up: 34,
        gravity: 120,
        life: 0.8,
        spread: 10,
        floor: y + 4,
      });
  }

  center(island: Island, gx: number, gy: number) {
    const t = tileAt(island, gx, gy)!;
    return { x: isoX(gx, gy), y: isoY(gx, gy, surfaceLevel(t.level, isWater(t.kind))) };
  }

  /** Every plant gets an animation entry, even ones loaded from a save. */
  private animFor(sim: Sim, p: Plant): Anim {
    const k = sim.idx(p.gx, p.gy);
    let a = this.anims.get(k);
    if (!a) {
      a = { stage: p.stage, prev: -1, t: 10, plantT: 10, fell: false };
      this.anims.set(k, a);
    }
    return a;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    sim: Sim,
    dt: number,
    time: number,
    view: { minX: number; maxX: number; minY: number; maxY: number },
    motion: number,
  ) {
    const island = sim.island;
    const plants = [...sim.plants.values()].sort(
      (a, b) => a.gx + a.gy - (b.gx + b.gy) || a.gx - b.gx,
    );
    const f: FormCtx = { variant: 0, time, sway: 0, motion, glow: 1 };

    for (const p of plants) {
      const a = this.animFor(sim, p);
      a.t += dt;
      a.plantT += dt;
      const c = this.center(island, p.gx, p.gy);
      if (
        c.x < view.minX - 40 ||
        c.x > view.maxX + 40 ||
        c.y < view.minY - 10 ||
        c.y > view.maxY + 80
      )
        continue;

      f.variant = p.variant;
      f.sway = Math.sin(time * 1.6 + c.x * 0.02 + c.y * 0.013) * motion;

      ctx.save();
      ctx.translate(c.x, c.y);

      if (a.fell && a.plantT < FALL_TIME) {
        // The seed drops in with a small arc, then the sprout pops.
        const t = a.plantT / FALL_TIME;
        const y = -70 * (1 - easeInQuad(t));
        const x = (1 - t) * 10;
        ctx.fillStyle = `hsl(${SEEDS[p.kind].hue}, 45%, 60%)`;
        ctx.beginPath();
        ctx.ellipse(x, y - 3, 2.6, 3.4, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(40,50,30,${(0.15 * t).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 1, 4 * t + 1, 2 * t + 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      const sinceStart = a.fell ? a.plantT - FALL_TIME : a.plantT;
      // Outgoing form shrinks away while the new one rises.
      if (a.prev >= 0 && a.t < FADE_OUT) {
        const k = a.t / FADE_OUT;
        ctx.save();
        ctx.globalAlpha = 1 - k;
        ctx.scale(1 - k * 0.25, 1 - k * 0.35);
        FORMS[p.kind][a.prev]!(ctx, f);
        ctx.restore();
      }

      const growK =
        a.prev >= 0 ? Math.min(1, a.t / GROW_TIME) : Math.min(1, sinceStart / GROW_TIME);
      const rise = easeOutBack(growK);
      // A slow, steady "breathing" growth inside each stage.
      const within = p.stage < MAX_STAGE ? 0.9 + 0.1 * p.progress : 1;
      const sy = rise * within;
      const sx = (1 + (1 - Math.min(1, rise)) * 0.35) * within;
      ctx.globalAlpha = Math.min(1, growK * 3);
      ctx.scale(sx, Math.max(0.001, sy));
      FORMS[p.kind][p.stage]!(ctx, f);
      ctx.restore();

      // Taller terrain in front must stay in front.
      const lvl = tileAt(island, p.gx, p.gy)!.level;
      for (let j = 0; j <= 4; j++)
        for (let i = 0; i <= 4; i++) {
          if (i === 0 && j === 0) continue;
          if (Math.abs(i - j) > 2) continue;
          const t = tileAt(island, p.gx + i, p.gy + j);
          if (!t || t.level <= lvl || isWater(t.kind)) continue;
          drawTile(ctx, island, p.gx + i, p.gy + j);
        }
    }
    // Forget animations for plants that no longer exist.
    if (this.anims.size > sim.plants.size)
      for (const k of this.anims.keys()) if (!sim.plants.has(k)) this.anims.delete(k);
  }
}
