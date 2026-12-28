import { MAX_STAGE, SEEDS, type SeedKind } from '../sim/data/seeds';
import { NEED_ORDER, type Need } from '../sim/neighbourhood';
import type { Plant, Sim, SimEvent } from '../sim/sim';
import { isWater, tileAt, type Island } from '../world/island';
import { defaultFormCtx, type Form, type FormCtx } from './forms';
import { depth, isoX, isoY, LEVEL_H, viewDir, viewNeighbour, WATER_DROP } from './iso';
import type { Particles } from './particles';
import type { Drawable } from './life';
import { setRoofSnow } from './shapes';
import { SEED_ICON } from '../ui/icons';
import { drawShopSign } from './village';

/** Soft golden ring at the foot of an ancient plant. */
function glowRing(ctx: CanvasRenderingContext2D, time: number, motion: number) {
  const a = 0.18 + 0.06 * Math.sin(time * 1.2 * motion);
  ctx.fillStyle = `hsla(46, 90%, 70%, ${a.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(0, 1, 22, 10, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Golden motes drifting up from an ancient plant. */
function ancientMotes(
  ctx: CanvasRenderingContext2D,
  time: number,
  motion: number,
  variant: number,
) {
  for (let i = 0; i < 5; i++) {
    const k = (time * 0.12 * Math.max(0.3, motion) + i / 5 + variant * 0.07) % 1;
    const x = Math.sin(i * 2.4 + variant) * 12 + Math.sin(time * 0.7 + i) * 2;
    ctx.fillStyle = `hsla(48, 100%, 78%, ${(0.8 * Math.sin(k * Math.PI)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, -6 - k * 44, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}
import { SpriteCache } from './spritecache';
import { drawCanal, drawWall, formFor, heightOf } from './specials';
import { drawTileCached, surfaceLevel } from './terrain';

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
  /** Seconds since the plant was touched or watered: a springy wobble. */
  bounce: number;
  /** Strength of that wobble. */
  bounceAmp: number;
  /** Eased 0..1 for wilting and frost, so changes never snap. */
  wiltK: number;
  frostK: number;
  /** Eased 0..1 for a house's wish bubble, and which wish it shows. */
  needK: number;
  need: Need | null;
  /** Eased 0..1: see-through while it stands in front of what you are looking at. */
  xray: number;
}

/** Screen box of a tall thing, to find what it hides. */
interface Cover {
  x: number;
  top: number;
  base: number;
  d: number;
  half: number;
}

/** A spot the player is looking at: plants standing in front of it turn see-through. */
export interface Focus {
  x: number;
  y: number;
  d: number;
}

/** Plan view: each kind's pouch icon, drawn on its tile. */
const iconCache = new Map<string, HTMLImageElement>();
function iconFor(kind: SeedKind) {
  let img = iconCache.get(kind);
  if (!img) {
    img = new Image();
    const svg = SEED_ICON[kind].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    iconCache.set(kind, img);
  }
  return img;
}

/** A plant dug up with the shovel, sinking back into the earth. */
interface Ghost {
  p: Plant;
  t: number;
  whole: boolean;
}
const DIG_TIME = 0.55;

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
  private ghosts: Ghost[] = [];
  /** Cached pictures of plants that hold still. */
  readonly sprites = new SpriteCache();
  private bubbles = new Map<number, Bubble>();
  private lostBubbles: Bubble[] = [];
  readonly f: FormCtx = defaultFormCtx();
  /** Lights collected during the last draw. */
  lights: Light[] = [];

  reset() {
    this.anims.clear();
    this.ghosts = [];
    this.bubbles.clear();
    this.lostBubbles = [];
  }

  /** Feed simulation events: spawn animations and particles. */
  handle(events: SimEvent[], sim: Sim, particles: Particles) {
    for (const e of events) {
      if (e.type === 'wonder') {
        const w = e.wonder;
        for (const t of w.tiles) this.poke(t, 1, 0.08 * ((t * 7) % 5));
        const wc = this.center(sim.island, Math.round(w.cx), Math.round(w.cy));
        for (let i = 0; i < 3; i++)
          particles.burst({
            x: wc.x,
            y: wc.y - 20,
            count: 14,
            hue: [44, 200, 330][i]!,
            sat: 80,
            light: 72,
            speed: 50,
            up: 50,
            gravity: 30,
            life: 1.8,
            size: 1.8,
          });
        continue;
      }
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
            bounce: 10,
            bounceAmp: 0,
            wiltK: 0,
            frostK: 0,
            needK: 0,
            need: null,
            xray: 0,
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
        case 'dug': {
          this.ghosts.push({ p: e.gone, t: 0, whole: e.whole });
          if (e.whole) this.anims.delete(k);
          else this.poke(k, 0.7);
          particles.burst({
            x: c.x,
            y: c.y - 2,
            count: 16,
            hue: 30,
            sat: 34,
            light: 42,
            speed: 34,
            up: 34,
            gravity: 120,
            life: 0.7,
            size: 1.8,
            spread: 14,
            floor: c.y + 4,
          });
          break;
        }
        case 'happy':
          particles.burst({
            x: c.x,
            y: c.y - 24,
            count: 6,
            hue: 350,
            sat: 75,
            light: 70,
            shape: 'heart',
            speed: 10,
            up: 26,
            gravity: -6,
            life: 1.6,
            size: 2.2,
          });
          this.poke(k, 0.8);
          break;
        case 'revived':
          this.poke(k, 1);
          particles.burst({
            x: c.x,
            y: c.y - 10,
            count: 10,
            hue: 110,
            sat: 55,
            light: 62,
            shape: 'leaf',
            speed: 18,
            up: 22,
            life: 1,
          });
          break;
        case 'watered':
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++)
              this.poke(
                sim.idx(e.gx + dx, e.gy + dy),
                dx === 0 && dy === 0 ? 0.8 : 0.4,
                0.06 * (Math.abs(dx) + Math.abs(dy)),
              );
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
  /** Wobble a plant (touch, water, revival). `delay` staggers neighbours like a wave. */
  poke(k: number, amp = 1, delay = 0) {
    const a = this.anims.get(k);
    if (!a || a.plantT < 1.2) return;
    a.bounce = -delay;
    a.bounceAmp = amp;
  }

  private animFor(sim: Sim, p: Plant): Anim {
    const k = sim.idx(p.gx, p.gy);
    let a = this.anims.get(k);
    if (!a) {
      a = {
        last: snap(p),
        prev: null,
        t: 10,
        plantT: 10,
        fell: false,
        bounce: 10,
        bounceAmp: 0,
        wiltK: p.wilted ? 1 : 0,
        frostK: p.frozen ? 1 : 0,
        needK: 0,
        need: null,
        xray: 0,
      };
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
      const [ax, ay] = viewDir(f.dir[0], f.dir[1]);
      f.dir = [Math.abs(ax), Math.abs(ay)];
    } else if (p.form === 'pier') {
      f.dir = viewDir(...(sim.pierDir(p.gx, p.gy) ?? [1, 0]));
    } else if (p.form === 'arch') {
      const d = sim.linkedDirs(p.gx, p.gy, 'wall')[0];
      f.dir = d && viewDir(d[0], d[1])[1] !== 0 ? [0, 1] : [1, 0];
    }
  }

  /** Cast shadows: screen direction per pixel of height, and strength. */
  sun = { dx: 0.4, dy: 0.18, a: 0.14 };

  /** Spots to keep in view (the tile under the finger). */
  focus: Focus[] = [];
  /** 0..1: plan view, everything lowered to footprints with an icon. */
  flat = 0;
  private covers: Cover[] = [];
  private late: (() => void)[] = [];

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
    for (const p of sim.plants.values()) items.push({ d: depth(p.gx, p.gy), plant: p });
    for (const l of sim.links())
      items.push({ d: (depth(l.ax, l.ay) + depth(l.bx, l.by)) / 2, link: l });
    for (const x of extras) items.push({ d: x.d, extra: x });
    this.ghosts = this.ghosts.filter((g) => (g.t += dt) < DIG_TIME + 1.2);
    for (const g of this.ghosts) {
      const gc = this.center(island, g.p.gx, g.p.gy);
      items.push({
        d: depth(g.p.gx, g.p.gy) - 0.01,
        extra: { d: 0, draw: (c) => this.drawGhost(c, g, gc) },
      });
    }
    items.sort(
      (a, b) => a.d - b.d || (a.plant?.gx ?? a.link?.ax ?? 0) - (b.plant?.gx ?? b.link?.ax ?? 0),
    );

    this.covers.length = 0;
    this.late.length = 0;
    for (const it of items) {
      if (it.extra) {
        if (this.flat < 0.98) {
          ctx.save();
          ctx.globalAlpha *= 1 - this.flat;
          it.extra.draw(ctx);
          ctx.restore();
        }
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
          drawWall(ctx, ...viewDir(l.bx - l.ax, l.by - l.ay));
        } else {
          ctx.globalAlpha = easeOutCubic(k);
          drawCanal(ctx, ...viewDir(l.bx - l.ax, l.by - l.ay), time, motion);
        }
        ctx.restore();
        continue;
      }
      const p = it.plant!;
      this.drawPlant(ctx, sim, p, dt, time, view, motion);
    }

    setRoofSnow(0);
    // Little ones hidden behind something tall show through as a pale shape.
    if (this.flat < 0.5)
      for (const x of extras) {
        if (x.x === undefined || x.y === undefined) continue;
        if (!this.hidden(x.x, x.y, x.d)) continue;
        ctx.save();
        ctx.globalAlpha = 0.42;
        x.draw(ctx);
        ctx.restore();
      }
    // Wishes come last, so a tower in front never hides them.
    for (const f of this.late) f();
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
    a.bounce += dt;
    const ease = 1 - Math.exp(-dt * 3);
    a.wiltK += ((p.wilted || p.battered ? 1 : 0) - a.wiltK) * ease;
    a.frostK += ((p.frozen ? 1 : 0) - a.frostK) * ease;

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

    // See-through when standing in front of the spot being looked at.
    const h = heightOf(p);
    const d = depth(p.gx, p.gy);
    let front = false;
    if (h > 14)
      for (const fo of this.focus)
        if (d > fo.d + 0.5 && Math.abs(c.x - fo.x) < 30 && fo.y < c.y + 6 && fo.y > c.y - h - 10)
          front = true;
    a.xray += ((front ? 1 : 0) - a.xray) * (1 - Math.exp(-dt * 8));
    if (h > 14 && this.flat < 0.5)
      this.covers.push({ x: c.x, top: c.y - h, base: c.y + 6, d, half: 22 });
    const see = 1 - 0.72 * a.xray;

    // Plan view: a footprint with the seed's icon instead of the full shape.
    if (this.flat > 0.02) {
      ctx.save();
      ctx.globalAlpha = this.flat;
      const hue = SEEDS[p.kind].hue;
      ctx.fillStyle = `hsla(${hue}, 40%, 62%, 0.55)`;
      ctx.strokeStyle = `hsla(${hue}, 40%, 38%, 0.7)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(22, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const img = iconFor(p.kind);
      const s = 7 + p.stage * 1.6;
      if (img.complete && img.naturalWidth) ctx.drawImage(img, -s, -s - 2, s * 2, s * 2);
      if (p.form) {
        // A small gold dot marks a combination.
        ctx.fillStyle = 'hsl(44, 90%, 58%)';
        ctx.beginPath();
        ctx.arc(s - 1, -s, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      if (this.flat > 0.98) {
        ctx.restore();
        return;
      }
      ctx.scale(1, 1 - 0.85 * this.flat);
      ctx.globalAlpha = 1 - this.flat;
    }

    const sinceStart = a.fell ? a.plantT - FALL_TIME : a.plantT;
    // Outgoing shape shrinks away while the new one rises.
    if (a.prev && a.t < FADE_OUT) {
      const k = a.t / FADE_OUT;
      ctx.save();
      ctx.globalAlpha *= (1 - k) * see;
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
    ctx.globalAlpha *= Math.min(1, growK * 3) * see;
    // Wilted plants droop and fade; frozen sprouts turn pale (where the browser supports filters).
    const droop = 1 - 0.08 * a.wiltK;
    // A springy squash-and-stretch after a touch or a drink.
    let bx = 1;
    let by = 1;
    if (a.bounce >= 0 && a.bounce < 1.2 && motion > 0) {
      const w = Math.sin(a.bounce * 15) * Math.exp(-a.bounce * 5) * a.bounceAmp;
      by = 1 + 0.1 * w;
      bx = 1 - 0.06 * w;
    }
    ctx.scale(sx * bx, Math.max(0.001, sy * droop * by));
    const wk = a.wiltK;
    const fk = a.frostK;
    // Settled values snap, so the cached picture of a wilted plant is reused.
    const w2 = wk > 0.98 ? 1 : wk;
    const f2 = fk > 0.98 ? 1 : fk;
    const filter =
      w2 > 0.02
        ? `saturate(${(1 - 0.75 * w2).toFixed(2)}) sepia(${(0.4 * w2).toFixed(2)}) brightness(${(1 - 0.08 * w2).toFixed(2)})`
        : f2 > 0.02
          ? `saturate(${(1 - 0.65 * f2).toFixed(2)}) brightness(${(1 + 0.1 * f2).toFixed(2)})`
          : '';
    const settled = (w2 < 0.02 || w2 === 1) && (f2 < 0.02 || f2 === 1);
    const form = formFor(p);
    // A long soft shadow on the ground, away from the sun.
    const sun = this.sun;
    if (sun.a > 0.01 && h > 8 && this.flat < 0.5 && p.form !== 'bridge' && p.kind !== 'water') {
      const len = h * (p.ancient ? 1.3 : 1);
      const w = p.form === 'park' || p.form === 'pier' || p.form === 'treehouse' ? 16 : 11;
      ctx.save();
      ctx.globalAlpha *= sun.a;
      ctx.fillStyle = 'rgb(25,35,55)';
      ctx.beginPath();
      ctx.moveTo(-w, 1);
      ctx.lineTo(w, 1);
      ctx.lineTo(sun.dx * len + w * 0.45, sun.dy * len + 1);
      ctx.lineTo(sun.dx * len - w * 0.45, sun.dy * len + 1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // An ancient plant stands larger, with a slow golden shimmer.
    if (p.ancient) {
      ctx.scale(1.32, 1.32);
      glowRing(ctx, time, motion);
    }
    if (!(settled && this.sprites.draw(ctx, p, form, f, filter))) {
      if (filter) ctx.filter = filter;
      form(ctx, f);
      ctx.filter = 'none';
    }
    const shop = sim.shops.shopAt(sim.idx(p.gx, p.gy));
    if (shop && p.stage === MAX_STAGE && this.flat < 0.5) drawShopSign(ctx, shop.id, time, motion);
    if (p.ancient) ancientMotes(ctx, time, motion, p.variant);
    ctx.restore();
    const trouble = Math.max(wk, fk);
    if (trouble > 0.05) this.drawTrouble(ctx, p, c.x, c.y, time, motion, trouble);
    // A house's wish: a small speech bubble that comes and goes softly.
    const house = sim.hood.houses.get(sim.idx(p.gx, p.gy));
    // A light is only wished for when evening comes; by day the bubble would just be noise.
    const missing = house?.missing.filter((n) => n !== 'light' || f.night > 0.35) ?? [];
    const want =
      missing.length && trouble < 0.05 ? NEED_ORDER.find((n) => missing.includes(n))! : null;
    if (want) a.need = want;
    a.needK += ((want ? 1 : 0) - a.needK) * (1 - Math.exp(-dt * 4));
    if (a.needK > 0.03 && a.need) {
      // From afar, a wish is just a small coloured dot; close up, the full bubble.
      const need = a.need;
      const k = a.needK;
      if (this.zoom < 1.2) this.late.push(() => this.drawNeedDot(ctx, p, c.x, c.y, k, need));
      else this.late.push(() => this.drawNeed(ctx, p, c.x, c.y, time, motion, k, need));
    }
    // Happy houses let a heart float up now and then.
    if (house?.happy && motion > 0) {
      const period = 9 + (p.variant % 5);
      const ph = (time + p.gx * 1.7 + p.gy * 0.9) % period;
      if (ph < dt) this.hearts.push({ x: c.x + 4, y: c.y - heightOf(p) + 4 });
    }
    if (f.night > 0.02) this.collectLights(p, c.x, c.y);

    // Taller terrain in front must stay in front.
    const lvl = tileAt(island, p.gx, p.gy)!.level;
    for (let j = 0; j <= 4; j++)
      for (let i = 0; i <= 4; i++) {
        if (i === 0 && j === 0) continue;
        if (Math.abs(i - j) > 2) continue;
        const [nx, ny] = viewNeighbour(p.gx, p.gy, i, j);
        const t = tileAt(island, nx, ny);
        if (!t || t.level <= lvl || isWater(t.kind)) continue;
        drawTileCached(ctx, island, nx, ny);
      }
  }

  /** A dug-up plant sinks and fades; a small mound of fresh earth lingers. */
  /** The view turned: pixel positions kept from before are dropped and found again. */
  relayout() {
    this.bubbles.clear();
    this.lostBubbles = [];
    this.ghosts = [];
    this.sprites.clear();
  }

  /** True when something tall drawn after depth d covers this point. */
  hidden(x: number, y: number, d: number) {
    for (const c of this.covers)
      if (c.d > d + 0.5 && Math.abs(c.x - x) < c.half && y > c.top && y < c.base) return true;
    return false;
  }

  private drawGhost(ctx: CanvasRenderingContext2D, g: Ghost, c: { x: number; y: number }) {
    ctx.save();
    ctx.translate(c.x, c.y);
    const mound = Math.min(1, g.t / 0.2) * Math.max(0, 1 - Math.max(0, g.t - DIG_TIME) / 1.2);
    if (g.whole && mound > 0.01) {
      ctx.fillStyle = `rgba(110,80,50,${(0.45 * mound).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 1, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(140,105,70,${(0.5 * mound).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(-1, -0.5, 6, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (g.whole && g.t < DIG_TIME) {
      const k = g.t / DIG_TIME;
      const e = k * k;
      // Hop up a little, then sink into the ground.
      const lift = Math.sin(Math.min(1, k * 3) * Math.PI) * 5 * (1 - k);
      ctx.beginPath();
      ctx.rect(-80, -200, 160, 204);
      ctx.clip();
      ctx.translate(0, 10 * e - lift);
      ctx.globalAlpha = 1 - e;
      ctx.scale(1 - 0.25 * e, 1 - 0.5 * e);
      formFor(g.p)(ctx, this.f);
    }
    ctx.restore();
  }

  /** A small sign over a plant in trouble: a thirsty drop, or a snowflake. */
  private drawTrouble(
    ctx: CanvasRenderingContext2D,
    p: Plant,
    x: number,
    y: number,
    time: number,
    motion: number,
    k = 1,
  ) {
    const top = y - heightOf(p) - 12 + Math.sin(time * 2.2 + x) * 1.5 * motion;
    ctx.save();
    // Pops in with a little overshoot and fades out as the plant recovers.
    const s = easeOutBack(Math.min(1, k * 1.4));
    ctx.globalAlpha = Math.min(1, k * 1.5);
    ctx.translate(x, top);
    ctx.scale(s, s);
    ctx.translate(-x, -top);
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

  /** Camera zoom, set by the renderer each frame. */
  zoom = 1;

  private drawNeedDot(
    ctx: CanvasRenderingContext2D,
    p: Plant,
    x: number,
    y: number,
    k: number,
    need: Need,
  ) {
    const hue = need === 'water' ? 200 : need === 'green' ? 110 : need === 'light' ? 44 : 300;
    ctx.fillStyle = `hsla(${hue},70%,55%,${(0.9 * k).toFixed(3)})`;
    ctx.strokeStyle = `rgba(255,255,255,${(0.9 * k).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x + 9, y - heightOf(p) - 4, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  /** A speech bubble with what a house would like nearby. */
  private drawNeed(
    ctx: CanvasRenderingContext2D,
    p: Plant,
    x: number,
    y: number,
    time: number,
    motion: number,
    k: number,
    need: Need,
  ) {
    const bx = x + 10;
    const by = y - heightOf(p) - 8 + Math.sin(time * 1.8 + x * 0.3) * 1.6 * motion;
    ctx.save();
    const s = easeOutBack(Math.min(1, k * 1.3));
    ctx.globalAlpha = Math.min(1, k * 1.4) * 0.95;
    ctx.translate(bx, by);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.strokeStyle = 'rgba(60,80,90,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-8, -8, 16, 13, 6);
    ctx.moveTo(-4, 5);
    ctx.lineTo(-8, 9);
    ctx.lineTo(0, 5);
    ctx.fill();
    ctx.stroke();
    const yy = -1.5;
    if (need === 'water') {
      ctx.fillStyle = 'hsl(200,70%,55%)';
      ctx.beginPath();
      ctx.moveTo(0, yy - 4.5);
      ctx.quadraticCurveTo(3.8, yy, 2.6, yy + 2.4);
      ctx.arc(0, yy + 1.6, 2.7, 0.2, Math.PI - 0.2);
      ctx.quadraticCurveTo(-3.8, yy, 0, yy - 4.5);
      ctx.fill();
    } else if (need === 'green') {
      ctx.fillStyle = 'hsl(110,50%,45%)';
      ctx.beginPath();
      ctx.ellipse(0, yy, 4.6, 2.4, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'hsl(110,40%,32%)';
      ctx.beginPath();
      ctx.moveTo(-3.6, yy + 2.6);
      ctx.lineTo(2.6, yy - 1.8);
      ctx.stroke();
    } else if (need === 'light') {
      ctx.fillStyle = 'hsl(44,95%,60%)';
      ctx.beginPath();
      ctx.arc(0, yy, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'hsl(44,90%,52%)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * 3.8, yy + Math.sin(a) * 3.8);
        ctx.lineTo(Math.cos(a) * 5, yy + Math.sin(a) * 5);
      }
      ctx.stroke();
    } else {
      // Brambles too close: a little thorny squiggle.
      ctx.strokeStyle = 'hsl(300,25%,34%)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-4.5, yy + 2);
      ctx.quadraticCurveTo(-1, yy - 5, 1, yy);
      ctx.quadraticCurveTo(3, yy + 4, 4.5, yy - 3);
      ctx.moveTo(-2, yy - 1.5);
      ctx.lineTo(-3.4, yy - 3);
      ctx.moveTo(2.4, yy + 1.4);
      ctx.lineTo(3.8, yy + 2.6);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Hearts noted while drawing; the renderer turns them into particles. */
  hearts: { x: number; y: number }[] = [];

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
