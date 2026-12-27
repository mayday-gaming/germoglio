import { MAX_STAGE, SEEDS, type SeedKind } from '../sim/data/seeds';
import type { Plant, Sim, SimEvent } from '../sim/sim';
import { isWater, tileAt, type Island } from '../world/island';
import { defaultFormCtx, type Form, type FormCtx } from './forms';
import { isoX, isoY, LEVEL_H, WATER_DROP } from './iso';
import type { Particles } from './particles';
import type { Drawable } from './life';
import { setRoofSnow } from './shapes';
import { drawCanal, drawWall, formFor, heightOf } from './specials';
import { drawTile, surfaceLevel } from './terrain';

const easeOutBack = (t: number) => {
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeInQuad = (t: number) => t * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

interface Snapshot {
  kind: SeedKind;
  stage: number;
  form: Plant['form'];
  base: Plant['base'];
}

interface Anim {
  /** What was drawn last frame: when it changes, we cross-fade. */
  last: Snapshot;
  prev: Form | null;
  /** Seconds since the last change of shape. */
  t: number;
  /** Seconds since the seed was planted (drives the falling seed). */
  plantT: number;
  /** Whether the seed fell from the pouch (player) or popped up by itself (sown). */
  fell: boolean;
}

interface Bubble {
  kind: SeedKind;
  x: number;
  y: number;
  /** Seconds since it appeared; negative while waiting to appear. */
  t: number;
  /** Seconds since it started drifting away (lost), or -1. */
  gone: number;
}

const GROW_TIME = 0.9;
const FADE_OUT = 0.45;
const FALL_TIME = 0.5;

type View = { minX: number; maxX: number; minY: number; maxY: number };

/** What the sky is doing right now, as the plants need it. */
export interface Atmos {
  gust: number;
  leafHue: number;
  /** 0..1 snow cover. */
  snow: number;
  /** 0..1 darkness. */
  night: number;
  season: import('../sim/clock').Season;
}

/** A warm light in world space, drawn additively after the night tint. */
export interface Light {
  x: number;
  y: number;
  r: number;
  hue: number;
  a: number;
}

/** Draws plants, walls, canals and pollen with smooth transitions. */
export class PlantLayer {
  private anims = new Map<number, Anim>();
  private bubbles = new Map<number, Bubble>();
  private lostBubbles: Bubble[] = [];
  private f: FormCtx = defaultFormCtx();
  /** Lights collected during the last draw. */
  lights: Light[] = [];

  reset() {
    this.anims.clear();
    this.bubbles.clear();
    this.lostBubbles = [];
  }

  /** Feed simulation events: spawn animations and particles. */
  handle(events: SimEvent[], sim: Sim, particles: Particles) {
    for (const e of events) {
      if (!('gx' in e)) continue;
      const c = this.center(sim.island, e.gx, e.gy);
      const k = sim.idx(e.gx, e.gy);
      switch (e.type) {
        case 'planted':
        case 'sown': {
          const p = sim.plants.get(k)!;
          this.anims.set(k, {
            last: snap(p),
            prev: null,
            t: 10,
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
          break;
        }
        case 'stacked':
          particles.burst({
            x: c.x,
            y: c.y - 30,
            count: 16,
            hue: SEEDS[e.kind].hue,
            sat: 50,
            light: 70,
            speed: 30,
            up: 20,
            life: 1.2,
            spread: 16,
          });
          break;
        case 'grew':
          this.growBurst(particles, e.kind, c.x, c.y, sim.plants.get(k));
          break;
        case 'transformed':
          particles.burst({
            x: c.x,
            y: c.y - 20,
            count: 14,
            hue: 48,
            sat: 90,
            light: 88,
            speed: 26,
            up: 26,
            gravity: -6,
            life: 1.4,
            spread: 18,
          });
          break;
        case 'watered':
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
          break;
        case 'pollen': {
          const p = sim.plants.get(k);
          const top = p ? heightOf(p) : 20;
          this.bubbles.set(k, { kind: e.kind, x: c.x, y: c.y - top - 16, t: 0, gone: -1 });
          break;
        }
        case 'collected': {
          const b = this.bubbles.get(k);
          this.bubbles.delete(k);
          if (b)
            particles.burst({
              x: b.x,
              y: b.y,
              count: 12,
              hue: SEEDS[b.kind].hue,
              sat: 70,
              light: 80,
              speed: 40,
              up: 10,
              gravity: 0,
              life: 0.7,
            });
          break;
        }
        case 'pollenLost': {
          const b = this.bubbles.get(k);
          this.bubbles.delete(k);
          if (b) {
            b.gone = 0;
            this.lostBubbles.push(b);
          }
          break;
        }
      }
    }
  }

  private growBurst(
    particles: Particles,
    kind: SeedKind,
    x: number,
    y: number,
    p: Plant | undefined,
  ) {
    const h = p ? heightOf(p) : 20;
    const stage = p?.stage ?? 1;
    const base = { x, y: y - h * 0.5, count: 10 + stage * 4 };
    if (kind === 'moss' || kind === 'wood' || kind === 'mill')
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
    if (kind === 'stone' || kind === 'wood' || kind === 'bell' || kind === 'lighthouse')
      particles.burst({
        ...base,
        y,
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
    if (kind === 'glass' || kind === 'lighthouse' || kind === 'bell')
      particles.burst({
        ...base,
        hue: kind === 'bell' ? 45 : 185,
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

  /** Where the pollen bubble over a tile is (world space), for tapping. */
  bubbleAt(k: number) {
    return this.bubbles.get(k);
  }

  bubbleEntries() {
    return this.bubbles.entries();
  }

  /** Every plant gets an animation entry, even ones loaded from a save. */
  private animFor(sim: Sim, p: Plant): Anim {
    const k = sim.idx(p.gx, p.gy);
    let a = this.anims.get(k);
    if (!a) {
      a = { last: snap(p), prev: null, t: 10, plantT: 10, fell: false };
      this.anims.set(k, a);
    }
    return a;
  }

  /** Bubbles for pollen that existed before this layer saw any event (loaded saves). */
  private syncBubbles(sim: Sim) {
    for (const [k, pol] of sim.pollen) {
      if (this.bubbles.has(k)) continue;
      const p = sim.plants.get(k);
      if (!p) continue;
      const c = this.center(sim.island, p.gx, p.gy);
      this.bubbles.set(k, { kind: pol.kind, x: c.x, y: c.y - heightOf(p) - 16, t: 1, gone: -1 });
    }
  }

  private flags(sim: Sim, p: Plant) {
    const f = this.f;
    f.variant = p.variant;
    f.greenRoof = p.form === 'greenroof';
    f.flowers = p.form === 'flowery';
    f.posts =
      p.kind === 'stone' &&
      p.stage === 2 &&
      !p.base &&
      sim.linkedDirs(p.gx, p.gy, 'wall').length > 0;
    f.lift = 0;
    f.dir = [1, 0];
    if (p.form === 'bridge') {
      const axis = sim.bridgeAxis(p.gx, p.gy) ?? 'u';
      f.dir = axis === 'u' ? [1, 0] : [0, 1];
      // The deck sits level with the lower bank.
      let bank = 99;
      for (const s of [1, -1])
        for (let k = 1; k <= 4; k++) {
          const t = tileAt(sim.island, p.gx + f.dir[0] * s * k, p.gy + f.dir[1] * s * k);
          if (t && !isWater(t.kind)) {
            bank = Math.min(bank, t.level);
            break;
          }
        }
      f.lift = (bank === 99 ? 1 : bank) * LEVEL_H + WATER_DROP;
    } else if (p.form === 'pier') {
      f.dir = sim.pierDir(p.gx, p.gy) ?? [1, 0];
    } else if (p.form === 'arch') {
      const d = sim.linkedDirs(p.gx, p.gy, 'wall')[0];
      f.dir = d && d[1] !== 0 ? [0, 1] : [1, 0];
    }
  }

  draw(
    ctx: CanvasRenderingContext2D,
    sim: Sim,
    dt: number,
    time: number,
    view: View,
    motion: number,
    atmos: Atmos,
    extras: Drawable[] = [],
  ) {
    const island = sim.island;
    const f = this.f;
    f.time = time;
    f.motion = motion;
    f.gust = atmos.gust;
    f.leafHue = atmos.leafHue;
    f.season = atmos.season;
    f.snow = atmos.snow;
    f.night = atmos.night;
    f.glow = 0.3 + 0.7 * atmos.night;
    setRoofSnow(atmos.snow * 0.85);
    this.lights.length = 0;
    this.syncBubbles(sim);

    // One painter's list for plants and links, ordered by depth.
    type Item = {
      d: number;
      plant?: Plant;
      link?: ReturnType<Sim['links']>[number];
      extra?: Drawable;
    };
    const items: Item[] = [];
    for (const p of sim.plants.values()) items.push({ d: p.gx + p.gy, plant: p });
    for (const l of sim.links()) items.push({ d: (l.ax + l.ay + l.bx + l.by) / 2, link: l });
    for (const x of extras) items.push({ d: x.d, extra: x });
    items.sort(
      (a, b) => a.d - b.d || (a.plant?.gx ?? a.link?.ax ?? 0) - (b.plant?.gx ?? b.link?.ax ?? 0),
    );

    for (const it of items) {
      if (it.extra) {
        it.extra.draw(ctx);
        continue;
      }
      if (it.link) {
        const l = it.link;
        const c = this.center(island, l.ax, l.ay);
        if (
          c.x < view.minX - 60 ||
          c.x > view.maxX + 60 ||
          c.y < view.minY - 20 ||
          c.y > view.maxY + 60
        )
          continue;
        ctx.save();
        ctx.translate(c.x, c.y);
        // Walls rise as the stones grow; canals fill in.
        const a = this.anims.get(sim.idx(l.ax, l.ay));
        const b = this.anims.get(sim.idx(l.bx, l.by));
        const age = Math.min(a?.t ?? 10, b?.t ?? 10);
        const k = Math.min(1, age / GROW_TIME);
        if (l.type === 'wall') {
          ctx.globalAlpha = Math.min(1, k * 2);
          ctx.scale(1, Math.max(0.01, easeOutBack(k)));
          drawWall(ctx, l.bx - l.ax, l.by - l.ay);
        } else {
          ctx.globalAlpha = easeOutCubic(k);
          drawCanal(ctx, l.bx - l.ax, l.by - l.ay, time, motion);
        }
        ctx.restore();
        continue;
      }
      const p = it.plant!;
      this.drawPlant(ctx, sim, p, dt, time, view, motion);
    }

    setRoofSnow(0);
    this.drawBubbles(ctx, dt, time, motion);

    // Forget animations for plants that no longer exist.
    if (this.anims.size > sim.plants.size)
      for (const k of this.anims.keys()) if (!sim.plants.has(k)) this.anims.delete(k);
  }

  private drawPlant(
    ctx: CanvasRenderingContext2D,
    sim: Sim,
    p: Plant,
    dt: number,
    time: number,
    view: View,
    motion: number,
  ) {
    const island = sim.island;
    const f = this.f;
    const a = this.animFor(sim, p);
    a.t += dt;
    a.plantT += dt;

    // Any change of shape (growth, stacking, combination) cross-fades.
    const now = snap(p);
    if (!sameSnap(now, a.last)) {
      a.prev = formFor({ ...p, ...a.last }, a.last.stage);
      a.last = now;
      a.t = 0;
    }

    const c = this.center(island, p.gx, p.gy);
    if (
      c.x < view.minX - 60 ||
      c.x > view.maxX + 60 ||
      c.y < view.minY - 10 ||
      c.y > view.maxY + 100
    )
      return;

    this.flags(sim, p);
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
      return;
    }

    const sinceStart = a.fell ? a.plantT - FALL_TIME : a.plantT;
    // Outgoing shape shrinks away while the new one rises.
    if (a.prev && a.t < FADE_OUT) {
      const k = a.t / FADE_OUT;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.scale(1 - k * 0.25, 1 - k * 0.35);
      a.prev(ctx, f);
      ctx.restore();
    }

    const growK = a.prev ? Math.min(1, a.t / GROW_TIME) : Math.min(1, sinceStart / GROW_TIME);
    const rise = easeOutBack(growK);
    // A slow, steady "breathing" growth inside each stage.
    const within = p.stage < MAX_STAGE ? 0.9 + 0.1 * p.progress : 1;
    const sy = rise * within;
    const sx = (1 + (1 - Math.min(1, rise)) * 0.35) * within;
    ctx.globalAlpha = Math.min(1, growK * 3);
    // Wilted plants droop and fade; frozen sprouts turn pale (where the browser supports filters).
    const droop = p.wilted ? 0.92 : 1;
    ctx.scale(sx, Math.max(0.001, sy * droop));
    if (p.wilted) ctx.filter = 'saturate(0.25) sepia(0.4) brightness(0.92)';
    else if (p.frozen) ctx.filter = 'saturate(0.35) brightness(1.1)';
    formFor(p)(ctx, f);
    ctx.filter = 'none';
    ctx.restore();
    if (p.wilted || p.frozen) this.drawTrouble(ctx, p, c.x, c.y, time, motion);
    if (f.night > 0.02) this.collectLights(p, c.x, c.y);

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

  /** A small sign over a plant in trouble: a thirsty drop, or a snowflake. */
  private drawTrouble(
    ctx: CanvasRenderingContext2D,
    p: Plant,
    x: number,
    y: number,
    time: number,
    motion: number,
  ) {
    const top = y - heightOf(p) - 12 + Math.sin(time * 2.2 + x) * 1.5 * motion;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(x, top, 7, 0, Math.PI * 2);
    ctx.fill();
    if (p.wilted) {
      // An empty water drop.
      ctx.strokeStyle = 'hsl(200, 55%, 50%)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, top - 4.5);
      ctx.quadraticCurveTo(x + 3.6, top, x + 2.6, top + 2);
      ctx.arc(x, top + 1.6, 2.7, 0.2, Math.PI - 0.2);
      ctx.quadraticCurveTo(x - 3.6, top, x, top - 4.5);
      ctx.stroke();
    } else {
      // A snowflake.
      ctx.strokeStyle = 'hsl(205, 60%, 58%)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.moveTo(x - Math.cos(a) * 4.5, top - Math.sin(a) * 4.5);
        ctx.lineTo(x + Math.cos(a) * 4.5, top + Math.sin(a) * 4.5);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Where this plant glows at night: windows, lanterns, beacons. */
  private collectLights(p: Plant, x: number, y: number) {
    const add = (dy: number, r: number, a: number, hue = 40) =>
      this.lights.push({ x, y: y - dy, r, hue, a });
    const s = p.stage;
    if (p.form === 'beacon') {
      if (s >= 2) add(44, s === 3 ? 70 : 45, s === 3 ? 0.9 : 0.6);
      return;
    }
    switch (p.kind) {
      case 'wood':
        if (p.form === 'bridge') {
          if (s === 3) add(-2, 18, 0.25);
        } else if (s >= 2) add(heightOf(p) * 0.35, 24, 0.45);
        break;
      case 'glass':
        if (s === 2) add(24, 44, 0.85);
        if (s === 3) add(10, 34, 0.45, p.form === 'flowery' ? 60 : 160);
        break;
      case 'lighthouse':
        if (s === 3) add(47, 80, 1);
        break;
      case 'bell':
      case 'mill':
        if (s >= 2) add(14, 18, 0.35);
        break;
    }
  }

  /** Pollen bubbles: soft glowing spheres that bob above mature plants. */
  private drawBubbles(ctx: CanvasRenderingContext2D, dt: number, time: number, motion: number) {
    const drawOne = (b: Bubble, alpha: number, scale: number, dy: number, dx: number) => {
      const def = SEEDS[b.kind];
      const bob = Math.sin(time * 1.8 + b.x * 0.05) * 2.5 * motion;
      const x = b.x + dx;
      const y = b.y + bob + dy;
      const r = 8 * Math.max(0.001, scale);
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r * 1.8);
      g.addColorStop(0, `hsla(${def.hue}, 70%, 92%, 0.95)`);
      g.addColorStop(0.55, `hsla(${def.hue}, 60%, 75%, 0.55)`);
      g.addColorStop(1, `hsla(${def.hue}, 60%, 75%, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `hsl(${def.hue}, 50%, 58%)`;
      ctx.beginPath();
      ctx.ellipse(x, y + 0.5, 2.6 * scale, 3.4 * scale, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      if (def.rare) {
        // Rare seeds sparkle with a slow golden ring.
        const s = time * 1.5;
        ctx.strokeStyle = `rgba(255,214,110,${(0.6 + 0.3 * Math.sin(s * 2)).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, y, r + 3, s, s + Math.PI * 1.2);
        ctx.stroke();
      }
      ctx.restore();
    };
    for (const b of this.bubbles.values()) {
      b.t += dt;
      const k = Math.min(1, b.t / 0.8);
      drawOne(b, Math.min(1, k * 2), easeOutBack(k), (1 - easeOutCubic(k)) * 14, 0);
    }
    this.lostBubbles = this.lostBubbles.filter((b) => (b.gone += dt) < 2.5);
    for (const b of this.lostBubbles) {
      const k = b.gone / 2.5;
      drawOne(b, 1 - k, 1 + k * 0.3, -k * 40, k * 26);
    }
  }
}

function snap(p: Plant): Snapshot {
  return { kind: p.kind, stage: p.stage, form: p.form, base: p.base };
}
const sameSnap = (a: Snapshot, b: Snapshot) =>
  a.kind === b.kind && a.stage === b.stage && a.form === b.form && a.base === b.base;
