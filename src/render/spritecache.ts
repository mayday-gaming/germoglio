import type { Plant } from '../sim/sim';
import type { Form, FormCtx } from './forms';

/**
 * Most grown plants look the same from one frame to the next: a house, a
 * stone tower, a hive. Drawing their paths every frame is the main cost of
 * a big village, so their picture is kept in a small canvas and stamped.
 *
 * Whether a look is still is not guessed: the first time it is drawn twice,
 * at two different moments and winds. If the pictures match, it is cached;
 * if not (sails, sparkles, swaying leaves), it is always drawn live.
 */

const W = 168;
const H = 190;
/** Where the tile centre sits inside the sprite. */
const OX = W / 2;
const OY = H - 34;
const MAX = 500;

/** Forms that stretch over neighbouring tiles never go in the cache. */
const WIDE = new Set(['arch', 'bridge', 'pier', 'park', 'treehouse', 'chalet', 'marsh']);

interface Sprite {
  canvas: HTMLCanvasElement;
  scale: number;
}

export class SpriteCache {
  private sprites = new Map<string, Sprite>();
  private still = new Map<string, boolean>();
  private probeA = document.createElement('canvas');
  private probeB = document.createElement('canvas');
  /** Kept for tests and the fps overlay. */
  hits = 0;
  misses = 0;

  constructor() {
    for (const c of [this.probeA, this.probeB]) {
      c.width = W;
      c.height = H;
    }
  }

  clear() {
    this.sprites.clear();
  }

  /** Everything that changes the picture, except time and wind. */
  private look(p: Plant, f: FormCtx, filter: string) {
    return [
      p.kind,
      p.form ?? '',
      p.base ?? '',
      p.stage,
      f.variant,
      f.greenRoof ? 1 : 0,
      f.flowers ? 1 : 0,
      f.posts ? 1 : 0,
      f.season,
      f.leafHue,
      Math.round(f.snow * 4),
      Math.round(f.night * 8),
      Math.round(f.glow * 4),
      filter,
    ].join('|');
  }

  private render(c: HTMLCanvasElement, scale: number, form: Form, f: FormCtx, filter: string) {
    const ctx = c.getContext('2d', {
      willReadFrequently: c !== this.probeA && c !== this.probeB ? false : true,
    })!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(scale, 0, 0, scale, OX * scale, OY * scale);
    if (filter) ctx.filter = filter;
    form(ctx, f);
    ctx.filter = 'none';
  }

  private isStill(key: string, form: Form, f: FormCtx, filter: string) {
    const known = this.still.get(key);
    if (known !== undefined) return known;
    const saved = { time: f.time, sway: f.sway, gust: f.gust };
    Object.assign(f, { time: 0.37, sway: 0, gust: 0.5 });
    this.render(this.probeA, 1, form, f, filter);
    Object.assign(f, { time: 2.91, sway: 0.8, gust: 0.9 });
    this.render(this.probeB, 1, form, f, filter);
    Object.assign(f, saved);
    const a = this.probeA.getContext('2d')!.getImageData(0, 0, W, H).data;
    const b = this.probeB.getContext('2d')!.getImageData(0, 0, W, H).data;
    let same = true;
    for (let i = 0; i < a.length; i += 4)
      if (Math.abs(a[i + 3]! - b[i + 3]!) > 6 || Math.abs(a[i]! - b[i]!) > 6) {
        same = false;
        break;
      }
    // Something drawn right at the edge would be clipped: keep it live.
    if (same) {
      for (let x = 0; x < W && same; x++) if (a[(x + 0) * 4 + 3]! > 0) same = false;
      for (let y = 0; y < H && same; y++)
        if (a[y * W * 4 + 3]! > 0 || a[(y * W + W - 1) * 4 + 3]! > 0) same = false;
    }
    this.still.set(key, same);
    return same;
  }

  /**
   * Stamp a cached picture of the plant at the origin of the current
   * transform. Returns false when the plant must be drawn live.
   */
  draw(ctx: CanvasRenderingContext2D, p: Plant, form: Form, f: FormCtx, filter: string): boolean {
    if (p.form && WIDE.has(p.form)) return false;
    const m = ctx.getTransform();
    const s = Math.hypot(m.a, m.b);
    if (s <= 0) return false;
    // Resolution in steps of half an octave, so zooming reuses sprites.
    const scale = Math.min(4, 2 ** (Math.ceil(Math.log2(s) * 2) / 2));
    const look = this.look(p, f, filter);
    if (!this.isStill(look, form, f, filter)) return false;
    const key = `${look}@${scale}`;
    let sp = this.sprites.get(key);
    if (!sp) {
      if (this.sprites.size > MAX) this.sprites.clear();
      const c = document.createElement('canvas');
      c.width = Math.ceil(W * scale);
      c.height = Math.ceil(H * scale);
      this.render(c, scale, form, f, filter);
      sp = { canvas: c, scale };
      this.sprites.set(key, sp);
      this.misses++;
    } else this.hits++;
    ctx.drawImage(sp.canvas, -OX, -OY, W, H);
    return true;
  }
}
