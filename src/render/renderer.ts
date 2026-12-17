import { damp } from '../core/loop';
import { Camera } from '../input/camera';
import { isWater, tileAt, type Island } from '../world/island';
import { LivingWorld } from './fx';
import { isoX, isoY, TILE_H, TILE_W, toGrid } from './iso';
import { SEA_BOTTOM, SEA_TOP } from './palette';
import { renderTerrain, surfaceLevel, terrainBounds, type TerrainBounds } from './terrain';

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

interface Ripple {
  x: number;
  y: number;
  age: number;
}
interface Particle {
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
}

export interface Picked {
  gx: number;
  gy: number;
}

export class Renderer {
  readonly ctx: CanvasRenderingContext2D;
  readonly camera: Camera;
  private dpr = 1;
  private island!: Island;
  private bounds!: TerrainBounds;
  private cache!: HTMLCanvasElement;
  private cacheScale = 1;
  private living!: LivingWorld;
  private time = 0;

  /** 0 → 1 while the island emerges; drives fades on island change. */
  private reveal = 0;
  private fadingOut: (() => void) | null = null;
  private fadeOut = 0;

  // Selection highlight eases toward its target tile.
  private hl = { x: 0, y: 0, alpha: 0, targetAlpha: 0, tx: 0, ty: 0, linger: 0 };
  private ripples: Ripple[] = [];
  private particles: Particle[] = Array.from({ length: 96 }, () => ({
    alive: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    age: 0,
    life: 1,
    size: 1,
  }));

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

  /** Smoothly swap to a new island: fade the old one out, then let the new one emerge. */
  setIsland(island: Island, instant = false) {
    const apply = () => {
      this.island = island;
      this.bounds = terrainBounds(island);
      this.living = new LivingWorld(island);
      this.cacheScale = this.idealCacheScale(this.camera.targetZoom);
      this.cache = renderTerrain(island, this.cacheScale);
      this.reveal = 0;
      // Frame the land itself, not the whole grid.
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
      this.camera.x = count ? sx / count : 0;
      this.camera.y = count ? sy / count : 0;
      this.camera.vx = this.camera.vy = 0;
      // Gentle "arrival" zoom that fits the island on any screen.
      const fit = Math.min(
        this.camera.viewW / (maxX - minX + TILE_W * 3),
        this.camera.viewH / (maxY - minY + TILE_H * 6),
      );
      const target = this.camera.clampZoom(Math.min(1.2, fit));
      this.camera.zoom = target * 0.82;
      this.camera.zoomTo(target);
      this.hl.alpha = this.hl.targetAlpha = 0;
      this.ripples = [];
    };
    if (instant || !this.island) apply();
    else {
      this.fadeOut = 0;
      this.fadingOut = apply;
    }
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

  private tileCenter(p: Picked) {
    const t = tileAt(this.island, p.gx, p.gy)!;
    return { x: isoX(p.gx, p.gy), y: isoY(p.gx, p.gy, surfaceLevel(t.level, isWater(t.kind))) };
  }

  hover(p: Picked | null) {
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
  }

  tap(p: Picked) {
    this.hover(p);
    this.hl.linger = 1.4;
    const c = this.tileCenter(p);
    this.ripples.push({ x: c.x, y: c.y, age: 0 });
    let spawned = 0;
    for (const q of this.particles) {
      if (q.alive) continue;
      const a = Math.random() * Math.PI * 2;
      const sp = 14 + Math.random() * 22;
      Object.assign(q, {
        alive: true,
        x: c.x + Math.cos(a) * 6,
        y: c.y + Math.sin(a) * 3,
        vx: Math.cos(a) * sp,
        vy: -18 - Math.random() * 26,
        age: 0,
        life: 0.9 + Math.random() * 0.7,
        size: 1 + Math.random() * 1.6,
      });
      if (++spawned >= 12) break;
    }
  }

  render(frameDt: number, time: number) {
    const dt = frameDt;
    this.time = time;
    if (frameDt > 0) this.fps += (1 / frameDt - this.fps) * 0.05;
    const cam = this.camera;

    // Island transitions.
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

    // Re-rasterise terrain when zoom settles at a noticeably different scale.
    if (cam.zoomStill > 0.25) {
      const ideal = this.idealCacheScale(cam.zoom);
      if (Math.abs(ideal / this.cacheScale - 1) > 0.18) {
        this.cacheScale = ideal;
        this.cache = renderTerrain(this.island, ideal);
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
    ctx.drawImage(
      this.cache,
      b.minX,
      b.minY + rise,
      this.cache.width / this.cacheScale,
      this.cache.height / this.cacheScale,
    );

    ctx.save();
    ctx.translate(0, rise);
    this.living.drawWater(ctx, time, view, m);
    this.living.drawLand(ctx, time, view, m);
    ctx.restore();
    ctx.globalAlpha = 1;

    this.drawInteraction(ctx, dt);
    ctx.globalAlpha = appear;
    this.living.drawClouds(ctx);
    ctx.globalAlpha = 1;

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
      ctx.fillRect(8 * this.dpr, H - 30 * this.dpr, 70 * this.dpr, 22 * this.dpr);
      ctx.fillStyle = '#fff';
      ctx.font = `${12 * this.dpr}px ui-monospace, monospace`;
      ctx.fillText(`${this.fps.toFixed(0)} fps`, 16 * this.dpr, H - 14 * this.dpr);
    }
  }

  private drawInteraction(ctx: CanvasRenderingContext2D, dt: number) {
    const hl = this.hl;
    if (hl.linger > 0) {
      hl.linger -= dt;
      if (hl.linger <= 0) hl.targetAlpha = 0;
    }
    const k = damp(18, dt);
    hl.x += (hl.tx - hl.x) * k;
    hl.y += (hl.ty - hl.y) * k;
    hl.alpha += (hl.targetAlpha - hl.alpha) * damp(10, dt);

    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    if (hl.alpha > 0.01) {
      const pulse = 1 + Math.sin(this.time * 3) * 0.03 * this.motion;
      ctx.save();
      ctx.translate(hl.x, hl.y);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = `rgba(255,255,240,${(0.16 * hl.alpha).toFixed(3)})`;
      ctx.strokeStyle = `rgba(255,255,245,${(0.85 * hl.alpha).toFixed(3)})`;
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

    // Ripples expand like a drop on still water.
    this.ripples = this.ripples.filter((r) => (r.age += dt) < 0.9);
    for (const r of this.ripples) {
      const t = r.age / 0.9;
      const e = easeOutCubic(t);
      ctx.strokeStyle = `rgba(255,255,255,${((1 - t) * 0.7).toFixed(3)})`;
      ctx.lineWidth = 1.8 * (1 - t) + 0.4;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 6 + e * hw * 1.1, 3 + e * hh * 1.1, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Light motes floating up.
    for (const p of this.particles) {
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-2.5 * dt);
      p.vy = p.vy * Math.exp(-1.8 * dt) - 4 * dt;
      const t = p.age / p.life;
      ctx.fillStyle = `rgba(255,250,215,${(Math.sin(t * Math.PI) * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - t * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
