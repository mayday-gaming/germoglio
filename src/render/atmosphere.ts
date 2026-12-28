import type { Clock, Season } from '../sim/clock';
import type { Light } from './plants';
import { LEAF_HUE } from './palette';

/** Everything the sky does: light, tint, weather particles, fireflies. */
export interface AtmosState {
  /** 0 day … 1 deep night. */
  night: number;
  /** Warm light at dawn and dusk. */
  golden: number;
  /** Grey veil from clouds, rain or snow. */
  overcast: number;
  rain: number;
  snowfall: number;
  breeze: number;
  /** Snow lying on the ground and roofs. */
  snow: number;
  gust: number;
  leafHue: number;
  season: Season;
}

interface Drop {
  x: number;
  y: number;
  v: number;
  len: number;
  phase: number;
  hue: number;
  spin: number;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Pre-rendered soft glows: drawing a cached image is far cheaper than a gradient per light. */
const glowCache = new Map<string, HTMLCanvasElement>();
function glowSprite(hue: number, sat: number, light: number): HTMLCanvasElement {
  const key = `${hue}|${sat}|${light}`;
  let c = glowCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `hsla(${hue}, ${sat}%, ${light}%, 1)`);
    grad.addColorStop(0.4, `hsla(${hue}, ${sat}%, ${light - 15}%, 0.35)`);
    grad.addColorStop(1, `hsla(${hue}, ${sat}%, ${light - 20}%, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glowCache.set(key, c);
  }
  return c;
}

export class Atmosphere {
  private rain: Drop[] = [];
  private flakes: Drop[] = [];
  private leaves: Drop[] = [];
  private leafSeason: Season | '' = '';
  private state: AtmosState | null = null;

  compute(clock: Clock, gust: number): AtmosState {
    const w = clock.weather;
    const k = w.intensity;
    const rain = w.kind === 'rain' ? k : 0;
    const snowfall = w.kind === 'snow' ? k : 0;
    const breeze = w.kind === 'breeze' ? k : 0;
    const overcast = w.kind === 'cloudy' ? k * 0.6 : rain * 0.9 + snowfall * 0.5;
    const d = clock.daylight;
    // Snow settles through winter and melts at its edges.
    const lying =
      clock.season === 'winter'
        ? smooth(0, 0.12, clock.seasonT) * (1 - smooth(0.88, 1, clock.seasonT))
        : 0;
    const target: AtmosState = {
      night: 1 - d,
      golden: 4 * d * (1 - d),
      overcast,
      rain,
      snowfall,
      breeze,
      snow: Math.min(1, lying * 0.8 + snowfall * 0.5),
      gust: Math.min(1, gust + 0.45 * breeze + 0.3 * rain),
      leafHue: LEAF_HUE[clock.season],
      season: clock.season,
    };
    // Ease everything a little so tick-sized steps never show.
    if (this.state) {
      const s = this.state;
      const e = (a: number, b: number) => a + (b - a) * 0.08;
      target.night = e(s.night, target.night);
      target.golden = e(s.golden, target.golden);
      target.overcast = e(s.overcast, target.overcast);
      target.snow = e(s.snow, target.snow);
      target.leafHue = e(s.leafHue, target.leafHue);
    }
    this.state = target;
    return target;
  }

  /** Multiply pass over the whole screen: night blue, golden hours, grey skies. */
  tint(ctx: CanvasRenderingContext2D, W: number, H: number, a: AtmosState) {
    const mix = (c: number[], k: number) => c.map((v) => 255 - (255 - v) * k);
    // The colour of the hour, stronger toward the sky (top) than the near shore (bottom).
    const at = (k: number, warm: number[], cool: number[]) => {
      const layers = [
        mix(cool, a.night * 0.62 * k),
        mix(warm, a.golden * 0.45 * k),
        mix([176, 186, 198], a.overcast * 0.45),
      ];
      return [0, 1, 2].map((i) => Math.round(layers.reduce((acc, l) => (acc * l[i]!) / 255, 255)));
    };
    const top = at(1.2, [255, 165, 130], [44, 62, 150]);
    const bottom = at(0.95, [240, 175, 195], [70, 84, 165]);
    if (top.every((v) => v >= 254) && bottom.every((v) => v >= 254)) return;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgb(${top.join(',')})`);
    g.addColorStop(1, `rgb(${bottom.join(',')})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  /**
   * Light itself: a soft sun bloom by day, a low golden glow with long rays
   * at dawn and dusk, a cool moon sheen at night. Screen space, added on top.
   */
  bloom(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    a: AtmosState,
    time: number,
    motion: number,
  ) {
    const clear = 1 - a.overcast * 0.8;
    const day = (1 - a.night) * clear;
    const R = Math.max(W, H);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    if (day > 0.02) {
      const g = ctx.createRadialGradient(W * 0.12, -H * 0.15, 0, W * 0.12, -H * 0.15, R * 0.95);
      g.addColorStop(0, `rgba(255,246,220,${(0.24 * day).toFixed(3)})`);
      g.addColorStop(0.5, `rgba(255,240,210,${(0.06 * day).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,240,210,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    const gold = a.golden * clear;
    if (gold > 0.02) {
      const sx = W * 0.92;
      const sy = H * 0.02;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 0.9);
      g.addColorStop(0, `rgba(255,190,120,${(0.3 * gold).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(255,150,110,${(0.14 * gold).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,140,100,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // Long soft rays fanning from the low sun.
      ctx.translate(sx, sy);
      for (let i = 0; i < 7; i++) {
        const ang = Math.PI * 0.55 + i * 0.12 + Math.sin(time * 0.05 * motion + i * 1.7) * 0.03;
        const a2 = (0.03 + 0.025 * Math.sin(time * 0.2 * motion + i * 2.3)) * gold;
        ctx.save();
        ctx.rotate(ang);
        const rg = ctx.createLinearGradient(0, 0, R * 1.2, 0);
        rg.addColorStop(0, `rgba(255,215,160,${a2.toFixed(3)})`);
        rg.addColorStop(1, 'rgba(255,215,160,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(R * 1.2, -R * 0.05);
        ctx.lineTo(R * 1.2, R * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (a.night > 0.3 && clear > 0.3) {
      const g = ctx.createRadialGradient(W * 0.85, H * 0.05, 0, W * 0.85, H * 0.05, R * 0.8);
      g.addColorStop(0, `rgba(170,190,255,${(0.16 * a.night * clear).toFixed(3)})`);
      g.addColorStop(1, 'rgba(170,190,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  /** Warm lights and fireflies, added on top of the night tint (world space). */
  lights(
    ctx: CanvasRenderingContext2D,
    lights: Light[],
    a: AtmosState,
    time: number,
    fireflies: { x: number; y: number; phase: number }[],
    motion: number,
  ) {
    if (a.night < 0.03) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const flicker = 0.92 + 0.08 * Math.sin(time * 7 + l.x * 0.3) * motion;
      ctx.globalAlpha = Math.min(1, l.a * a.night * flicker * 0.85);
      ctx.drawImage(glowSprite(l.hue, 90, 70), l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    if (a.season === 'summer' || a.season === 'spring') {
      const n = a.night * (1 - a.rain);
      const sprite = glowSprite(75, 100, 80);
      for (const f of fireflies) {
        const t = time * 0.6 + f.phase;
        const blink = Math.max(0, Math.sin(t * 2.3 + f.phase * 3));
        const alpha = blink * blink * n * 0.9;
        if (alpha < 0.02) continue;
        const x = f.x + Math.sin(t) * 10 * motion;
        const y = f.y + Math.cos(t * 1.3) * 5 * motion - 4;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, x - 6, y - 6, 12, 12);
      }
    }
    ctx.restore();
  }

  /** Rain, snow and blown leaves, in screen space (device pixels). */
  weather(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    dpr: number,
    dt: number,
    a: AtmosState,
    windX: number,
    motion: number,
  ) {
    const m = Math.max(0.3, motion);
    const fill = (arr: Drop[], want: number, make: (fresh: boolean) => Drop) => {
      while (arr.length < want) arr.push(make(true));
      if (arr.length > want) arr.length = Math.max(want, arr.length - 4); // thin out gently
    };
    // Rain: thin slanted streaks.
    fill(this.rain, Math.round(260 * a.rain), () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      v: (520 + Math.random() * 280) * dpr,
      len: (10 + Math.random() * 10) * dpr,
      phase: 0,
      hue: 0,
      spin: 0,
    }));
    if (this.rain.length) {
      const slant = windX * 0.04;
      ctx.strokeStyle = 'rgba(225,238,250,0.42)';
      ctx.lineWidth = dpr;
      ctx.beginPath();
      for (const d of this.rain) {
        d.y += d.v * dt * m;
        d.x += d.v * slant * dt * m;
        if (d.y > H) {
          d.y = -d.len;
          d.x = Math.random() * W;
        }
        if (d.x > W) d.x -= W;
        if (d.x < 0) d.x += W;
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + d.len * slant, d.y + d.len);
      }
      ctx.stroke();
    }
    // Snow: soft flakes swaying down.
    fill(this.flakes, Math.round(170 * a.snowfall), () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      v: (24 + Math.random() * 30) * dpr,
      len: (1.2 + Math.random() * 1.8) * dpr,
      phase: Math.random() * 10,
      hue: 0,
      spin: 0,
    }));
    if (this.flakes.length) {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      for (const f of this.flakes) {
        f.phase += dt;
        f.y += f.v * dt * m;
        f.x += (Math.sin(f.phase * 1.3) * 18 + windX * 0.6) * dpr * dt * m;
        if (f.y > H) {
          f.y = -4;
          f.x = Math.random() * W;
        }
        if (f.x > W) f.x -= W;
        if (f.x < 0) f.x += W;
        ctx.moveTo(f.x + f.len, f.y);
        ctx.arc(f.x, f.y, f.len, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    // Leaves: a few in autumn, many on breezy days.
    const autumn = a.season === 'autumn' ? 6 : 0;
    const hues =
      a.season === 'spring'
        ? [340, 350, 0, 330]
        : a.season === 'summer'
          ? [95, 105, 80, 115]
          : [18, 30, 42, 8];
    const amount = a.season === 'winter' ? 0 : Math.round(autumn + 28 * a.breeze);
    if (this.leafSeason !== a.season) {
      this.leaves.length = 0;
      this.leafSeason = a.season;
    }
    fill(this.leaves, amount, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      v: (20 + Math.random() * 30) * dpr,
      len: (3 + Math.random() * 2.5) * dpr,
      phase: Math.random() * 10,
      hue: hues[Math.floor(Math.random() * 4)]!,
      spin: (Math.random() - 0.5) * 4,
    }));
    for (const l of this.leaves) {
      l.phase += dt;
      l.x += (60 + windX * 3) * dpr * dt * m * 0.6;
      l.y += (l.v + Math.sin(l.phase * 2) * 20 * dpr) * dt * m;
      if (l.y > H + 10 || l.x > W + 10) {
        l.y = Math.random() * H * 0.6 - 20;
        l.x = -10;
      }
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.phase * l.spin);
      ctx.scale(1, Math.abs(Math.sin(l.phase * 3)) * 0.7 + 0.3);
      ctx.fillStyle =
        a.season === 'spring' ? `hsla(${l.hue}, 70%, 88%, 0.9)` : `hsla(${l.hue}, 65%, 55%, 0.9)`;
      ctx.beginPath();
      ctx.ellipse(0, 0, l.len, l.len * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
