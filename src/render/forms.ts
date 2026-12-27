import type { Season } from '../sim/clock';
import type { SeedKind } from '../sim/data/seeds';
import { hsl } from './palette';
import { box, circle, ellipse, faceRect, P, patch, pyramid, type Hsl } from './shapes';

/** Everything a form needs to draw itself, around the tile centre (0, 0). */
export interface FormCtx {
  variant: number;
  time: number;
  /** Wind sway in [-1, 1], already scaled by motion preferences. */
  sway: number;
  motion: number;
  /** True at night-ish moments for lights; M4 drives this, for now lanterns always glow softly. */
  glow: number;
  /** Wind gust strength in [0, 1] (windmill sails). */
  gust: number;
  /** Combination flags. */
  greenRoof: boolean;
  flowers: boolean;
  /** Stone with walls attached draws just a post: the walls do the rest. */
  posts: boolean;
  /** Orientation for bridges and piers, in grid steps. */
  dir: [number, number];
  /** Pixels between the tile surface and a bridge deck. */
  lift: number;
  /** Foliage hue for the current season. */
  leafHue: number;
  /** 0..1 snow on roofs and bushes (winter). */
  snow: number;
  /** 0..1 how dark it is: lamps and windows light up. */
  night: number;
  season: Season;
}

export const defaultFormCtx = (): FormCtx => ({
  variant: 0,
  time: 0,
  sway: 0,
  motion: 1,
  glow: 1,
  gust: 0.5,
  greenRoof: false,
  flowers: false,
  posts: false,
  dir: [1, 0],
  lift: 0,
  leafHue: 104,
  snow: 0,
  night: 0,
  season: 'spring',
});

export type Form = (ctx: CanvasRenderingContext2D, f: FormCtx) => void;

export const STONE: Hsl = [34, 12, 74];
export const STONE_DARK: Hsl = [30, 10, 62];
export const PLASTER: Hsl = [38, 40, 86];
export const TIMBER: Hsl = [24, 34, 52];
const GREEN_ROOF: Hsl = [100, 34, 50];
export const ROOFS: Hsl[] = [
  [10, 52, 60],
  [200, 22, 52],
  [32, 46, 58],
  [350, 34, 56],
];
export const WATER: Hsl = [196, 52, 70];
const GLASS = (a: number) => hsl(186, 60, 86, a);

/** Seedling: a small bulb tinted by the seed, with two leaves swaying. */
function sprout(hue: number): Form {
  return (ctx, f) => {
    ellipse(ctx, 0, 0.5, 6, 3, hsl(30, 25, 45, 0.35));
    circle(ctx, 0, -2, 3.4, hsl(hue, 45, 62));
    circle(ctx, -1, -3, 1.2, hsl(hue, 50, 80));
    const s = f.sway * 2.2;
    ctx.strokeStyle = hsl(105, 40, 40);
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.quadraticCurveTo(s * 0.5, -8, s, -11);
    ctx.stroke();
    ctx.fillStyle = hsl(100, 48, 58);
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s + dir * 3.2, -11.5 - dir * 0.6, 3.6, 1.7, dir * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  };
}

const crenels = (ctx: CanvasRenderingContext2D, e: number, z: number, c: Hsl) => {
  const m = e * 0.32;
  for (const [u, v] of [
    [-e + m, -e + m],
    [e - m, -e + m],
    [-e + m, e - m],
    [e - m, e - m],
  ] as const)
    box(ctx, m, m, 4, c, { ou: u, ov: v, z0: z });
};

const stone: Form[] = [
  sprout(30),
  // Pillar
  (ctx) => {
    ellipse(ctx, 0, 1, 10, 5, 'rgba(40,40,40,0.12)');
    box(ctx, 0.11, 0.11, 20, STONE);
    box(ctx, 0.15, 0.15, 3, STONE_DARK, { z0: 20 });
  },
  // Little wall with a pillar (or just a post when real walls are attached)
  (ctx, f) => {
    if (f.posts) {
      ellipse(ctx, 0, 1, 10, 5, 'rgba(40,40,40,0.12)');
      box(ctx, 0.14, 0.14, 17, STONE_DARK);
      box(ctx, 0.17, 0.17, 3, STONE, { z0: 17 });
      return;
    }
    const along = f.variant % 2 === 0;
    const [eu, ev] = along ? [0.42, 0.1] : [0.1, 0.42];
    ellipse(ctx, 0, 2, 22, 9, 'rgba(40,40,40,0.1)');
    box(ctx, eu, ev, 11, STONE);
    for (let k = -1; k <= 1; k++) {
      const o = k * 0.3;
      box(ctx, along ? 0.06 : 0.1, along ? 0.1 : 0.06, 3, STONE_DARK, {
        ou: along ? o : 0,
        ov: along ? 0 : o,
        z0: 11,
      });
    }
    box(ctx, 0.13, 0.13, 17, STONE_DARK, { ou: along ? -0.4 : 0, ov: along ? 0 : -0.4 });
  },
  // Turret
  (ctx, f) => {
    ellipse(ctx, 0, 3, 20, 10, 'rgba(40,40,40,0.12)');
    box(ctx, 0.26, 0.26, 34, STONE);
    faceRect(ctx, 'L', 0.26, 0.26, 0.38, 0.62, 0, 9, hsl(24, 30, 32));
    faceRect(ctx, 'R', 0.26, 0.26, 0.42, 0.58, 20, 27, hsl(210, 30, 28));
    faceRect(ctx, 'L', 0.26, 0.26, 0.45, 0.55, 22, 28, hsl(210, 30, 28));
    box(ctx, 0.3, 0.3, 4, STONE_DARK, { z0: 34 });
    if (f.variant >= 2) pyramid(ctx, 0.3, 0.3, 38, 20, ROOFS[f.variant % ROOFS.length]!);
    else crenels(ctx, 0.3, 38, STONE_DARK);
  },
];

const chimneySmoke = (ctx: CanvasRenderingContext2D, x: number, y: number, f: FormCtx) => {
  for (let i = 0; i < 4; i++) {
    const t = (f.time * 0.35 + i / 4) % 1;
    const r = 2 + t * 5;
    ctx.fillStyle = `rgba(250,250,250,${(0.45 * (1 - t)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x + t * 8 + Math.sin(t * 6 + i) * 2 * f.motion, y - t * 26, r, 0, Math.PI * 2);
    ctx.fill();
  }
};

/** Grass tufts and flowers sitting on the visible slopes of a green roof. */
function roofGarden(
  ctx: CanvasRenderingContext2D,
  eu: number,
  ev: number,
  z0: number,
  rh: number,
  f: FormCtx,
) {
  const apex = { x: 0, y: -z0 - rh };
  const spots: [number, number, number][] = [
    [-eu * 0.7, ev, 0.35],
    [eu * 0.2, ev, 0.3],
    [eu, ev * 0.1, 0.4],
    [-eu * 0.2, ev * 0.6, 0.6],
    [eu * 0.5, -ev * 0.2, 0.55],
  ];
  const hues = [350, 48, 280, 20];
  spots.forEach(([u, v, t], i) => {
    const b = P(u, v);
    const x = b.x + (apex.x - b.x) * t;
    const y = b.y - z0 + (apex.y - (b.y - z0)) * t;
    circle(ctx, x + f.sway * 0.6, y - 1.5, 3.2, hsl(102, 40, 44));
    circle(ctx, x + f.sway * 0.6 - 0.8, y - 2.4, 2, hsl(98, 46, 58));
    if (i % 2 === 0) circle(ctx, x + 1.4, y - 3.6, 1.2, hsl(hues[(i + f.variant) % 4]!, 70, 78));
  });
}

const wood: Form[] = [
  sprout(24),
  // Shed
  (ctx, f) => {
    ellipse(ctx, 0, 2, 16, 8, 'rgba(40,40,40,0.12)');
    box(ctx, 0.22, 0.18, 10, TIMBER);
    faceRect(ctx, 'L', 0.22, 0.18, 0.4, 0.62, 0, 7, hsl(24, 30, 30));
    pyramid(ctx, 0.22, 0.18, 10, 10, [40, 45, 64 + (f.variant % 2) * 4]);
  },
  // House
  (ctx, f) => {
    const roof = f.greenRoof ? GREEN_ROOF : ROOFS[f.variant % ROOFS.length]!;
    ellipse(ctx, 0, 3, 22, 11, 'rgba(40,40,40,0.12)');
    box(ctx, 0.3, 0.26, 16, PLASTER);
    faceRect(ctx, 'L', 0.3, 0.26, 0.18, 0.36, 0, 11, hsl(24, 34, 38));
    faceRect(ctx, 'L', 0.3, 0.26, 0.58, 0.78, 6, 12, hsl(205, 35, 40));
    faceRect(ctx, 'R', 0.3, 0.26, 0.35, 0.6, 6, 12, hsl(205, 35, 34));
    box(ctx, 0.31, 0.27, 1.5, TIMBER, { z0: 15 });
    pyramid(ctx, 0.3, 0.26, 16.5, 15, roof);
    if (f.greenRoof) roofGarden(ctx, 0.3, 0.26, 16.5, 15, f);
  },
  // Tall house with chimney
  (ctx, f) => {
    const roof = f.greenRoof ? GREEN_ROOF : ROOFS[f.variant % ROOFS.length]!;
    ellipse(ctx, 0, 3, 24, 12, 'rgba(40,40,40,0.12)');
    box(ctx, 0.32, 0.28, 16, PLASTER);
    faceRect(ctx, 'L', 0.32, 0.28, 0.16, 0.34, 0, 11, hsl(24, 34, 38));
    faceRect(ctx, 'L', 0.32, 0.28, 0.58, 0.78, 6, 12, hsl(205, 35, 40));
    faceRect(ctx, 'R', 0.32, 0.28, 0.3, 0.55, 6, 12, hsl(205, 35, 34));
    box(ctx, 0.34, 0.3, 2, TIMBER, { z0: 16 });
    box(ctx, 0.29, 0.25, 13, PLASTER, { z0: 18 });
    faceRect(ctx, 'L', 0.29, 0.25, 0.25, 0.45, 22, 28, hsl(205, 35, 40));
    faceRect(ctx, 'L', 0.29, 0.25, 0.6, 0.8, 22, 28, hsl(205, 35, 40));
    faceRect(ctx, 'R', 0.29, 0.25, 0.4, 0.6, 22, 28, hsl(205, 35, 34));
    box(ctx, 0.06, 0.06, 16, STONE_DARK, { ou: 0.12, ov: -0.12, z0: 26 });
    pyramid(ctx, 0.29, 0.25, 31, 15, roof);
    if (f.greenRoof) roofGarden(ctx, 0.29, 0.25, 31, 15, f);
    const c = P(0.12, -0.12);
    chimneySmoke(ctx, c.x, c.y - 44, f);
  },
];

const bush = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  f: FormCtx,
  hue = f.leafHue,
) => {
  const s = f.sway * r * 0.15;
  ellipse(ctx, x, y + 1, r * 1.1, r * 0.5, 'rgba(30,50,20,0.15)');
  circle(ctx, x + s, y - r * 0.8, r, hsl(hue, 34, 44));
  circle(ctx, x + s - r * 0.25, y - r * 1.05, r * 0.65, hsl(hue, 38, 56));
  if (f.snow > 0.05)
    circle(
      ctx,
      x + s - r * 0.15,
      y - r * 1.3,
      r * 0.55,
      `rgba(250,252,255,${(0.9 * f.snow).toFixed(3)})`,
    );
};

const moss: Form[] = [
  sprout(110),
  // Lawn
  (ctx, f) => {
    patch(ctx, 0.42, hsl(f.leafHue, 42, 52 + f.snow * 30));
    patch(ctx, 0.3, hsl(f.leafHue - 2, 46, 58 + f.snow * 28), 0.9);
    ctx.strokeStyle = hsl(f.leafHue, 36, 40);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const p = P(((i * 37) % 9) / 10 - 0.4, ((i * 53) % 9) / 10 - 0.4);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + f.sway * 2, p.y - 5);
    }
    ctx.stroke();
  },
  // Garden
  (ctx, f) => {
    patch(ctx, 0.44, hsl(f.leafHue, 40, 50 + f.snow * 30));
    patch(ctx, 0.32, hsl(f.leafHue - 2, 44, 56 + f.snow * 28), 0.9);
    const spots = [
      [-0.25, -0.2, 6],
      [0.25, -0.15, 5],
      [-0.1, 0.25, 7],
      [0.28, 0.25, 5],
    ] as const;
    for (const [u, v, r] of spots) {
      const p = P(u, v);
      bush(ctx, p.x, p.y, r, f);
    }
    const hues = [350, 45, 280, 15];
    for (let i = 0; i < 6; i++) {
      const p = P(((i * 29 + f.variant * 7) % 10) / 12 - 0.4, ((i * 47) % 10) / 12 - 0.4);
      circle(ctx, p.x + f.sway, p.y - 4, 1.8, hsl(hues[(i + f.variant) % 4]!, 70, 76));
    }
  },
  // Grove: a tree with bushes
  (ctx, f) => {
    patch(ctx, 0.46, hsl(f.leafHue, 38, 48 + f.snow * 30));
    patch(ctx, 0.34, hsl(f.leafHue - 2, 42, 54 + f.snow * 28), 0.9);
    const b = P(0.28, 0.2);
    bush(ctx, b.x, b.y, 5, f);
    ellipse(ctx, 2, 1, 16, 7, 'rgba(30,50,20,0.18)');
    ctx.fillStyle = hsl(26, 32, 38);
    ctx.fillRect(-1.8, -16, 3.6, 16);
    const s = f.sway * 2.5;
    const hue = f.variant === 3 ? (f.leafHue > 60 ? 34 : 14) : f.leafHue;
    circle(ctx, s - 7, -20, 9, hsl(hue, 34, 42));
    circle(ctx, s + 7, -21, 9, hsl(hue, 34, 40));
    circle(ctx, s, -28, 11, hsl(hue, 36, 48));
    circle(ctx, s - 3, -31, 6, hsl(hue, 40, 58));
    const c = P(-0.3, 0.15);
    bush(ctx, c.x, c.y, 6, f);
  },
];

const glow = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,230,160,${a.toFixed(3)})`);
  g.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
};

const glass: Form[] = [
  sprout(185),
  // Crystal
  (ctx, f) => {
    ellipse(ctx, 0, 1, 9, 4, 'rgba(40,80,90,0.15)');
    const tilt = (f.variant - 1.5) * 1.2;
    const top = { x: tilt, y: -28 };
    ctx.fillStyle = hsl(186, 55, 78, 0.85);
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(-7, -11);
    ctx.lineTo(0, -1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hsl(190, 50, 66, 0.85);
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(7, -11);
    ctx.lineTo(0, -1);
    ctx.closePath();
    ctx.fill();
    const shine = 0.5 + 0.5 * Math.sin(f.time * 2 + f.variant);
    ctx.strokeStyle = `rgba(255,255,255,${(0.5 + shine * 0.4).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(top.x - 1, top.y + 4);
    ctx.lineTo(-4, -12);
    ctx.stroke();
  },
  // Lantern
  (ctx, f) => {
    ellipse(ctx, 0, 1, 8, 4, 'rgba(40,40,40,0.12)');
    box(ctx, 0.04, 0.04, 20, [24, 20, 34]);
    box(ctx, 0.11, 0.11, 9, [44, 80, 80], { z0: 20, alpha: 0.9 });
    pyramid(ctx, 0.11, 0.11, 29, 5, [24, 20, 30], { overhang: 0.03 });
    const pulse = 0.75 + 0.25 * Math.sin(f.time * 1.6 + f.variant);
    glow(ctx, 0, -24, 26, 0.35 * pulse * f.glow);
  },
  // Greenhouse
  (ctx, f) => {
    const eu = 0.34;
    const ev = 0.28;
    ellipse(ctx, 0, 3, 24, 11, 'rgba(40,80,90,0.12)');
    patch(ctx, 0.3, hsl(30, 25, 50), 0.5);
    for (const [u, v] of [
      [-0.18, -0.12],
      [0.12, -0.1],
      [-0.05, 0.14],
      [0.2, 0.15],
    ] as const) {
      const p = P(u, v);
      bush(ctx, p.x, p.y, 4.5, f, f.flowers ? 96 : 115);
      if (f.flowers) {
        const hues = [340, 45, 290, 12];
        circle(
          ctx,
          p.x - 1.5 + f.sway,
          p.y - 7,
          1.7,
          hsl(hues[(Math.round(u * 10) + f.variant) & 3]!, 75, 74),
        );
        circle(
          ctx,
          p.x + 2 + f.sway,
          p.y - 5,
          1.4,
          hsl(hues[(Math.round(v * 10) + 1) & 3]!, 75, 78),
        );
      }
    }
    box(ctx, eu, ev, 15, [186, 55, 82], { alpha: 0.42 });
    pyramid(ctx, eu, ev, 15, 13, [186, 55, 84], { alpha: 0.45, overhang: 0 });
    // White frame.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1;
    const L = P(-eu, ev);
    const F = P(eu, ev);
    const R = P(eu, -ev);
    ctx.beginPath();
    for (const p of [L, F, R]) {
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y - 15);
    }
    ctx.moveTo(L.x, L.y - 15);
    ctx.lineTo(F.x, F.y - 15);
    ctx.lineTo(R.x, R.y - 15);
    const apex = P(0, 0);
    ctx.moveTo(L.x, L.y - 15);
    ctx.lineTo(apex.x, apex.y - 28);
    ctx.lineTo(R.x, R.y - 15);
    ctx.moveTo(F.x, F.y - 15);
    ctx.lineTo(apex.x, apex.y - 28);
    ctx.stroke();
    ctx.fillStyle = GLASS(0.35 + 0.25 * Math.sin(f.time * 1.3 + f.variant));
    ctx.beginPath();
    ctx.moveTo(L.x + 4, L.y - 13);
    ctx.lineTo(L.x + 9, L.y - 3);
    ctx.lineTo(L.x + 11, L.y - 4);
    ctx.lineTo(L.x + 6, L.y - 14);
    ctx.fill();
  },
];

const ripple = (ctx: CanvasRenderingContext2D, rx: number, ry: number, f: FormCtx, n = 2) => {
  for (let i = 0; i < n; i++) {
    const t = (f.time * 0.4 * f.motion + i / n + f.variant * 0.17) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${(0.6 * (1 - t)).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * t, ry * t, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
};

const water: Form[] = [
  sprout(200),
  // Puddle
  (ctx, f) => {
    ellipse(ctx, 0, 0, 13, 6.5, hsl(30, 25, 50, 0.35));
    ellipse(ctx, 0, 0, 11, 5.5, hsl(...WATER));
    ripple(ctx, 10, 5, f);
  },
  // Fountain
  (ctx, f) => {
    ellipse(ctx, 0, 2, 20, 10, 'rgba(40,40,40,0.12)');
    box(ctx, 0.3, 0.3, 6, STONE, { top: [WATER[0], WATER[1], WATER[2] - 4] });
    ctx.save();
    ctx.translate(0, -6);
    ripple(ctx, 15, 7.5, f, 2);
    ctx.restore();
    box(ctx, 0.05, 0.05, 12, STONE_DARK, { z0: 6 });
    // Droplets arcing from the spout.
    for (let i = 0; i < 10; i++) {
      const t = (f.time * 0.9 * Math.max(0.3, f.motion) + i / 10) % 1;
      const ang = (i / 10) * Math.PI * 2;
      const r = t * 12;
      const x = Math.cos(ang) * r;
      const y = -18 + Math.sin(ang) * r * 0.5 - (t * 14 - t * t * 20);
      circle(ctx, x, y, 1.3, `rgba(255,255,255,${(0.85 - t * 0.5).toFixed(3)})`);
    }
  },
  // Pond with lily pads
  (ctx, f) => {
    ellipse(ctx, 0, 0, 27, 13.5, hsl(42, 45, 76));
    ellipse(ctx, 0, 0.5, 24, 12, hsl(WATER[0], WATER[1], WATER[2] - 6));
    ripple(ctx, 20, 10, f, 3);
    for (const [x, y, r] of [
      [-9, -2, 3.4],
      [7, 3, 2.8],
      [11, -4, 2.2],
    ] as const) {
      const bob = Math.sin(f.time * 1.2 + x) * 0.6 * f.motion;
      ellipse(ctx, x, y + bob, r, r * 0.55, hsl(110, 40, 46));
    }
    circle(ctx, -8, -3.5, 1.6, hsl(340, 60, 82));
    ctx.strokeStyle = hsl(90, 30, 38);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const x = 18 + i * 1.6;
      ctx.moveTo(x, -2 + i);
      ctx.lineTo(x + f.sway * 2, -12 + i);
    }
    ctx.stroke();
  },
];

// ---------- Rare seeds ----------

const BRONZE = hsl(42, 62, 56);

const bell: Form[] = [
  sprout(44),
  // Base of the bell tower
  (ctx) => {
    ellipse(ctx, 0, 2, 16, 8, 'rgba(40,40,40,0.12)');
    box(ctx, 0.26, 0.26, 14, STONE);
    box(ctx, 0.28, 0.28, 2, STONE_DARK, { z0: 14 });
  },
  // Bell tower with empty belfry
  (ctx) => {
    ellipse(ctx, 0, 3, 18, 9, 'rgba(40,40,40,0.12)');
    box(ctx, 0.24, 0.24, 34, STONE);
    faceRect(ctx, 'L', 0.24, 0.24, 0.35, 0.65, 26, 33, hsl(210, 20, 30));
    faceRect(ctx, 'R', 0.24, 0.24, 0.35, 0.65, 26, 33, hsl(210, 20, 26));
    box(ctx, 0.27, 0.27, 3, STONE_DARK, { z0: 34 });
  },
  // Bell tower with a swinging bell and a roof
  (ctx, f) => {
    ellipse(ctx, 0, 3, 20, 10, 'rgba(40,40,40,0.12)');
    box(ctx, 0.24, 0.24, 34, STONE);
    faceRect(ctx, 'L', 0.24, 0.24, 0.4, 0.6, 0, 10, hsl(24, 30, 32));
    box(ctx, 0.27, 0.27, 3, STONE_DARK, { z0: 34 });
    const e = 0.2;
    for (const [u, v] of [
      [-e, -e],
      [e, -e],
      [-e, e],
    ] as const)
      box(ctx, 0.04, 0.04, 13, STONE, { ou: u, ov: v, z0: 37 });
    // The bell swings gently, as if someone just rang it.
    ctx.save();
    ctx.translate(0, -48);
    ctx.rotate(Math.sin(f.time * 1.4 + f.variant) * 0.22 * f.motion);
    ctx.fillStyle = BRONZE;
    ctx.beginPath();
    ctx.moveTo(-2.5, 0);
    ctx.quadraticCurveTo(-3.5, 4, -6, 9);
    ctx.lineTo(6, 9);
    ctx.quadraticCurveTo(3.5, 4, 2.5, 0);
    ctx.closePath();
    ctx.fill();
    circle(ctx, 0, 10, 1.4, hsl(30, 40, 30));
    ctx.restore();
    box(ctx, 0.04, 0.04, 13, STONE, { ou: e, ov: e, z0: 37 });
    pyramid(ctx, 0.27, 0.27, 50, 16, ROOFS[0]!);
  },
];

const mill: Form[] = [
  sprout(14),
  // Wooden base
  (ctx) => {
    ellipse(ctx, 0, 2, 16, 8, 'rgba(40,40,40,0.12)');
    box(ctx, 0.24, 0.24, 12, TIMBER);
    pyramid(ctx, 0.24, 0.24, 12, 6, [30, 30, 46]);
  },
  // Tower with a cap
  (ctx) => {
    ellipse(ctx, 0, 3, 18, 9, 'rgba(40,40,40,0.12)');
    box(ctx, 0.26, 0.26, 14, PLASTER);
    box(ctx, 0.2, 0.2, 14, PLASTER, { z0: 14 });
    faceRect(ctx, 'L', 0.26, 0.26, 0.4, 0.6, 0, 9, hsl(24, 34, 38));
    pyramid(ctx, 0.21, 0.21, 28, 10, ROOFS[0]!);
  },
  // Windmill: the sails turn faster when the wind gusts
  (ctx, f) => {
    ellipse(ctx, 0, 3, 20, 10, 'rgba(40,40,40,0.12)');
    box(ctx, 0.26, 0.26, 14, PLASTER);
    box(ctx, 0.2, 0.2, 14, PLASTER, { z0: 14 });
    faceRect(ctx, 'L', 0.26, 0.26, 0.4, 0.6, 0, 9, hsl(24, 34, 38));
    faceRect(ctx, 'L', 0.2, 0.2, 0.4, 0.6, 18, 23, hsl(205, 35, 40));
    pyramid(ctx, 0.21, 0.21, 28, 10, ROOFS[0]!);
    const hub = { x: -8, y: -30 };
    const spin = f.time * (0.5 + f.gust * 1.6) * Math.max(0.25, f.motion) + f.variant;
    ctx.save();
    ctx.translate(hub.x, hub.y);
    ctx.scale(0.75, 1);
    for (let k = 0; k < 4; k++) {
      const a = spin + (k * Math.PI) / 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      ctx.strokeStyle = hsl(24, 30, 34);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(c * 24, sn * 24);
      ctx.stroke();
      // Sail cloth on one side of each arm.
      const px = -sn * 5;
      const py = c * 5;
      ctx.fillStyle = 'rgba(250,246,236,0.92)';
      ctx.beginPath();
      ctx.moveTo(c * 7, sn * 7);
      ctx.lineTo(c * 23, sn * 23);
      ctx.lineTo(c * 23 + px, sn * 23 + py);
      ctx.lineTo(c * 7 + px, sn * 7 + py);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    circle(ctx, hub.x, hub.y, 2, hsl(24, 30, 30));
  },
];

const stripes = (ctx: CanvasRenderingContext2D, e: number, h: number) => {
  for (let z = 6; z < h - 4; z += 12) {
    faceRect(ctx, 'L', e, e, 0, 1, z, z + 6, hsl(4, 58, 58));
    faceRect(ctx, 'R', e, e, 0, 1, z, z + 6, hsl(4, 52, 48));
  }
};

/** A soft rotating beam, used by lighthouses and beacon towers. */
export function beam(ctx: CanvasRenderingContext2D, x: number, y: number, f: FormCtx, len = 110) {
  const a = f.time * 0.7 * Math.max(0.3, f.motion) + f.variant;
  const dx = Math.cos(a);
  const dy = Math.sin(a) * 0.5;
  const nx = -dy;
  const ny = dx;
  const g = ctx.createLinearGradient(x, y, x + dx * len, y + dy * len);
  g.addColorStop(0, `rgba(255,240,190,${(0.38 * f.glow).toFixed(3)})`);
  g.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx * len + nx * 14, y + dy * len + ny * 7);
  ctx.lineTo(x + dx * len - nx * 14, y + dy * len - ny * 7);
  ctx.closePath();
  ctx.fill();
}

export const glowAt = glow;

const lighthouse: Form[] = [
  sprout(0),
  // Plinth
  (ctx) => {
    ellipse(ctx, 0, 2, 18, 9, 'rgba(40,40,40,0.12)');
    box(ctx, 0.3, 0.3, 8, STONE);
  },
  // Striped tower
  (ctx) => {
    ellipse(ctx, 0, 3, 18, 9, 'rgba(40,40,40,0.12)');
    box(ctx, 0.3, 0.3, 6, STONE);
    box(ctx, 0.2, 0.2, 34, [40, 30, 94], { z0: 6 });
    ctx.save();
    ctx.translate(0, -6);
    stripes(ctx, 0.2, 34);
    ctx.restore();
  },
  // Lighthouse with lantern, gallery and turning beam
  (ctx, f) => {
    ellipse(ctx, 0, 3, 20, 10, 'rgba(40,40,40,0.12)');
    box(ctx, 0.3, 0.3, 6, STONE);
    box(ctx, 0.2, 0.2, 34, [40, 30, 94], { z0: 6 });
    ctx.save();
    ctx.translate(0, -6);
    stripes(ctx, 0.2, 34);
    ctx.restore();
    box(ctx, 0.26, 0.26, 2.5, [24, 20, 32], { z0: 40 });
    box(ctx, 0.13, 0.13, 9, [46, 90, 82], { z0: 42.5, alpha: 0.95 });
    pyramid(ctx, 0.15, 0.15, 51.5, 8, [4, 52, 50], { overhang: 0.02 });
    const pulse = 0.85 + 0.15 * Math.sin(f.time * 2);
    glow(ctx, 0, -47, 34, 0.45 * pulse * f.glow);
    beam(ctx, 0, -47, f);
  },
];

// ---------- Trees, flowers and beehives ----------

/** A round crown that follows the seasons: blossom in spring, red in autumn, bare in winter. */
export function crown(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, f: FormCtx) {
  const s = f.sway * r * 0.18;
  const winter = f.season === 'winter';
  // Trunk and branches.
  ctx.fillStyle = hsl(26, 30, 36);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.16, y);
  ctx.lineTo(x - r * 0.08 + s * 0.4, y - r * 1.5);
  ctx.lineTo(x + r * 0.08 + s * 0.4, y - r * 1.5);
  ctx.lineTo(x + r * 0.16, y);
  ctx.closePath();
  ctx.fill();
  if (winter) {
    ctx.strokeStyle = hsl(26, 24, 34);
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [a, l] of [
      [-0.9, 0.9],
      [-0.3, 1.1],
      [0.4, 1],
      [1, 0.8],
    ] as const) {
      const bx = x + s * 0.4;
      const by = y - r * 1.3;
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.sin(a) * r * l + s, by - Math.cos(a) * r * l);
    }
    ctx.stroke();
    if (f.snow > 0.05)
      for (const [u, v] of [
        [-0.6, -2],
        [0.5, -2.1],
        [0, -2.4],
      ] as const)
        ellipse(
          ctx,
          x + u * r + s,
          y + v * r,
          r * 0.28,
          r * 0.1,
          `rgba(250,252,255,${(0.9 * f.snow).toFixed(3)})`,
        );
    return;
  }
  const hue = f.season === 'autumn' ? (f.variant % 2 ? 14 : 34) : f.leafHue;
  const light = f.season === 'autumn' ? 50 : 42;
  circle(ctx, x + s - r * 0.55, y - r * 1.7, r * 0.75, hsl(hue, 40, light - 4));
  circle(ctx, x + s + r * 0.55, y - r * 1.75, r * 0.75, hsl(hue, 40, light - 6));
  circle(ctx, x + s, y - r * 2.2, r * 0.95, hsl(hue, 42, light + 2));
  circle(ctx, x + s - r * 0.25, y - r * 2.45, r * 0.5, hsl(hue, 46, light + 14));
  if (f.season === 'spring') {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + f.variant;
      const d = r * (0.3 + ((i * 37) % 10) / 14);
      circle(
        ctx,
        x + s + Math.cos(a) * d,
        y - r * 2.05 + Math.sin(a) * d * 0.7,
        r * 0.12,
        hsl(340, 80, 88),
      );
    }
  }
  if (f.snow > 0.05)
    circle(
      ctx,
      x + s - r * 0.1,
      y - r * 2.75,
      r * 0.5,
      `rgba(250,252,255,${(0.85 * f.snow).toFixed(3)})`,
    );
}

const tree: Form[] = [
  sprout(120),
  (ctx, f) => {
    ellipse(ctx, 0, 1, 8, 4, 'rgba(30,50,20,0.15)');
    crown(ctx, 0, 0, 5, f);
  },
  (ctx, f) => {
    ellipse(ctx, 1, 1, 14, 6, 'rgba(30,50,20,0.17)');
    crown(ctx, 0, 0, 8.5, f);
  },
  (ctx, f) => {
    patch(ctx, 0.36, hsl(f.leafHue, 36, 48 + f.snow * 30));
    ellipse(ctx, 2, 1, 22, 9, 'rgba(30,50,20,0.2)');
    crown(ctx, 0, 0, 12, f);
  },
];

const FLOWER_HUES = [350, 45, 280, 15, 200, 320];

/** A field of small flowers; how many and how open depends on the stage. */
export function flowerBed(
  ctx: CanvasRenderingContext2D,
  f: FormCtx,
  n: number,
  open: number,
  e = 0.4,
) {
  const winter = f.season === 'winter';
  patch(ctx, e, hsl(f.leafHue, 38, 46 + f.snow * 30));
  patch(ctx, e * 0.75, hsl(28, 30, 44 + f.snow * 30), 0.8);
  for (let i = 0; i < n; i++) {
    const u = (((i * 37 + f.variant * 13) % 17) / 17 - 0.5) * e * 1.7;
    const v = (((i * 53 + f.variant * 7) % 19) / 19 - 0.5) * e * 1.7;
    const p = P(u, v);
    const sw = f.sway * (1.5 + (i % 3));
    const h = 4 + (i % 3) * 1.5;
    ctx.strokeStyle = hsl(110, 40, 36);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + sw, p.y - h);
    ctx.stroke();
    if (winter) continue;
    const hue = FLOWER_HUES[(i + f.variant) % FLOWER_HUES.length]!;
    const r = 0.8 + 1.4 * open;
    if (open > 0.5)
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + i;
        circle(
          ctx,
          p.x + sw + Math.cos(a) * r * 0.8,
          p.y - h + Math.sin(a) * r * 0.55,
          r * 0.6,
          hsl(hue, 72, 74),
        );
      }
    circle(
      ctx,
      p.x + sw,
      p.y - h,
      open > 0.5 ? r * 0.45 : r,
      hsl(open > 0.5 ? 46 : hue, 80, open > 0.5 ? 62 : 70),
    );
  }
}

const flowers: Form[] = [
  sprout(330),
  (ctx, f) => flowerBed(ctx, f, 6, 0.2, 0.3),
  (ctx, f) => flowerBed(ctx, f, 10, 0.7),
  (ctx, f) => flowerBed(ctx, f, 16, 1, 0.44),
];

const HONEY: Hsl = [40, 64, 62];

/** A skep-style hive: stacked rings of straw. */
function skep(ctx: CanvasRenderingContext2D, h: number, f: FormCtx) {
  ellipse(ctx, 0, 2, 13, 6, 'rgba(40,40,40,0.14)');
  box(ctx, 0.24, 0.24, 4, TIMBER);
  const rings = Math.round(h / 4);
  for (let i = 0; i < rings; i++) {
    const w = 9 * (1 - (i / rings) ** 1.6 * 0.75);
    ellipse(ctx, 0, -4 - i * 4, w, w * 0.55, hsl(HONEY[0], HONEY[1], HONEY[2] - (i % 2) * 6));
  }
  circle(ctx, 2, -7, 1.8, hsl(26, 40, 24));
  if (f.snow > 0.05)
    ellipse(ctx, 0, -4 - rings * 4 + 1, 4, 2, `rgba(250,252,255,${(0.9 * f.snow).toFixed(3)})`);
}

const hive: Form[] = [
  sprout(42),
  (ctx) => {
    ellipse(ctx, 0, 2, 12, 6, 'rgba(40,40,40,0.12)');
    box(ctx, 0.2, 0.2, 8, [38, 40, 70]);
  },
  (ctx, f) => skep(ctx, 16, f),
  (ctx, f) => {
    patch(ctx, 0.36, hsl(f.leafHue, 38, 50 + f.snow * 30));
    for (let i = 0; i < 5 && f.season !== 'winter'; i++) {
      const p = P(((i * 29) % 10) / 12 - 0.4, ((i * 47 + 3) % 10) / 12 - 0.4);
      circle(ctx, p.x + f.sway, p.y - 3, 1.6, hsl(FLOWER_HUES[i]!, 70, 76));
    }
    skep(ctx, 22, f);
  },
];

// ---------- Seeds from the special islands ----------

/** Basalt with glowing cracks; the last stage opens into a flower of lava. */
function emberStones(
  ctx: CanvasRenderingContext2D,
  f: FormCtx,
  n: number,
  glow: number,
  flower: boolean,
) {
  const t = f.time * f.motion;
  const pulse = 0.75 + 0.25 * Math.sin(t * 2.2 + f.variant);
  for (let i = 0; i < n; i++) {
    const u = (((i * 37 + f.variant * 11) % 13) / 13 - 0.5) * 0.5;
    const v = (((i * 53 + f.variant * 5) % 11) / 11 - 0.5) * 0.5;
    const p = P(u, v);
    const r = 4 + ((i * 7) % 4);
    ellipse(ctx, p.x, p.y + 1, r * 1.2, r * 0.55, 'rgba(20,10,10,0.25)');
    ctx.fillStyle = hsl(15, 8, 22 + (i % 3) * 4);
    ctx.beginPath();
    ctx.moveTo(p.x - r, p.y);
    ctx.quadraticCurveTo(p.x - r * 0.8, p.y - r * 1.2, p.x, p.y - r * 1.3);
    ctx.quadraticCurveTo(p.x + r * 0.9, p.y - r * 1.1, p.x + r, p.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `hsla(${25 + i * 4},100%,${55 + 10 * glow}%,${(glow * pulse).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.5, p.y - r * 0.3);
    ctx.lineTo(p.x - r * 0.1, p.y - r * 0.8);
    ctx.lineTo(p.x + r * 0.4, p.y - r * 0.5);
    ctx.stroke();
  }
  if (glow > 0.3) glowAt(ctx, 0, -6, 26, 0.18 * glow * pulse * (0.4 + f.night));
  if (flower) {
    const h = 16;
    ctx.strokeStyle = hsl(15, 20, 20);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.quadraticCurveTo(f.sway * 2, -h * 0.6, f.sway * 3, -h);
    ctx.stroke();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + t * 0.3;
      ctx.fillStyle = hsl(18 + k * 5, 100, 55 + 8 * pulse);
      ctx.beginPath();
      ctx.ellipse(
        f.sway * 3 + Math.cos(a) * 3.4,
        -h + Math.sin(a) * 1.8,
        3.2,
        1.6,
        a,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    circle(ctx, f.sway * 3, -h, 2, hsl(50, 100, 75));
    glowAt(ctx, f.sway * 3, -h, 18, 0.35 * pulse * (0.5 + f.night));
    // Sparks drift up.
    for (let k = 0; k < 3; k++) {
      const ph = (t * 0.5 + k / 3) % 1;
      circle(
        ctx,
        Math.sin(k * 2 + ph * 4) * 4,
        -h - 4 - ph * 16,
        0.9 * (1 - ph),
        `hsla(35,100%,65%,${(1 - ph).toFixed(3)})`,
      );
    }
  }
}

const ember: Form[] = [
  (ctx, f) => emberStones(ctx, f, 1, 0.6, false),
  (ctx, f) => emberStones(ctx, f, 2, 0.6, false),
  (ctx, f) => emberStones(ctx, f, 4, 0.9, false),
  (ctx, f) => emberStones(ctx, f, 4, 1, true),
];

/** Slim stems with glowing bulbs; at night fireflies circle them. */
function glowbloom(
  ctx: CanvasRenderingContext2D,
  f: FormCtx,
  n: number,
  h: number,
  bright: number,
) {
  const t = f.time * f.motion;
  patch(ctx, 0.3, hsl(f.leafHue, 36, 44 + f.snow * 30));
  for (let i = 0; i < n; i++) {
    const u = (((i * 31 + f.variant * 7) % 11) / 11 - 0.5) * 0.5;
    const v = (((i * 17 + f.variant * 3) % 13) / 13 - 0.5) * 0.5;
    const p = P(u, v);
    const hh = h * (0.7 + ((i * 13) % 5) / 10);
    const sw = f.sway * (1.5 + (i % 3));
    ctx.strokeStyle = hsl(110, 36, 32);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + sw * 0.4, p.y - hh * 0.6, p.x + sw, p.y - hh);
    ctx.stroke();
    const tw = 0.7 + 0.3 * Math.sin(t * 2.6 + i * 1.9);
    const a = bright * tw * (0.45 + 0.55 * Math.max(f.night, 0.3));
    circle(ctx, p.x + sw, p.y - hh, 3.4 * bright + 1, `hsla(68,100%,70%,${(0.25 * a).toFixed(3)})`);
    circle(ctx, p.x + sw, p.y - hh, 1.6 + bright, `hsl(62,100%,${60 + 20 * a}%)`);
  }
  if (bright > 0.7) glowAt(ctx, 0, -h * 0.7, 30, 0.22 * (0.3 + f.night));
  if (bright > 0.9 && f.night > 0.2)
    for (let k = 0; k < 5; k++) {
      const a = t * 0.7 + k * 1.3;
      const x = Math.cos(a) * (10 + (k % 3) * 4);
      const y = -h - 4 + Math.sin(a * 1.4) * 5 - k;
      circle(
        ctx,
        x,
        y,
        1.1,
        `hsla(68,100%,72%,${(f.night * (0.5 + 0.5 * Math.sin(t * 5 + k))).toFixed(3)})`,
      );
    }
}

const lumen: Form[] = [
  sprout(70),
  (ctx, f) => glowbloom(ctx, f, 3, 8, 0.4),
  (ctx, f) => glowbloom(ctx, f, 5, 12, 0.75),
  (ctx, f) => glowbloom(ctx, f, 7, 15, 1),
];

/** Pale bellflowers wrapped in their own little cloud. */
function mistTuft(ctx: CanvasRenderingContext2D, f: FormCtx, n: number, h: number, mist: number) {
  const t = f.time * f.motion;
  patch(ctx, 0.32, hsl(f.leafHue, 30, 50 + f.snow * 30));
  for (let i = 0; i < n; i++) {
    const u = (((i * 29 + f.variant * 7) % 11) / 11 - 0.5) * 0.55;
    const v = (((i * 19 + f.variant * 5) % 13) / 13 - 0.5) * 0.55;
    const p = P(u, v);
    const hh = h * (0.7 + ((i * 11) % 5) / 12);
    const sw = f.sway * (1.2 + (i % 3));
    ctx.strokeStyle = hsl(150, 22, 38);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x, p.y - hh * 0.7, p.x + sw, p.y - hh);
    ctx.stroke();
    ctx.fillStyle = hsl(205 + (i % 3) * 10, 55, 74);
    ctx.beginPath();
    ctx.moveTo(p.x + sw - 2.6, p.y - hh + 3.5);
    ctx.quadraticCurveTo(p.x + sw - 2.4, p.y - hh - 1.5, p.x + sw, p.y - hh - 1.5);
    ctx.quadraticCurveTo(p.x + sw + 2.4, p.y - hh - 1.5, p.x + sw + 2.6, p.y - hh + 3.5);
    ctx.closePath();
    ctx.fill();
  }
  if (mist > 0)
    for (let k = 0; k < 4; k++) {
      const x = Math.sin(t * 0.3 + k * 1.7) * 10;
      const y = -h * 0.4 - k * 2 + Math.cos(t * 0.25 + k) * 2;
      ellipse(ctx, x, y, 12 + k * 2, 4 + k, `rgba(240,246,255,${(0.16 * mist).toFixed(3)})`);
    }
}

const mistbell: Form[] = [
  sprout(215),
  (ctx, f) => mistTuft(ctx, f, 3, 7, 0.3),
  (ctx, f) => mistTuft(ctx, f, 6, 9, 0.7),
  (ctx, f) => mistTuft(ctx, f, 9, 11, 1),
];

// ---------- Brambles ----------

/** Thorny arching canes; white flowers in spring, blackberries when ripe. */
function brambles(
  ctx: CanvasRenderingContext2D,
  f: FormCtx,
  n: number,
  size: number,
  berries: boolean,
) {
  const winter = f.season === 'winter';
  ellipse(ctx, 0, 1, size * 1.1, size * 0.5, 'rgba(40,30,40,0.16)');
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + f.variant;
    const ex = Math.cos(a) * size;
    const ey = Math.sin(a) * size * 0.5;
    const h = size * (0.7 + ((i * 7) % 5) / 10);
    const sw = f.sway * (1 + (i % 2));
    ctx.strokeStyle = winter ? hsl(320, 14, 38) : hsl(i % 2 ? 300 : 110, i % 2 ? 22 : 30, 32);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ex * 0.2, ey * 0.2);
    ctx.quadraticCurveTo(ex * 0.5 + sw, ey * 0.5 - h, ex + sw, ey - h * 0.25);
    ctx.stroke();
    // Thorns.
    ctx.lineWidth = 0.7;
    for (let k = 1; k <= 3; k++) {
      const u = k / 4;
      const px = ex * (0.2 + 0.8 * u) + sw * u;
      const py = ey * (0.2 + 0.8 * u) - h * Math.sin(u * Math.PI) * 0.8;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + 1.4, py - 1.6);
      ctx.stroke();
    }
    if (!winter) {
      circle(ctx, ex * 0.6 + sw, ey * 0.6 - h * 0.6, 2.2, hsl(115, 32, 34));
      circle(ctx, ex * 0.85 + sw, ey * 0.85 - h * 0.4, 1.8, hsl(112, 30, 30));
    }
    if (berries && !winter) {
      const c = f.season === 'spring';
      circle(ctx, ex + sw, ey - h * 0.28, 1.5, c ? hsl(0, 0, 97) : hsl(275, 40, 22));
      circle(ctx, ex * 0.7 + sw, ey * 0.7 - h * 0.55, 1.3, c ? hsl(0, 0, 97) : hsl(340, 50, 34));
    }
  }
  if (f.snow > 0.05)
    ellipse(
      ctx,
      0,
      -size * 0.55,
      size * 0.7,
      size * 0.25,
      `rgba(250,252,255,${(0.8 * f.snow).toFixed(3)})`,
    );
}

const bramble: Form[] = [
  (ctx, f) => brambles(ctx, f, 2, 5, false),
  (ctx, f) => brambles(ctx, f, 4, 8, false),
  (ctx, f) => brambles(ctx, f, 6, 11, false),
  (ctx, f) => brambles(ctx, f, 8, 13, true),
];

export const FORMS: Record<SeedKind, Form[]> = {
  stone,
  wood,
  moss,
  glass,
  water,
  bell,
  mill,
  lighthouse,
  tree,
  flowers,
  hive,
  ember,
  lumen,
  mistbell,
  bramble,
};

/** Rough height of each form, used for occlusion and particle origins. */
export const FORM_HEIGHT: Record<SeedKind, number[]> = {
  stone: [12, 24, 18, 60],
  wood: [12, 22, 32, 48],
  moss: [12, 6, 12, 40],
  glass: [12, 28, 32, 30],
  water: [12, 4, 22, 8],
  bell: [12, 16, 38, 66],
  mill: [12, 18, 38, 52],
  lighthouse: [12, 8, 40, 60],
  tree: [12, 14, 24, 36],
  flowers: [12, 6, 8, 10],
  hive: [12, 10, 22, 28],
  ember: [6, 8, 10, 24],
  lumen: [12, 10, 14, 18],
  mistbell: [12, 8, 11, 14],
  bramble: [6, 9, 12, 14],
};
