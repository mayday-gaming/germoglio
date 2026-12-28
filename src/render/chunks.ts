import type { Season } from '../sim/clock';
import type { Sim } from '../sim/sim';
import { BIOMES } from '../world/biomes';
import { isWater } from '../world/island';
import { CHUNK, chunkKey, chunkRange, chunkXY, frontier, type World } from '../world/world';
import { LivingWorld } from './fx';
import { depth, isoX, isoY, TILE_H, TILE_W } from './iso';
import { rangeBounds, renderRange, type TerrainBounds } from './terrain';

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

type View = { minX: number; maxX: number; minY: number; maxY: number };

interface ChunkView {
  key: number;
  range: { x0: number; y0: number; x1: number; y1: number };
  bounds: TerrainBounds;
  living: LivingWorld;
  cache: HTMLCanvasElement | null;
  scale: number;
  season: Season;
  /** Previous painting while a new season fades in. */
  old: HTMLCanvasElement | null;
  fade: number;
  /** 0 → 1 while a newly found land rises from the fog. */
  appear: number;
}

const FOG_PUFFS = 14;
/** Fog banks are painted at a fraction of world resolution: they are soft anyway. */
const FOG_RES = 0.2;

/** Pre-rendered soft white puff for the fog banks. */
let puff: HTMLCanvasElement | null = null;
function puffSprite() {
  if (!puff) {
    puff = document.createElement('canvas');
    puff.width = puff.height = 128;
    const g = puff.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(248,250,252,0.95)');
    grad.addColorStop(0.55, 'rgba(240,244,248,0.55)');
    grad.addColorStop(1, 'rgba(236,242,248,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  return puff;
}

/**
 * Terrain, living details and fog, one chunk at a time. Only chunks in view
 * are drawn, and their paintings are refreshed lazily (one per frame).
 */
export class ChunkLayer {
  private views = new Map<number, ChunkView>();
  private world!: World;
  /** Fog banks that are clearing because their land just appeared. */
  private clearing = new Map<number, number>();

  reset(world: World) {
    this.world = world;
    this.views.clear();
    this.clearing.clear();
  }

  private make(key: number, appear: number): ChunkView {
    const [cx, cy] = chunkXY(key);
    const range = chunkRange(cx, cy);
    const biome = this.world.revealed.get(key) ?? 'home';
    return {
      key,
      range,
      bounds: rangeBounds(this.world, range),
      living: new LivingWorld(this.world, range, BIOMES[biome].birches),
      cache: null,
      scale: 1,
      season: 'spring',
      old: null,
      fade: 1,
      appear,
    };
  }

  /** The view turned: rebuild every chunk's picture and details in the new orientation. */
  rebuild() {
    for (const key of [...this.views.keys()]) this.views.set(key, this.make(key, 1));
    this.clearing.clear();
  }

  /** Make sure every revealed chunk has a view; new ones start hidden if `animate`. */
  sync(animate: boolean) {
    for (const key of this.world.revealed.keys())
      if (!this.views.has(key)) this.views.set(key, this.make(key, animate ? 0 : 1));
  }

  /** A land appeared: animate it, and refresh the chunk whose shore gained shallows. */
  revealed(changed: number[]) {
    const [first, ...others] = changed;
    if (first !== undefined) {
      this.views.set(first, this.make(first, 0));
      this.clearing.set(first, 0);
    }
    for (const k of others) {
      const v = this.views.get(k);
      if (!v) continue;
      const fresh = this.make(k, 1);
      fresh.old = v.cache;
      fresh.scale = v.scale;
      fresh.season = v.season;
      fresh.fade = 0;
      this.views.set(k, fresh);
    }
  }

  /** World-pixel box around all revealed land. */
  bounds() {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const v of this.views.values()) {
      minX = Math.min(minX, v.bounds.minX);
      minY = Math.min(minY, v.bounds.minY);
      maxX = Math.max(maxX, v.bounds.minX + v.bounds.width);
      maxY = Math.max(maxY, v.bounds.minY + v.bounds.height);
    }
    return { minX, minY, maxX, maxY };
  }

  /** Cache scale that keeps tiles crisp at this zoom without huge canvases. */
  idealScale(zoom: number, dpr: number) {
    const any = this.views.values().next().value as ChunkView | undefined;
    const w = any?.bounds.width ?? CHUNK * TILE_W;
    const h = any?.bounds.height ?? CHUNK * TILE_H;
    const limit = Math.min(3, 4096 / w, 4096 / h);
    return Math.max(0.5, Math.min(limit, zoom * dpr));
  }

  private visible(v: ChunkView, view: View) {
    const b = v.bounds;
    return !(
      b.minX > view.maxX ||
      b.minX + b.width < view.minX ||
      b.minY > view.maxY ||
      b.minY + b.height < view.minY
    );
  }

  private ordered() {
    return [...this.views.values()].sort((a, b) => {
      const [ax, ay] = chunkXY(a.key);
      const [bx, by] = chunkXY(b.key);
      const m = CHUNK / 2;
      return (
        depth(ax * CHUNK + m, ay * CHUNK + m) - depth(bx * CHUNK + m, by * CHUNK + m) || ax - bx
      );
    });
  }

  update(dt: number, time: number) {
    for (const v of this.views.values()) {
      v.living.update(dt, time);
      if (v.appear < 1) v.appear = Math.min(1, v.appear + dt / 2.6);
      if (v.fade < 1) {
        v.fade = Math.min(1, v.fade + dt / 5);
        if (v.fade >= 1) v.old = null;
      }
    }
    for (const [k, t] of this.clearing) {
      const n = t + dt / 3;
      if (n >= 1) this.clearing.delete(k);
      else this.clearing.set(k, n);
    }
  }

  /** Terrain paintings, repainting lazily for the season or a new zoom level. */
  drawTerrain(
    ctx: CanvasRenderingContext2D,
    view: View,
    rise: number,
    appear: number,
    season: Season,
    scale: number,
    zoomSettled: boolean,
  ) {
    let budget = 1;
    for (const v of this.ordered()) {
      if (!this.visible(v, view)) continue;
      if (!v.cache) {
        v.cache = renderRange(this.world, v.range, scale, season);
        v.scale = scale;
        v.season = season;
      } else if (budget > 0 && v.season !== season) {
        v.old = v.cache;
        v.fade = 0;
        v.cache = renderRange(this.world, v.range, v.scale, season);
        v.season = season;
        budget--;
      } else if (budget > 0 && zoomSettled && !v.old && Math.abs(scale / v.scale - 1) > 0.18) {
        v.cache = renderRange(this.world, v.range, scale, season);
        v.scale = scale;
        budget--;
      }
      const a = appear * easeOutCubic(v.appear);
      const r = rise + (1 - easeOutCubic(v.appear)) * 26;
      const b = v.bounds;
      const blit = (c: HTMLCanvasElement) =>
        ctx.drawImage(c, b.minX, b.minY + r, c.width / v.scale, c.height / v.scale);
      ctx.globalAlpha = a;
      if (v.old && v.old.width === v.cache.width) {
        blit(v.old);
        ctx.globalAlpha = a * easeInOutSine(v.fade);
      }
      blit(v.cache);
    }
    ctx.globalAlpha = 1;
  }

  /** Damp soil and the moisture wash, only for tiles in view. */
  drawMoisture(ctx: CanvasRenderingContext2D, view: View, sim: Sim, shown: number) {
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;
    const dark: Path2D[] = Array.from({ length: 5 }, () => new Path2D());
    const blue: Path2D[] = Array.from({ length: 5 }, () => new Path2D());
    let anyDark = false;
    let anyBlue = false;
    const n = sim.size;
    for (const v of this.views.values()) {
      if (!this.visible(v, view)) continue;
      const { x0, y0, x1, y1 } = v.range;
      for (let gy = y0; gy < y1; gy++)
        for (let gx = x0; gx < x1; gx++) {
          const i = gy * n + gx;
          const t = this.world.tiles[i]!;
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
          const add = (p: Path2D) => {
            p.moveTo(cx, cy - hh);
            p.lineTo(cx + hw, cy);
            p.lineTo(cx, cy + hh);
            p.lineTo(cx - hw, cy);
            p.closePath();
          };
          const extra = sim.moisture[i]! - sim.base[i]!;
          if (extra > 0.03) {
            add(dark[Math.min(4, Math.floor(extra * 8))]!);
            anyDark = true;
          }
          if (shown > 0.01) {
            add(blue[Math.min(4, Math.floor(sim.moisture[i]! * 5))]!);
            anyBlue = true;
          }
        }
    }
    if (anyDark)
      dark.forEach((p, k) => {
        ctx.fillStyle = `rgba(60,45,30,${(0.05 + k * 0.045).toFixed(3)})`;
        ctx.fill(p);
      });
    if (anyBlue)
      blue.forEach((p, k) => {
        ctx.fillStyle = `rgba(70,140,210,${((0.06 + k * 0.09) * shown).toFixed(3)})`;
        ctx.fill(p);
      });
  }

  drawWater(ctx: CanvasRenderingContext2D, time: number, view: View, motion: number) {
    for (const v of this.views.values()) {
      if (!this.visible(v, view)) continue;
      ctx.globalAlpha = easeOutCubic(v.appear);
      v.living.drawWater(ctx, time, view, motion);
    }
    ctx.globalAlpha = 1;
  }

  drawLand(
    ctx: CanvasRenderingContext2D,
    time: number,
    view: View,
    motion: number,
    occupied: (i: number) => boolean,
    season: Season,
  ) {
    for (const v of this.ordered()) {
      if (!this.visible(v, view)) continue;
      ctx.globalAlpha = easeOutCubic(v.appear);
      v.living.drawLand(ctx, time, view, motion, occupied, season);
    }
    ctx.globalAlpha = 1;
  }

  drawClouds(ctx: CanvasRenderingContext2D, view: View, density: number, time = 0) {
    for (const v of this.views.values())
      if (this.visible(v, view)) v.living.drawClouds(ctx, density, time);
  }

  fireflies() {
    return [...this.views.values()].flatMap((v) => v.living.fireflySpots(24));
  }

  /**
   * Fog banks over the unexplored lands next door. The one that will
   * appear next thins out as the village grows more alive.
   */
  drawFog(
    ctx: CanvasRenderingContext2D,
    view: View,
    time: number,
    motion: number,
    next: number | null,
    progress: number,
  ): View | null {
    let box: View | null = null;
    const banks: [number, number][] = [
      ...frontier(this.world).map(([x, y]) => [chunkKey(x, y), 1] as [number, number]),
    ];
    for (const [k, t] of this.clearing) banks.push([k, 1 - t]);
    for (const [key, strength] of banks) {
      const bank = this.fogBank(key);
      const [cx, cy] = chunkXY(key);
      const mid = (CHUNK - 1) / 2;
      const ox = isoX(cx * CHUNK + mid, cy * CHUNK + mid);
      const oy = isoY(cx * CHUNK + mid, cy * CHUNK + mid);
      const w = bank.width / FOG_RES;
      const h = bank.height / FOG_RES;
      if (
        ox + w / 2 < view.minX ||
        ox - w / 2 > view.maxX ||
        oy + h / 2 < view.minY ||
        oy - h / 2 > view.maxY
      )
        continue;
      let a = 0.75 * strength;
      if (key === next && !this.clearing.has(key)) a *= 1 - 0.6 * progress;
      // The whole bank breathes and drifts slowly; a clearing bank also spreads apart.
      const clearing = this.clearing.has(key) ? 1 - strength : 0;
      const grow = 1 + clearing * 0.35;
      const dx = Math.sin(time * 0.04 * motion + cx) * 40;
      const dy = Math.cos(time * 0.03 * motion + cy) * 14;
      ctx.globalAlpha = a * (0.88 + 0.12 * Math.sin(time * 0.1 + key));
      const x = ox - (w * grow) / 2 + dx;
      const y = oy - (h * grow) / 2 + dy;
      ctx.drawImage(bank, x, y, w * grow, h * grow);
      box = box
        ? {
            minX: Math.min(box.minX, x),
            minY: Math.min(box.minY, y),
            maxX: Math.max(box.maxX, x + w * grow),
            maxY: Math.max(box.maxY, y + h * grow),
          }
        : { minX: x, minY: y, maxX: x + w * grow, maxY: y + h * grow };
    }
    ctx.globalAlpha = 1;
    return box;
  }

  /** One low-resolution painting per fog bank: a single blit per frame instead of many puffs. */
  private fogBanks = new Map<number, HTMLCanvasElement>();
  private fogBank(key: number) {
    let c = this.fogBanks.get(key);
    if (c) return c;
    const [cx, cy] = chunkXY(key);
    const spanX = CHUNK * TILE_W * 0.42;
    const spanY = CHUNK * TILE_H * 0.42;
    const w = spanX * 3.2;
    const h = spanY * 3.6;
    c = document.createElement('canvas');
    c.width = Math.ceil(w * FOG_RES);
    c.height = Math.ceil(h * FOG_RES);
    const g = c.getContext('2d')!;
    g.scale(FOG_RES, FOG_RES);
    const sprite = puffSprite();
    for (let i = 0; i < FOG_PUFFS; i++) {
      const fx = Math.sin(i * 12.9898 + cx * 3.1) * 0.5;
      const fy = Math.sin(i * 78.233 + cy * 1.7) * 0.5;
      const r = 170 + ((i * 37) % 7) * 24;
      g.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(i * 1.3));
      g.drawImage(
        sprite,
        w / 2 + fx * spanX * 1.15 - r,
        h / 2 + fy * spanY * 1.15 - r * 0.6,
        r * 2,
        r * 1.2,
      );
    }
    this.fogBanks.set(key, c);
    return c;
  }

  /** Centre of a chunk's land, for the camera. */
  centerOf(key: number) {
    const [cx, cy] = chunkXY(key);
    const mid = (CHUNK - 1) / 2;
    return {
      x: isoX(cx * CHUNK + mid, cy * CHUNK + mid),
      y: isoY(cx * CHUNK + mid, cy * CHUNK + mid, 1),
    };
  }
}
