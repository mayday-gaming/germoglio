import { damp } from '../core/loop';
import { Camera } from '../input/camera';
import type { Sim, SimEvent } from '../sim/sim';
import { isWater, tileAt, type Island } from '../world/island';
import { LivingWorld } from './fx';
import { isoX, isoY, TILE_H, TILE_W, toGrid } from './iso';
import { SEA_BOTTOM, SEA_TOP } from './palette';
import { Atmosphere, type AtmosState } from './atmosphere';
import { Particles } from './particles';
import { PlantLayer } from './plants';
import {
  renderTerrain,
  setTerrainSeason,
  surfaceLevel,
  terrainBounds,
  type TerrainBounds,
} from './terrain';
import type { Season } from '../sim/clock';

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
  private island!: Island;
  private sim!: Sim;
  private bounds!: TerrainBounds;
  private cache!: HTMLCanvasElement;
  private cacheScale = 1;
  private living!: LivingWorld;
  private plants = new PlantLayer();
  private particles = new Particles();
  private atmosphere = new Atmosphere();
  private fireflies: { x: number; y: number; phase: number }[] = [];
  /** Season the terrain cache was painted for, and the previous cache while cross-fading. */
  private cacheSeason: Season = 'spring';
  private oldCache: HTMLCanvasElement | null = null;
  private seasonFade = 1;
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
  };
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

  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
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
      this.bounds = terrainBounds(island);
      this.living = new LivingWorld(island);
      this.fireflies = this.living.fireflySpots(60);
      this.plants.reset();
      this.cacheScale = this.idealCacheScale(this.camera.targetZoom);
      this.cacheSeason = sim.clock.season;
      this.oldCache = null;
      this.seasonFade = 1;
      this.cache = renderTerrain(island, this.cacheScale, this.cacheSeason);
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

  /** Frame the land itself, not the whole grid, with a gentle arrival zoom. */
  private frameIsland(island: Island) {
    let sx = 0;
    let sy = 0;
    let count = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let gy = 0; gy < island.size; gy++)
      for (let gx = 0; gx < island.size; gx++) {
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

  private idealCacheScale(zoom: number) {
    const maxSide = 4096;
    const limit = Math.min(3, maxSide / this.bounds.width, maxSide / this.bounds.height);
    return Math.max(0.5, Math.min(limit, zoom * this.dpr));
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
      if (gx + gy > bestDepth) {
        bestDepth = gx + gy;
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

  hover(p: Picked | null, tone: Tone = 'neutral') {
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
    this.hl.targetAlpha = 1;
    this.hl.badTarget = tone === 'bad' ? 1 : 0;
  }

  /** Feedback for a touch: highlight, ripple, a little shake when it's not allowed. */
  tap(p: Picked, tone: Tone = 'neutral', hue = 50) {
    this.hover(p, tone);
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

    const b = this.bounds;
    cam.update(dt, {
      minX: b.minX + b.width * 0.15,
      maxX: b.minX + b.width * 0.85,
      minY: b.minY + b.height * 0.15,
      maxY: b.minY + b.height * 0.85,
    });
    this.living.update(dt, time);

    const clock = this.sim.clock;
    setTerrainSeason(clock.season);
    const atmos = this.atmosphere.compute(clock, this.living.wind(time).gust);
    this.atmos = atmos;

    // A new season repaints the land, cross-fading over a few seconds.
    if (clock.season !== this.cacheSeason) {
      this.oldCache = this.cache;
      this.cacheSeason = clock.season;
      this.cache = renderTerrain(this.island, this.cacheScale, clock.season);
      this.seasonFade = 0;
    }
    if (this.seasonFade < 1) {
      this.seasonFade = Math.min(1, this.seasonFade + dt / 5);
      if (this.seasonFade >= 1) this.oldCache = null;
    }

    // Re-rasterise terrain when zoom settles at a noticeably different scale.
    if (cam.zoomStill > 0.25 && !this.oldCache) {
      const ideal = this.idealCacheScale(cam.zoom);
      if (Math.abs(ideal / this.cacheScale - 1) > 0.18) {
        this.cacheScale = ideal;
        this.cache = renderTerrain(this.island, ideal, this.cacheSeason);
      }
    }

    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;

    // Sea background (screen space).
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sea = ctx.createLinearGradient(0, 0, 0, H);
    sea.addColorStop(0, SEA_TOP);
    sea.addColorStop(1, SEA_BOTTOM);
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, W, H);

    // World space.
    const z = cam.zoom * this.dpr;
    ctx.setTransform(z, 0, 0, z, W / 2 - cam.x * z, H / 2 - cam.y * z);
    const view = {
      minX: cam.x - cam.viewW / 2 / cam.zoom - 20,
      maxX: cam.x + cam.viewW / 2 / cam.zoom + 20,
      minY: cam.y - cam.viewH / 2 / cam.zoom - 20,
      maxY: cam.y + cam.viewH / 2 / cam.zoom + 30,
    };

    const appear = this.fadingOut ? 1 - easeInOutSine(this.fadeOut) : easeOutCubic(this.reveal);
    const rise = (1 - appear) * 18;
    const m = this.motion;

    ctx.globalAlpha = appear;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const blit = (c: HTMLCanvasElement) =>
      ctx.drawImage(
        c,
        b.minX,
        b.minY + rise,
        c.width / this.cacheScale,
        c.height / this.cacheScale,
      );
    if (this.oldCache) {
      blit(this.oldCache);
      ctx.globalAlpha = appear * easeInOutSine(this.seasonFade);
    }
    blit(this.cache);
    ctx.globalAlpha = appear;

    ctx.save();
    ctx.translate(0, rise);
    this.drawMoisture(ctx, dt, view);
    this.living.drawWater(ctx, time, view, m);
    this.living.drawLand(ctx, time, view, m, (i) => this.sim.plants.has(i), atmos.season);
    this.drawHighlight(ctx, dt);
    this.plants.draw(ctx, this.sim, dt, time, view, m, atmos);
    this.drawRipples(ctx, dt);
    this.particles.draw(ctx, dt);
    ctx.restore();

    this.living.drawClouds(ctx, 1 + atmos.overcast * 2.5);
    ctx.globalAlpha = 1;

    // Light of the hour, then lamps and fireflies glowing through it.
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.atmosphere.tint(ctx, W, H, atmos);
    ctx.restore();
    ctx.save();
    ctx.translate(0, rise);
    this.atmosphere.lights(ctx, this.plants.lights, atmos, time, this.fireflies, m);
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.atmosphere.weather(ctx, W, H, this.dpr, dt, atmos, this.living.wind(time).dx, m);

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
    vg.addColorStop(1, 'rgba(20,40,60,0.22)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    if (this.showFps) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(8 * this.dpr, 8 * this.dpr + 70 * this.dpr, 70 * this.dpr, 22 * this.dpr);
      ctx.fillStyle = '#fff';
      ctx.font = `${12 * this.dpr}px ui-monospace, monospace`;
      ctx.fillText(`${this.fps.toFixed(0)} fps`, 16 * this.dpr, 24 * this.dpr + 70 * this.dpr);
    }
  }

  /**
   * Damp soil looks darker. With the watering can in hand, a soft blue wash
   * shows how wet every tile is, fading in and out.
   */
  private drawMoisture(
    ctx: CanvasRenderingContext2D,
    dt: number,
    view: { minX: number; maxX: number; minY: number; maxY: number },
  ) {
    this.moistureShown += ((this.showMoisture ? 1 : 0) - this.moistureShown) * damp(6, dt);
    const sim = this.sim;
    const n = sim.size;
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    // Buckets keep the number of fills tiny.
    const darkBuckets: Path2D[] = Array.from({ length: 5 }, () => new Path2D());
    const blueBuckets: Path2D[] = Array.from({ length: 5 }, () => new Path2D());
    let anyDark = false;
    let anyBlue = false;
    for (let gy = 0; gy < n; gy++)
      for (let gx = 0; gx < n; gx++) {
        const t = this.island.tiles[gy * n + gx]!;
        if (isWater(t.kind)) continue;
        const cx = isoX(gx, gy);
        const cy = isoY(gx, gy, t.level);
        if (
          cx < view.minX - hw ||
          cx > view.maxX + hw ||
          cy < view.minY - hh ||
          cy > view.maxY + hh
        )
          continue;
        const i = gy * n + gx;
        const extra = sim.moisture[i]! - sim.base[i]!;
        const add = (p: Path2D) => {
          p.moveTo(cx, cy - hh);
          p.lineTo(cx + hw, cy);
          p.lineTo(cx, cy + hh);
          p.lineTo(cx - hw, cy);
          p.closePath();
        };
        if (extra > 0.03) {
          add(darkBuckets[Math.min(4, Math.floor(extra * 8))]!);
          anyDark = true;
        }
        if (this.moistureShown > 0.01) {
          add(blueBuckets[Math.min(4, Math.floor(sim.moisture[i]! * 5))]!);
          anyBlue = true;
        }
      }
    if (anyDark)
      darkBuckets.forEach((p, k) => {
        ctx.fillStyle = `rgba(60,45,30,${(0.05 + k * 0.045).toFixed(3)})`;
        ctx.fill(p);
      });
    if (anyBlue)
      blueBuckets.forEach((p, k) => {
        ctx.fillStyle = `rgba(70,140,210,${((0.06 + k * 0.09) * this.moistureShown).toFixed(3)})`;
        ctx.fill(p);
      });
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
    if (hl.alpha < 0.01) return;

    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    const pulse = 1 + Math.sin(this.time * 3) * 0.03 * this.motion;
    const shake = Math.sin(hl.shake * 28) * hl.shake * 4 * this.motion;
    const r = Math.round(255);
    const g = Math.round(255 - 70 * hl.bad);
    const bl = Math.round(240 - 80 * hl.bad);
    ctx.save();
    ctx.translate(hl.x + shake, hl.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = `rgba(${r},${g},${bl},${(0.16 * hl.alpha).toFixed(3)})`;
    ctx.strokeStyle = `rgba(${r},${g},${bl},${(0.85 * hl.alpha).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -hh);
    ctx.lineTo(hw, 0);
    ctx.lineTo(0, hh);
    ctx.lineTo(-hw, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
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
