import type { Happening } from '../sim/events/director';
import type { Sim } from '../sim/sim';
import { isWater, tileAt } from '../world/island';
import { isoX, isoY } from './iso';
import { hsl } from './palette';

/**
 * How events look. Each one is drawn from its anchor point and its own
 * progress (0 → 1), with soft fades at both ends. Glowing things are
 * drawn in a second pass, after the light of the hour.
 */

type Ctx = CanvasRenderingContext2D;

interface Frame {
  /** Anchor in world pixels. */
  x: number;
  y: number;
  /** Progress 0..1 and seconds since start. */
  t: number;
  s: number;
  /** Fade envelope 0..1. */
  a: number;
  look: number;
  subject: string;
  motion: number;
  /** For anything that wants a stable random per event. */
  seed: number;
}

const rnd = (seed: number, i: number) => {
  const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export class HappeningLayer {
  /** World positions of current events, for the edge indicators. */
  spots: { x: number; y: number; rarity: string; kind: string }[] = [];

  private frame(e: Happening, sim: Sim, tick: number, motion: number): Frame {
    const t = tileAt(sim.island, e.gx, e.gy);
    const level = t && !isWater(t.kind) ? t.level : 0;
    const dur = e.end - e.start;
    const p = Math.min(1, Math.max(0, (tick - e.start) / dur));
    const edge = Math.min(1, p / 0.12, (1 - p) / 0.12);
    return {
      x: isoX(e.gx, e.gy),
      y: isoY(e.gx, e.gy, level),
      t: p,
      s: (tick - e.start) / 20,
      a: Math.max(0, edge * edge * (3 - 2 * edge)),
      look: e.look,
      subject: e.subject,
      motion,
      seed: e.id,
    };
  }

  /** Things that live in daylight colours (before the night tint). */
  draw(ctx: Ctx, sim: Sim, tick: number, motion: number) {
    this.spots = [];
    for (const e of sim.director.active) {
      const f = this.frame(e, sim, tick, motion);
      this.spots.push({
        x: f.x,
        y: f.y - (SKY.has(e.kind) ? 160 : 10),
        rarity: e.rarity,
        kind: e.kind,
      });
      const draw = WORLD[e.kind];
      if (!draw || f.a <= 0) continue;
      ctx.save();
      ctx.globalAlpha = f.a;
      draw(ctx, f);
      ctx.restore();
    }
  }

  /** Things that glow: drawn additively after the light of the hour. */
  drawGlow(ctx: Ctx, sim: Sim, tick: number, motion: number) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of sim.director.active) {
      const draw = GLOW[e.kind];
      if (!draw) continue;
      const f = this.frame(e, sim, tick, motion);
      if (f.a <= 0) continue;
      ctx.globalAlpha = f.a;
      draw(ctx, f);
    }
    ctx.restore();
  }
}

const SKY = new Set([
  'birds',
  'balloon',
  'rainbow',
  'stars',
  'aurora',
  'whale',
  'seeds',
  'petals',
  'solstice',
  'firstSnow',
]);

// ---------- daylight drawings ----------

const WORLD: Record<string, (ctx: Ctx, f: Frame) => void> = {
  birds(ctx, f) {
    const n = 7 + f.look * 2;
    const cx = f.x - 520 + f.t * 1040;
    const cy = f.y - 170 - f.t * 50;
    ctx.strokeStyle = f.subject.includes('gabbiani')
      ? 'rgba(250,250,250,0.95)'
      : 'rgba(45,52,60,0.85)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      // A V formation, or a loose cloud for other variants.
      const row = Math.ceil(i / 2);
      const side = i % 2 ? 1 : -1;
      const ox = f.look === 0 ? -row * 14 : (rnd(f.seed, i) - 0.5) * 120;
      const oy = f.look === 0 ? side * row * 8 : (rnd(f.seed, i + 50) - 0.5) * 50;
      const x = cx + ox;
      const y = cy + oy + Math.sin(f.s * 1.3 + i) * 3;
      const flap = Math.sin(f.s * 9 * f.motion + i) * 3;
      ctx.beginPath();
      ctx.moveTo(x - 5, y - flap);
      ctx.quadraticCurveTo(x - 2, y - 2, x, y);
      ctx.quadraticCurveTo(x + 2, y - 2, x + 5, y - flap);
      ctx.stroke();
    }
  },
  butterflies(ctx, f) {
    const hues = [52, 205, 40, 30, 15];
    const hue = hues[f.look % hues.length]!;
    for (let i = 0; i < 5; i++) {
      const a = f.s * (0.6 + rnd(f.seed, i) * 0.5) + i * 1.3;
      const x = f.x + Math.sin(a) * (16 + i * 4) + Math.sin(a * 2.3) * 5;
      const y = f.y - 12 - i * 2 + Math.cos(a * 1.7) * 7;
      const w = Math.abs(Math.sin(f.s * 14 * f.motion + i)) * 3 + 0.6;
      ctx.fillStyle = hsl(hue + i * 6, 75, 72);
      ctx.beginPath();
      ctx.ellipse(x - w * 0.6, y, w, 2.2, -0.4, 0, Math.PI * 2);
      ctx.ellipse(x + w * 0.6, y, w, 2.2, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  fish(ctx, f) {
    for (let i = 0; i < 3; i++) {
      const cycle = (f.s * 0.8 + i * 0.37) % 1.4;
      if (cycle > 1) continue;
      const x = f.x + (rnd(f.seed, i) - 0.5) * 50 + cycle * 18;
      const h = Math.sin(cycle * Math.PI) * 16;
      ctx.fillStyle = 'rgba(220,232,240,0.95)';
      ctx.beginPath();
      ctx.ellipse(x, f.y - h, 3.4, 1.4, cycle * 2 - 1, 0, Math.PI * 2);
      ctx.fill();
      if (cycle < 0.15 || cycle > 0.85) {
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath();
        ctx.ellipse(x, f.y + 1, 6, 2.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  },
  boat(ctx, f) {
    const x = f.x - 180 + f.t * 360;
    const y = f.y + 30 + f.t * 40 + Math.sin(f.s * 1.4) * 1.5;
    const red = f.subject.includes('rossa');
    ctx.fillStyle = 'rgba(20,50,70,0.15)';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, 18, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hsl(24, 40, 44);
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 3);
    ctx.lineTo(x + 14, y - 3);
    ctx.lineTo(x + 9, y + 3);
    ctx.lineTo(x - 9, y + 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = hsl(24, 30, 30);
    ctx.beginPath();
    ctx.moveTo(x, y - 3);
    ctx.lineTo(x, y - 30);
    ctx.stroke();
    ctx.fillStyle = red ? hsl(8, 65, 60) : 'rgba(252,250,244,0.96)';
    ctx.beginPath();
    ctx.moveTo(x + 1, y - 29);
    ctx.quadraticCurveTo(x + 14, y - 16, x + 12, y - 6);
    ctx.lineTo(x + 1, y - 6);
    ctx.closePath();
    ctx.fill();
    if (f.subject.includes('due alberi')) {
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 3);
      ctx.lineTo(x - 7, y - 22);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 21);
      ctx.quadraticCurveTo(x + 2, y - 12, x, y - 6);
      ctx.lineTo(x - 6, y - 6);
      ctx.closePath();
      ctx.fill();
    }
  },
  balloon(ctx, f) {
    const x = f.x - 260 + f.t * 520;
    const y = f.y - 210 - f.t * 50 + Math.sin(f.s * 0.6) * 6;
    const colours = [
      [8, 200],
      [45, 0],
      [20, 40],
      [200, 190],
    ][f.look]!;
    ctx.fillStyle = 'rgba(20,40,60,0.12)';
    ctx.beginPath();
    ctx.ellipse(x + 40, f.y + 20, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, 22, 26, 0, 0, Math.PI * 2);
    ctx.clip();
    for (let k = -3; k <= 3; k++) {
      ctx.fillStyle = hsl(colours[(k + 3) % 2]!, 60, k % 2 ? 66 : 82);
      ctx.fillRect(x + k * 7 - 3.5, y - 30, 7, 60);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(60,40,20,0.7)';
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 22);
    ctx.lineTo(x - 4, y + 36);
    ctx.moveTo(x + 10, y + 22);
    ctx.lineTo(x + 4, y + 36);
    ctx.stroke();
    ctx.fillStyle = hsl(28, 40, 40);
    ctx.fillRect(x - 5, y + 35, 10, 6);
  },
  rainbow(ctx, f) {
    const cols = [0, 30, 55, 120, 200, 260];
    const r0 = 520;
    for (let pass = 0; pass < (f.subject.includes('doppio') ? 2 : 1); pass++) {
      const r = r0 + pass * 70;
      cols.forEach((h, i) => {
        ctx.strokeStyle = hsl(h, 80, 70, pass ? 0.12 : 0.24);
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y + 60, r - i * 9, (r - i * 9) * 0.62, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
      });
    }
  },
  dolphins(ctx, f) {
    for (let i = 0; i < 3; i++) {
      const cycle = (f.s * 0.55 + i * 0.3) % 1.6;
      if (cycle > 1) continue;
      const x = f.x - 60 + i * 26 + cycle * 50;
      const y = f.y + 20 - Math.sin(cycle * Math.PI) * 20;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-Math.cos(cycle * Math.PI) * 0.8);
      ctx.fillStyle = hsl(210, 15, 55);
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-1, -2);
      ctx.lineTo(2, -6);
      ctx.lineTo(3, -2);
      ctx.fill();
      ctx.restore();
    }
  },
  petals(ctx, f) {
    const hue = f.subject.includes('glicine') ? 270 : f.subject.includes('bianchi') ? 40 : 345;
    for (let i = 0; i < 50; i++) {
      const life = (f.s * 0.12 + rnd(f.seed, i)) % 1;
      const x = f.x - 400 + rnd(f.seed, i + 99) * 800 + life * 160 + Math.sin(f.s + i) * 12;
      const y = f.y - 320 + life * 380;
      ctx.fillStyle = hsl(hue, 70, i % 3 ? 88 : 80);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(f.s * 2 + i);
      ctx.beginPath();
      ctx.ellipse(0, 0, 3, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  },
  whale(ctx, f) {
    const x = f.x - 420 + f.t * 840;
    const y = f.y - 250 + Math.sin(f.s * 0.5) * 10;
    const body = (bx: number, by: number, s: number) => {
      ctx.fillStyle = 'rgba(250,252,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(bx, by, 70 * s, 26 * s, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx - 64 * s, by);
      ctx.quadraticCurveTo(
        bx - 95 * s,
        by - 6 * s + Math.sin(f.s * 1.2) * 6 * s,
        bx - 104 * s,
        by - 26 * s,
      );
      ctx.quadraticCurveTo(bx - 88 * s, by - 4 * s, bx - 100 * s, by + 14 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(200,215,230,0.7)';
      ctx.beginPath();
      ctx.ellipse(bx + 10 * s, by + 12 * s, 48 * s, 9 * s, -0.05, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = 'rgba(70,90,110,0.7)';
      ctx.beginPath();
      ctx.arc(bx + 44 * s, by - 4 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.fill();
    };
    body(x, y, 1.5);
    if (f.subject.includes('piccolo')) body(x - 60, y + 70, 0.65);
  },
  seeds(ctx, f) {
    for (let i = 0; i < 16; i++) {
      const life = (f.t * 1.6 + rnd(f.seed, i)) % 1;
      const ang = life * 6 + i;
      const r = (1 - life) * 260;
      const x = f.x + Math.cos(ang) * r;
      const y = f.y - 60 + Math.sin(ang) * r * 0.5 - (1 - life) * 80;
      ctx.fillStyle = hsl(44, 80, 62);
      ctx.beginPath();
      ctx.ellipse(x, y, 2.2, 3, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  tree(ctx, f) {
    const grow = Math.min(1, f.s / 6);
    const h = 90 * grow;
    ctx.fillStyle = 'rgba(30,40,20,0.2)';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y + 2, 30 * grow, 12 * grow, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hsl(40, 40, 70);
    ctx.fillRect(f.x - 3 * grow, f.y - h, 6 * grow, h);
    const gold = f.subject.includes('argento') ? [210, 20, 88] : [46, 80, 70];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      ctx.fillStyle = hsl(gold[0]!, gold[1]!, gold[2]! + (i % 3) * 4, 0.9);
      ctx.beginPath();
      ctx.arc(
        f.x + Math.cos(a) * 22 * grow,
        f.y - h - 10 * grow + Math.sin(a) * 14 * grow,
        14 * grow,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  },
  bloom(ctx, f) {
    for (let i = 0; i < 24; i++) {
      const pop = Math.min(1, Math.max(0, (f.s - i * 0.6) / 0.8));
      if (pop <= 0) continue;
      const x = f.x + (rnd(f.seed, i) - 0.5) * 120;
      const y = f.y + (rnd(f.seed, i + 40) - 0.5) * 60;
      ctx.fillStyle = hsl([350, 45, 290, 15, 200][i % 5]!, 75, 75);
      ctx.beginPath();
      ctx.arc(x, y - 3, 2.6 * pop, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  harvest(ctx, f) {
    // Garlands of small flags swaying between poles.
    for (let g = 0; g < 3; g++) {
      const x0 = f.x - 60 + g * 40;
      const y0 = f.y - 24 + g * 10;
      ctx.strokeStyle = 'rgba(80,60,40,0.7)';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + 20, y0 + 8, x0 + 40, y0);
      ctx.stroke();
      for (let k = 1; k < 6; k++) {
        const px = x0 + k * 6.6;
        const py = y0 + Math.sin((k / 6) * Math.PI) * 6 + Math.sin(f.s * 3 + k) * 0.8;
        ctx.fillStyle = hsl([8, 45, 120, 200, 290][(k + g) % 5]!, 70, 62);
        ctx.beginPath();
        ctx.moveTo(px - 2, py);
        ctx.lineTo(px + 2, py);
        ctx.lineTo(px, py + 5);
        ctx.fill();
      }
    }
  },
};

// ---------- glowing drawings ----------

const GLOW: Record<string, (ctx: Ctx, f: Frame) => void> = {
  stars(ctx, f) {
    for (let i = 0; i < 6; i++) {
      const cycle = (f.s * 0.35 + rnd(f.seed, i)) % 1;
      if (cycle > 0.35) continue;
      const k = cycle / 0.35;
      const x0 = f.x - 500 + rnd(f.seed, i + 7) * 900;
      const y0 = f.y - 480 + rnd(f.seed, i + 9) * 160;
      const x = x0 + k * 160;
      const y = y0 + k * 70;
      const g = ctx.createLinearGradient(x - 60, y - 26, x, y);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(1, `rgba(255,250,220,${(0.9 * Math.sin(k * Math.PI)).toFixed(3)})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 60, y - 26);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  },
  aurora(ctx, f) {
    const hue = f.subject.includes('viola') ? 280 : f.subject.includes('rosata') ? 330 : 140;
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const x = f.x - 600 + u * 1200;
        const y = f.y - 300 + band * 30 + Math.sin(u * 7 + f.s * 0.4 * f.motion + band) * 34;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = hsl(hue + band * 18, 85, 62, 0.26);
      ctx.lineWidth = 46 - band * 10;
      ctx.stroke();
    }
  },
  lanterns(ctx, f) {
    for (let i = 0; i < 8; i++) {
      const u = ((f.s * 0.05 + i / 8) % 1) - 0.5;
      const x = f.x + u * 140;
      const y = f.y - 18 + u * 50 + Math.sin(f.s * 2 + i) * 1.5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 12);
      const hue = f.subject.includes('azzurre') ? 200 : 38;
      g.addColorStop(0, hsl(hue, 90, 75, 0.9));
      g.addColorStop(1, hsl(hue, 90, 60, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - 12, y - 12, 24, 24);
    }
  },
  tree(ctx, f) {
    const grow = Math.min(1, f.s / 6);
    const g = ctx.createRadialGradient(f.x, f.y - 100 * grow, 0, f.x, f.y - 100 * grow, 120);
    g.addColorStop(0, 'rgba(255,230,150,0.45)');
    g.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(f.x - 120, f.y - 220, 240, 240);
    for (let i = 0; i < 12; i++) {
      const a = f.s * 0.6 + i;
      ctx.fillStyle = 'rgba(255,240,170,0.8)';
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 40, f.y - 80 + Math.sin(a * 1.3) * 40, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  firstSnow(ctx, f) {
    for (let i = 0; i < 30; i++) {
      const tw = Math.max(0, Math.sin(f.s * 2 + i * 1.7));
      ctx.fillStyle = `rgba(255,255,255,${(0.6 * tw).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(
        f.x + (rnd(f.seed, i) - 0.5) * 600,
        f.y + (rnd(f.seed, i + 3) - 0.5) * 300,
        1.4,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  },
  solstice(ctx, f) {
    const g = ctx.createRadialGradient(f.x, f.y - 200, 0, f.x, f.y - 200, 600);
    g.addColorStop(0, 'rgba(255,214,140,0.22)');
    g.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(f.x - 600, f.y - 800, 1200, 1200);
  },
  fireworks: bursts,
  harvest: bursts,
};

function bursts(ctx: Ctx, f: Frame) {
  for (let b = 0; b < 4; b++) {
    const cycle = (f.s * 0.45 + rnd(f.seed, b)) % 1.5;
    if (cycle > 1) continue;
    const x = f.x + (rnd(f.seed, b + 10) - 0.5) * 240;
    const y = f.y - 140 - rnd(f.seed, b + 20) * 80 + cycle * 20;
    const r = 8 + cycle * 46;
    const hue = [44, 8, 200, 320][b]!;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      ctx.fillStyle = hsl(hue, 90, 70, Math.max(0, 1 - cycle) * 0.9);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r + cycle * cycle * 18, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
