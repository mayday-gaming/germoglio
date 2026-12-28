import { damp } from '../core/loop';
import { Camera } from '../input/camera';
import type { SeedKind } from '../sim/data/seeds';
import type { District } from '../sim/neighbourhood';
import type { Sim, SimEvent } from '../sim/sim';
import { FORMS } from './forms';
import { isWater, tileAt } from '../world/island';
import { CHUNK, chunkKey, HOME, type World } from '../world/world';
import { ChunkLayer } from './chunks';
import { windAt } from './fx';
import { depth, isoX, isoY, LEVEL_H, setRotation, rotation, TILE_H, TILE_W, toGrid } from './iso';
import { SEA_BOTTOM, SEA_MID, SEA_TOP } from './palette';
import { drawSwell } from './sea';
import { Atmosphere, type AtmosState } from './atmosphere';
import { HappeningLayer } from './happenings';
import { Fauna } from './fauna';
import { Ambient } from './ambient';
import { Boats } from './boats';
import { SpecialIsles } from './islands';
import { wonderDrawables } from './wonders';
import { Inhabitants } from './life';
import { Particles } from './particles';
import {
  drawPaths,
  drawPuffs,
  folkDrawables,
  siteDrawables,
  wildlifeDrawables,
  type Puff,
} from './village';
import { PlantLayer } from './plants';
import { setTerrainSeason, surfaceLevel } from './terrain';

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

interface Ripple {
  x: number;
  y: number;
  age: number;
  hue: number;
}

export interface Picked {
  gx: number;
  gy: number;
}

/** How the highlighted tile reacts: neutral, "you can plant here", or "not here". */
export type Tone = 'neutral' | 'ok' | 'bad';

export class Renderer {
  readonly ctx: CanvasRenderingContext2D;
  readonly camera: Camera;
  private dpr = 1;
  private island!: World;
  private sim!: Sim;
  private chunks = new ChunkLayer();
  private people = new Inhabitants();
  private fauna = new Fauna();
  private isles = new SpecialIsles();
  private ambient = new Ambient();
  private boats = new Boats();
  private happenings = new HappeningLayer();
  /** Photo mode hides debug overlays and edge markers. */
  photo = false;
  /** Screen positions of edge markers for events out of view (for tapping). */
  markers: { x: number; y: number; wx: number; wy: number }[] = [];
  private nextTimer = 0;
  private fogCanvas = document.createElement('canvas');
  private nextKey: number | null = null;
  private progress = 0;
  readonly plants = new PlantLayer();
  private particles = new Particles();
  private atmosphere = new Atmosphere();
  private fireflies: { x: number; y: number; phase: number }[] = [];
  /** Last computed sky, for the HUD and the audio. */
  atmos: AtmosState | null = null;
  private time = 0;

  /** 0 → 1 while the island emerges; drives fades on island change. */
  private reveal = 0;
  private fadingOut: (() => void) | null = null;
  private fadeOut = 0;

  // Selection highlight eases toward its target tile and tone.
  private hl = {
    x: 0,
    y: 0,
    alpha: 0,
    targetAlpha: 0,
    tx: 0,
    ty: 0,
    linger: 0,
    bad: 0,
    badTarget: 0,
    shake: 0,
    /** Seed shown as a see-through sprout under the pointer, before planting. */
    preview: null as SeedKind | null,
    previewK: 0,
    paint: 0,
    /** Depth (gx + gy) of the target tile, to know what stands in front of it. */
    d: 0,
  };
  /** Goods rising from shops as they are made. */
  private puffs: Puff[] = [];
  /** How a named villager is called (set by the app, which knows the language). */
  folkName: (id: string) => string = (id) => id;

  /** Plan view: lowers everything to footprints with icons. */
  plan = false;
  private flat = 0;
  private painting = false;
  private ripples: Ripple[] = [];
  /** 0 → 1: moisture overlay visibility (shown while the watering can is in hand). */
  private moistureShown = 0;
  showMoisture = false;

  /** 1 = full motion; lower with prefers-reduced-motion. */
  motion = 1;
  showFps = false;
  private fps = 60;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.camera = new Camera(window.innerWidth, window.innerHeight);
    this.resize();
  }

  /** A quarter turn in progress: 0 → 1, the view swaps at the middle. */
  private turn = { t: 1, dir: 1 as 1 | -1, swapped: true };

  /** Full-screen light and the second sea layer: only where frames are to spare. */
  private rich() {
    return this.quality === 'high' || (this.quality === 'auto' && this.dprCap >= 1.75);
  }

  /** Turns the view a quarter: 1 clockwise, -1 the other way. */
  rotate(dir: 1 | -1) {
    if (this.turn.t < 1 || !this.sim) return;
    this.turn = { t: 0, dir, swapped: this.motion < 0.5 };
    if (this.motion < 0.5) this.applyTurn(dir);
  }

  private applyTurn(dir: 1 | -1) {
    const cam = this.camera;
    // Keep looking at the same spot of the world: the tile in the middle of the screen.
    const mid = this.pick(cam.viewW / 2, cam.viewH / 2);
    const g =
      mid ??
      (() => {
        const r = toGrid(cam.x, cam.y, 1);
        return { gx: Math.round(r.gx), gy: Math.round(r.gy) };
      })();
    const t = tileAt(this.island, g.gx, g.gy);
    const lv = t ? surfaceLevel(t.level, isWater(t.kind)) : 1;
    setRotation(rotation() + dir, this.sim.size);
    cam.jumpTo(isoX(g.gx, g.gy), isoY(g.gx, g.gy, lv));
    this.chunks.rebuild();
    this.fireflies = this.chunks.fireflies();
    this.isles.reset();
    this.plants.relayout();
    this.ripples = [];
    this.hl.alpha = 0;
    this.hl.targetAlpha = 0;
  }

  /** Highest device-pixel ratio used: lower is lighter on slow phones. */
  private dprCap = 2;
  private quality: 'auto' | 'high' | 'light' = 'auto';
  private slow = 0;

  setQuality(q: 'auto' | 'high' | 'light') {
    this.quality = q;
    this.dprCap = q === 'light' ? 1 : 2;
    this.slow = 0;
    this.resize();
  }

  resize() {
    this.dpr = Math.min(this.dprCap, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.camera.viewW = w;
    this.camera.viewH = h;
  }

  /** Smoothly swap to a new world: fade the old one out, then let the new one emerge. */
  setWorld(sim: Sim, instant = false, onSwap?: () => void) {
    const island = sim.island;
    const apply = () => {
      this.island = island;
      this.sim = sim;
      setRotation(rotation(), sim.size);
      this.chunks.reset(island);
      this.chunks.sync(false);
      this.fireflies = this.chunks.fireflies();
      this.plants.reset();
      this.isles.reset();
      this.reveal = 0;
      this.frameIsland(island);
      this.hl.alpha = this.hl.targetAlpha = 0;
      this.ripples = [];
      onSwap?.();
    };
    if (instant || !this.island) apply();
    else {
      this.fadeOut = 0;
      this.fadingOut = apply;
    }
  }

  /** Frame the home island, not the whole grid, with a gentle arrival zoom. */
  private frameIsland(island: World) {
    let sx = 0;
    let sy = 0;
    let count = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const o = HOME * CHUNK;
    for (let gy = o; gy < o + CHUNK; gy++)
      for (let gx = o; gx < o + CHUNK; gx++) {
        const t = tileAt(island, gx, gy)!;
        if (isWater(t.kind)) continue;
        const x = isoX(gx, gy);
        const y = isoY(gx, gy, t.level);
        sx += x;
        sy += y;
        count++;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    const cam = this.camera;
    cam.x = count ? sx / count : 0;
    cam.y = count ? sy / count : 0;
    cam.vx = cam.vy = 0;
    const fit = Math.min(
      cam.viewW / (maxX - minX + TILE_W * 3),
      cam.viewH / (maxY - minY + TILE_H * 6),
    );
    // On narrow phones, start close enough to see what grows; the rest is a drag away.
    const target = cam.clampZoom(Math.min(1.2, Math.max(fit, cam.viewW < 600 ? 0.5 : 0)));
    cam.zoom = target * 0.82;
    cam.zoomTo(target);
  }

  /** Front-most tile whose top face contains the screen point. */
  pick(sx: number, sy: number): Picked | null {
    if (!this.island) return null;
    const w = this.camera.screenToWorld(sx, sy);
    let best: Picked | null = null;
    let bestDepth = -1;
    for (let level = this.island.maxLevel; level >= -1; level--) {
      const lv = level === -1 ? surfaceLevel(0, true) : level;
      const g = toGrid(w.x, w.y, lv);
      const gx = Math.round(g.gx);
      const gy = Math.round(g.gy);
      const t = tileAt(this.island, gx, gy);
      if (!t || t.kind === 'deep') continue;
      const tl = surfaceLevel(t.level, isWater(t.kind));
      if (Math.abs(tl - lv) > 0.01) continue;
      if (depth(gx, gy) > bestDepth) {
        bestDepth = depth(gx, gy);
        best = { gx, gy };
      }
    }
    return best;
  }

  tileCenter(p: Picked) {
    const t = tileAt(this.island, p.gx, p.gy)!;
    return { x: isoX(p.gx, p.gy), y: isoY(p.gx, p.gy, surfaceLevel(t.level, isWater(t.kind))) };
  }

  worldToScreen(x: number, y: number) {
    const c = this.camera;
    return { x: (x - c.x) * c.zoom + c.viewW / 2, y: (y - c.y) * c.zoom + c.viewH / 2 };
  }

  /** A pollen bubble close to the screen point (generous radius, for fingers). */
  pickPollen(sx: number, sy: number): Picked | null {
    if (!this.sim) return null;
    let best: Picked | null = null;
    let bestD = 34;
    for (const [k, b] of this.plants.bubbleEntries()) {
      const s = this.worldToScreen(b.x, b.y);
      const d = Math.hypot(s.x - sx, s.y - sy);
      if (d < bestD) {
        bestD = d;
        best = { gx: k % this.sim.size, gy: Math.floor(k / this.sim.size) };
      }
    }
    return best;
  }

  /** Screen position of the pollen bubble over a tile, if any. */
  pollenScreen(p: Picked) {
    const b = this.plants.bubbleAt(this.sim.idx(p.gx, p.gy));
    return b ? this.worldToScreen(b.x, b.y) : null;
  }

  /** Wobble the plant on a tile. */
  poke(p: Picked) {
    this.plants.poke(this.sim.idx(p.gx, p.gy), 1);
  }

  /** While painting, the cursor glows brighter and no preview is shown. */
  setPainting(on: boolean) {
    this.painting = on;
    if (on) this.hl.preview = null;
  }

  hover(p: Picked | null, tone: Tone = 'neutral', preview: SeedKind | null = null) {
    this.hl.preview = tone === 'ok' && !this.painting ? preview : null;
    if (!p) {
      this.hl.targetAlpha = 0;
      return;
    }
    const c = this.tileCenter(p);
    if (this.hl.alpha < 0.05) {
      this.hl.x = c.x;
      this.hl.y = c.y;
    }
    this.hl.tx = c.x;
    this.hl.ty = c.y;
    this.hl.d = depth(p.gx, p.gy);
    this.hl.targetAlpha = 1;
    this.hl.badTarget = tone === 'bad' ? 1 : 0;
  }

  /** Feedback for a touch: highlight, ripple, a little shake when it's not allowed. */
  tap(p: Picked, tone: Tone = 'neutral', hue = 50) {
    this.hover(p, tone);
    this.hl.preview = null;
    this.hl.previewK = 0;
    this.hl.linger = 1.4;
    const c = this.tileCenter(p);
    if (tone === 'bad') {
      this.hl.shake = 1;
      return;
    }
    this.ripples.push({ x: c.x, y: c.y, age: 0, hue });
    if (tone === 'neutral')
      this.particles.burst({
        x: c.x,
        y: c.y,
        count: 10,
        hue: 50,
        sat: 90,
        light: 90,
        speed: 24,
        up: 24,
        gravity: -4,
        life: 1.2,
      });
  }

  /** Simulation events → animations and particles. */
  handleEvents(events: SimEvent[]) {
    this.plants.handle(events, this.sim, this.particles);
    for (const e of events) {
      if (e.type === 'discovered') continue;
      if (e.type === 'revealed') {
        this.chunks.revealed(e.changed);
        this.fireflies = this.chunks.fireflies();
        // Glide gently toward the new land so its arrival is seen.
        const c = this.chunks.centerOf(chunkKey(e.cx, e.cy));
        const home = this.camera;
        this.camera.glideTo((home.x + c.x) / 2, (home.y + c.y) / 2);
        continue;
      }
      if (e.type === 'produced') {
        const c = this.tileCenter(e);
        this.puffs.push({ x: c.x, y: c.y, good: e.good, t: 0 });
        continue;
      }
      if (e.type === 'watered') {
        const c = this.tileCenter(e);
        this.ripples.push({ x: c.x, y: c.y, age: -0.3, hue: 200 });
      }
    }
  }

  render(frameDt: number, time: number) {
    const dt = frameDt;
    this.time = time;
    if (frameDt > 0) this.fps += (1 / frameDt - this.fps) * 0.05;
    // Automatic quality: if frames stay slow for a few seconds, draw fewer pixels.
    if (this.quality === 'auto' && this.dprCap > 1) {
      this.slow = this.fps < 42 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
      if (this.slow > 4) {
        this.dprCap = Math.max(1, this.dprCap - 0.25);
        this.slow = 0;
        this.resize();
      }
    }
    const cam = this.camera;

    // World transitions.
    if (this.fadingOut) {
      this.fadeOut = Math.min(1, this.fadeOut + dt / 0.55);
      if (this.fadeOut >= 1) {
        const apply = this.fadingOut;
        this.fadingOut = null;
        apply();
      }
    } else {
      this.reveal = Math.min(1, this.reveal + dt / 1.8);
    }

    // The camera may roam over every land found so far, with soft edges.
    const wb = this.chunks.bounds();
    const padX = (wb.maxX - wb.minX) * 0.15;
    const padY = (wb.maxY - wb.minY) * 0.15;
    cam.update(dt, {
      minX: wb.minX + padX,
      maxX: wb.maxX - padX,
      minY: wb.minY + padY,
      maxY: wb.maxY - padY,
    });
    this.chunks.update(dt, time);

    const clock = this.sim.clock;
    setTerrainSeason(clock.season);
    const wind = windAt(time);
    const atmos = this.atmosphere.compute(clock, wind.gust);
    this.atmos = atmos;

    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;

    // Sea background (screen space): deeper toward the bottom, paler at the horizon.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sea = ctx.createLinearGradient(0, 0, 0, H);
    sea.addColorStop(0, SEA_TOP);
    sea.addColorStop(0.55, SEA_MID);
    sea.addColorStop(1, SEA_BOTTOM);
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, W, H);

    // A quarter turn: the world narrows, swaps orientation at the middle, widens again.
    let turnX = 1;
    let turnA = 1;
    if (this.turn.t < 1) {
      this.turn.t = Math.min(1, this.turn.t + dt / 0.55);
      if (!this.turn.swapped && this.turn.t >= 0.5) {
        this.turn.swapped = true;
        this.applyTurn(this.turn.dir);
      }
      const s = Math.sin(Math.PI * this.turn.t);
      turnX = 1 - 0.55 * s;
      turnA = 1 - 0.35 * s;
    }

    // World space.
    const z = cam.zoom * this.dpr;
    ctx.setTransform(z * turnX, 0, 0, z, W / 2 - cam.x * z * turnX, H / 2 - cam.y * z);
    const view = {
      minX: cam.x - cam.viewW / 2 / cam.zoom - 20,
      maxX: cam.x + cam.viewW / 2 / cam.zoom + 20,
      minY: cam.y - cam.viewH / 2 / cam.zoom - 20,
      maxY: cam.y + cam.viewH / 2 / cam.zoom + 30,
    };

    const appear =
      (this.fadingOut ? 1 - easeInOutSine(this.fadeOut) : easeOutCubic(this.reveal)) * turnA;
    const rise = (1 - appear) * 18;
    const m = this.motion;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // Swell on the open sea: two layers of soft wavelets drifting at different speeds.
    drawSwell(ctx, view, time * m, 1 - atmos.night * 0.6, this.rich() ? 2 : 1);
    this.chunks.drawTerrain(
      ctx,
      view,
      rise,
      appear,
      clock.season,
      this.chunks.idealScale(cam.zoom, this.dpr),
      cam.zoomStill > 0.25,
    );
    ctx.globalAlpha = appear;

    ctx.save();
    ctx.translate(0, rise);
    this.moistureShown += ((this.showMoisture ? 1 : 0) - this.moistureShown) * damp(6, dt);
    this.chunks.drawMoisture(ctx, view, this.sim, this.moistureShown);
    this.chunks.drawWater(ctx, time, view, m);
    const sim = this.sim;
    this.chunks.drawLand(
      ctx,
      time,
      view,
      m,
      (i) => sim.plants.has(i) || sim.paths.tiles.has(i),
      atmos.season,
    );
    drawPaths(ctx, this.sim, view, atmos.season);
    this.drawHighlight(ctx, dt);
    const wishHomes = new Set(this.sim.director.wishes.map((w) => this.sim.idx(w.gx, w.gy)));
    this.people.update(this.sim, dt, atmos.night);
    const peopleLights: import('./plants').Light[] = [];
    const people = this.people.drawables(this.sim, time, atmos.night, m, peopleLights, wishHomes);
    this.fauna.update(this.sim, dt, atmos.night);
    people.push(...this.fauna.drawables(this.sim, time, atmos.night, m, atmos.snow));
    people.push(...wonderDrawables(this.sim, time, atmos.night, m));
    people.push(...this.boats.drawables(this.sim, dt, time, m, atmos.night));
    people.push(...siteDrawables(this.sim, time, atmos.night, m));
    people.push(...wildlifeDrawables(this.sim, time, atmos.night, m));
    people.push(...folkDrawables(this.sim, time, m, cam.zoom, this.folkName));
    this.plants.zoom = cam.zoom;
    // Shadows swing with the sun: long at dawn and dusk, short at noon, gone at night.
    {
      const tod = clock.timeOfDay;
      const tt = Math.max(-1, Math.min(1, (tod - 0.5) / 0.28));
      const long = 0.35 + 1.1 * Math.abs(tt) ** 1.5;
      const swing = rotation() % 2 ? -1 : 1;
      this.plants.sun = {
        dx: -tt * long * 0.9 * swing,
        dy: 0.22 + 0.1 * (1 - Math.abs(tt)),
        a: 0.16 * (1 - atmos.night) * (1 - atmos.overcast * 0.75),
      };
    }
    this.flat += ((this.plan ? 1 : 0) - this.flat) * damp(7, dt);
    if (this.flat < 0.002) this.flat = 0;
    if (this.flat > 0.998) this.flat = 1;
    this.plants.flat = this.flat;
    const hl = this.hl;
    this.plants.focus = hl.alpha > 0.05 ? [{ x: hl.x, y: hl.y, d: hl.d }] : [];
    this.plants.draw(ctx, this.sim, dt, time, view, m, atmos, people);
    // The tile under the finger stays visible even behind something tall.
    if (hl.alpha > 0.05 && this.plants.hidden(hl.x, hl.y - 2, hl.d)) this.drawTileMark(ctx, true);
    for (const h of this.plants.hearts.splice(0))
      this.particles.burst({
        x: h.x,
        y: h.y,
        count: 1,
        hue: 350,
        sat: 75,
        light: 72,
        shape: 'heart',
        speed: 3,
        up: 18,
        gravity: -4,
        life: 2.2,
        size: 2,
      });
    const mood = {
      time,
      dt,
      night: atmos.night,
      season: atmos.season,
      rain: atmos.rain,
      wind: wind.gust,
      motion: m,
    };
    this.ambient.update(this.sim, mood, view, this.particles);
    this.ambient.draw(ctx, mood, view);
    this.drawRipples(ctx, dt);
    drawPuffs(ctx, this.puffs, dt);
    this.particles.draw(ctx, dt);
    this.isles.draw(ctx, this.sim, time, atmos.night, m, wind.gust);
    this.drawSeasonal(ctx, dt, time);
    this.drawDistricts(ctx, dt);
    ctx.restore();

    // Cloud shadows: soft by day, gone at night.
    this.chunks.drawClouds(
      ctx,
      view,
      (1.4 + atmos.overcast * 2.5) * (1 - atmos.night * 0.85),
      time * m,
    );
    const simTick = this.sim.tick;
    ctx.save();
    ctx.translate(0, rise);
    this.happenings.draw(ctx, this.sim, simTick, m);
    ctx.restore();
    // Which fog bank thins next changes rarely: refresh it twice a second.
    this.nextTimer -= dt;
    if (this.nextTimer <= 0) {
      this.nextTimer = 0.5;
      const next = this.sim.nextLand();
      this.nextKey = next ? chunkKey(next.cx, next.cy) : null;
      this.progress = this.sim.progress();
    }
    // Fog is soft: paint it at a quarter of the screen resolution, then blit once.
    const fw = Math.max(1, Math.round(W / 4));
    const fh = Math.max(1, Math.round(H / 4));
    if (this.fogCanvas.width !== fw || this.fogCanvas.height !== fh) {
      this.fogCanvas.width = fw;
      this.fogCanvas.height = fh;
    }
    const fctx = this.fogCanvas.getContext('2d')!;
    fctx.setTransform(1, 0, 0, 1, 0, 0);
    fctx.clearRect(0, 0, fw, fh);
    const fz = z / 4;
    fctx.setTransform(fz, 0, 0, fz, fw / 2 - cam.x * fz, fh / 2 - cam.y * fz);
    fctx.imageSmoothingQuality = 'low';
    const fogBox = this.chunks.drawFog(fctx, view, time, m, this.nextKey, this.progress);
    if (fogBox) {
      // Blit only the part of the screen the fog covers.
      const toFog = (x: number, y: number) => ({
        x: (x - cam.x) * fz + fw / 2,
        y: (y - cam.y) * fz + fh / 2,
      });
      const a = toFog(fogBox.minX, fogBox.minY);
      const b2 = toFog(fogBox.maxX, fogBox.maxY);
      const sx = Math.max(0, Math.floor(a.x));
      const sy = Math.max(0, Math.floor(a.y));
      const ex = Math.min(fw, Math.ceil(b2.x));
      const ey = Math.min(fh, Math.ceil(b2.y));
      if (ex > sx && ey > sy) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.drawImage(
          this.fogCanvas,
          sx,
          sy,
          ex - sx,
          ey - sy,
          sx * 4,
          sy * 4,
          (ex - sx) * 4,
          (ey - sy) * 4,
        );
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;

    // Light of the hour, then lamps and fireflies glowing through it.
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.atmosphere.tint(ctx, W, H, atmos);
    if (this.rich()) this.atmosphere.bloom(ctx, W, H, atmos, time, m);
    // A drought warms the whole picture a touch; a storm darkens it.
    const sa = this.sim.seasons.active;
    this.heat +=
      ((sa?.phase === 'on' && sa.kind === 'drought' ? 1 : 0) - this.heat) * damp(1.5, dt);
    this.gloom +=
      ((sa?.phase === 'on' && sa.kind === 'storm' ? 1 : 0) - this.gloom) * damp(1.5, dt);
    if (this.heat > 0.01 || this.gloom > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      if (this.heat > 0.01) {
        ctx.fillStyle = `rgba(255,214,160,${(0.35 * this.heat).toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (this.gloom > 0.01) {
        ctx.fillStyle = `rgba(150,165,185,${(0.45 * this.gloom).toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();
    }
    ctx.restore();
    ctx.save();
    ctx.translate(0, rise);
    this.atmosphere.lights(
      ctx,
      [...this.plants.lights, ...peopleLights],
      atmos,
      time,
      this.fireflies,
      m,
    );
    this.happenings.drawGlow(ctx, this.sim, simTick, m);
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.atmosphere.weather(ctx, W, H, this.dpr, dt, atmos, wind.dx, m);

    // Soft vignette for depth.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const vg = ctx.createRadialGradient(
      W / 2,
      H / 2,
      Math.min(W, H) * 0.35,
      W / 2,
      H / 2,
      Math.max(W, H) * 0.75,
    );
    vg.addColorStop(0, 'rgba(20,40,60,0)');
    vg.addColorStop(0.7, 'rgba(20,40,60,0.08)');
    vg.addColorStop(1, 'rgba(20,35,60,0.32)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    this.drawMarkers(ctx, time);

    if (this.showFps && !this.photo) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(8 * this.dpr, 8 * this.dpr + 70 * this.dpr, 70 * this.dpr, 22 * this.dpr);
      ctx.fillStyle = '#fff';
      ctx.font = `${12 * this.dpr}px ui-monospace, monospace`;
      ctx.fillText(`${this.fps.toFixed(0)} fps`, 16 * this.dpr, 24 * this.dpr + 70 * this.dpr);
    }
  }

  /** Little glowing markers at the screen edge pointing at special events out of view. */
  private drawMarkers(ctx: CanvasRenderingContext2D, time: number) {
    this.markers = [];
    if (this.photo) return;
    const cam = this.camera;
    const pad = 26;
    for (const s of this.happenings.spots) {
      if (s.rarity === 'common') continue;
      const p = this.worldToScreen(s.x, s.y);
      const vw = cam.viewW;
      const vh = cam.viewH;
      if (p.x > 0 && p.x < vw && p.y > 70 && p.y < vh - 90) continue;
      const cx = Math.min(vw - pad, Math.max(pad, p.x));
      const cy = Math.min(vh - 100, Math.max(100, p.y));
      const ang = Math.atan2(p.y - cy, p.x - cx);
      const pulse = 0.75 + 0.25 * Math.sin(time * 3);
      const d = this.dpr;
      ctx.save();
      ctx.setTransform(d, 0, 0, d, 0, 0);
      const colour =
        s.rarity === 'legendary'
          ? '255,214,110'
          : s.rarity === 'rare'
            ? '200,170,255'
            : '255,255,255';
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 18);
      g.addColorStop(0, `rgba(${colour},${(0.85 * pulse).toFixed(3)})`);
      g.addColorStop(1, `rgba(${colour},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(cx - 18, cy - 18, 36, 36);
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = `rgba(${colour},0.95)`;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(2, -5);
      ctx.lineTo(2, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      this.markers.push({ x: cx, y: cy, wx: s.x, wy: s.y });
    }
  }

  /** A marker under the finger? Glide the camera to its event. */
  tapMarker(sx: number, sy: number) {
    const m = this.markers.find((k) => Math.hypot(k.x - sx, k.y - sy) < 30);
    if (!m) return false;
    this.camera.glideTo(m.wx, m.wy);
    return true;
  }

  /** Someone with a wish under the finger? */
  /** True if a screen point is on the visiting boat. */
  pickBoat(sx: number, sy: number) {
    const h = this.boats.hit;
    if (!h) return false;
    const p = this.worldToScreen(h.x, h.y);
    return Math.hypot(p.x - sx, p.y - sy) < h.r * this.camera.zoom + 10;
  }

  pickWisher(sx: number, sy: number) {
    const homes = new Set(this.sim.director.wishes.map((w) => this.sim.idx(w.gx, w.gy)));
    for (const w of this.people.wishers(this.sim, homes)) {
      const p = this.worldToScreen(w.x, w.y);
      if (Math.hypot(p.x - sx, p.y - sy) < 26)
        return this.sim.director.wishes.find((x) => this.sim.idx(x.gx, x.gy) === w.home) ?? null;
    }
    return null;
  }

  glideTo(gx: number, gy: number) {
    const c = this.tileCenter({ gx, gy });
    this.camera.glideTo(c.x, c.y);
  }

  private drawHighlight(ctx: CanvasRenderingContext2D, dt: number) {
    const hl = this.hl;
    if (hl.linger > 0) {
      hl.linger -= dt;
      if (hl.linger <= 0) hl.targetAlpha = 0;
    }
    const k = damp(18, dt);
    hl.x += (hl.tx - hl.x) * k;
    hl.y += (hl.ty - hl.y) * k;
    hl.alpha += (hl.targetAlpha - hl.alpha) * damp(10, dt);
    hl.bad += (hl.badTarget - hl.bad) * damp(10, dt);
    hl.shake = Math.max(0, hl.shake - dt * 2.2);
    hl.paint += ((this.painting ? 1 : 0) - hl.paint) * damp(8, dt);
    hl.previewK += ((hl.preview ? 1 : 0) - hl.previewK) * damp(10, dt);
    if (hl.alpha < 0.01) return;

    this.drawTileMark(ctx, false);
    // Ghost sprout: what will grow here, breathing gently.
    if (hl.preview && hl.previewK > 0.02) {
      ctx.save();
      ctx.translate(hl.x, hl.y - 2 - Math.sin(this.time * 2.4) * 1.5 * this.motion);
      ctx.globalAlpha = 0.5 * hl.previewK * hl.alpha;
      const s = 0.85 + 0.15 * hl.previewK;
      ctx.scale(s, s);
      FORMS[hl.preview][0]!(ctx, {
        ...this.plants.f,
        sway: Math.sin(this.time * 1.6) * this.motion,
      });
      ctx.restore();
    }
  }

  /** The diamond on the chosen tile; on top of everything, a column of light marks it. */
  private drawTileMark(ctx: CanvasRenderingContext2D, onTop: boolean) {
    const hl = this.hl;
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    const pulse =
      1 + Math.sin(this.time * (3 + 5 * hl.paint)) * (0.03 + 0.04 * hl.paint) * this.motion;
    const shake = Math.sin(hl.shake * 28) * hl.shake * 4 * this.motion;
    const r = Math.round(255);
    const g = Math.round(255 - 70 * hl.bad);
    const bl = Math.round(240 - 80 * hl.bad);
    ctx.save();
    ctx.translate(hl.x + shake, hl.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = `rgba(${r},${g},${bl},${((0.16 + 0.14 * hl.paint) * hl.alpha).toFixed(3)})`;
    ctx.strokeStyle = `rgba(${r},${g},${bl},${(0.85 * hl.alpha).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -hh);
    ctx.lineTo(hw, 0);
    ctx.lineTo(0, hh);
    ctx.lineTo(-hw, 0);
    ctx.closePath();
    if (!onTop) ctx.fill();
    if (onTop) ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (onTop) {
      // A soft column rising from the hidden tile.
      const beam = ctx.createLinearGradient(0, 0, 0, -70);
      beam.addColorStop(0, `rgba(${r},${g},${bl},${(0.35 * hl.alpha).toFixed(3)})`);
      beam.addColorStop(1, `rgba(${r},${g},${bl},0)`);
      ctx.fillStyle = beam;
      ctx.fillRect(-hw * 0.35, -70, hw * 0.7, 70);
    }
    ctx.restore();
  }

  /** Sea spray on the shore during a storm surge. */
  private sprayTimer = 0;
  private heat = 0;
  private gloom = 0;
  private drawSeasonal(ctx: CanvasRenderingContext2D, dt: number, time: number) {
    const a = this.sim.seasons.active;
    if (!a || a.phase !== 'on' || a.kind !== 'storm' || !a.coast.length) return;
    this.sprayTimer -= dt;
    if (this.sprayTimer > 0) return;
    this.sprayTimer = 0.12;
    const k = a.coast[Math.floor((time * 7919) % a.coast.length)]!;
    const gx = k % this.sim.size;
    const gy = Math.floor(k / this.sim.size);
    const c = this.tileCenter({ gx, gy });
    this.particles.burst({
      x: c.x + (Math.random() - 0.5) * 20,
      y: c.y + 4,
      count: 10,
      hue: 200,
      sat: 30,
      light: 96,
      speed: 26,
      up: 44,
      gravity: 120,
      life: 0.9,
      size: 1.6,
      floor: c.y + 6,
    });
    void ctx;
  }

  /** Names of districts float over them when the view is wide enough to see the town. */
  labelOf: ((d: District) => string) | null = null;
  private labelK = 0;
  private drawDistricts(ctx: CanvasRenderingContext2D, dt: number) {
    const ds = this.sim.hood.districts;
    const zoom = this.camera.zoom;
    const want = ds.length && this.labelOf ? Math.max(0, Math.min(1, (1.05 - zoom) / 0.35)) : 0;
    this.labelK += (want - this.labelK) * damp(6, dt);
    if (this.labelK < 0.02 || !this.labelOf) return;
    const px = 1 / zoom;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const d of ds) {
      const tile = tileAt(this.sim.island, Math.round(d.cx), Math.round(d.cy));
      const name = this.labelOf(d);
      ctx.font = `600 ${12 * px}px ui-rounded, system-ui, sans-serif`;
      const w = ctx.measureText(name).width + 40 * px;
      const cam = this.camera;
      const halfW = cam.viewW / 2 / zoom;
      // Keep the whole label inside the screen.
      const x = Math.max(
        cam.x - halfW + w / 2 + 8 * px,
        Math.min(cam.x + halfW - w / 2 - 8 * px, isoX(d.cx, d.cy)),
      );
      const y = isoY(d.cx, d.cy) - (tile?.level ?? 0) * LEVEL_H - 70;
      const h = 22 * px;
      ctx.globalAlpha = this.labelK * 0.92;
      ctx.fillStyle = 'rgba(255,253,246,0.9)';
      ctx.shadowColor = 'rgba(30,50,60,0.18)';
      ctx.shadowBlur = 10 * px * this.dpr;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'hsl(200,25%,24%)';
      ctx.fillText(name, x - 8 * px, y + 0.5 * px);
      // Level as small stars-dots on the right.
      ctx.fillStyle = 'hsl(42,90%,52%)';
      ctx.font = `700 ${11 * px}px ui-rounded, system-ui, sans-serif`;
      ctx.fillText(`★${d.level}`, x + w / 2 - 13 * px, y + 0.5 * px);
    }
    ctx.restore();
  }

  private drawRipples(ctx: CanvasRenderingContext2D, dt: number) {
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    this.ripples = this.ripples.filter((r) => (r.age += dt) < 0.9);
    for (const r of this.ripples) {
      if (r.age < 0) continue;
      const t = r.age / 0.9;
      const e = easeOutCubic(t);
      ctx.strokeStyle = `hsla(${r.hue}, 60%, 96%, ${((1 - t) * 0.75).toFixed(3)})`;
      ctx.lineWidth = 1.8 * (1 - t) + 0.4;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 6 + e * hw * 1.1, 3 + e * hh * 1.1, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
