import { hsl } from './palette';
import { box, circle, ellipse, P, patch, pyramid, type Hsl } from './shapes';
import type { Form, FormCtx } from './forms';

/**
 * The plants of the later journey: wheat, vine, pumpkin, reed, mushroom,
 * shell, fir and the observatory. Kept apart from forms.ts so that file
 * stays readable; only shapes and colours come in from outside.
 */

type C = CanvasRenderingContext2D;

const snowA = (f: FormCtx, k = 0.9) => `rgba(250,252,255,${(k * f.snow).toFixed(3)})`;

function glow(ctx: C, x: number, y: number, r: number, a: number, rgb = '255,230,160') {
  if (a <= 0.002) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a.toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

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

/** A spread of points over the tile, the same for the same variant. */
function spots(n: number, e: number, variant: number) {
  const out: { x: number; y: number; i: number }[] = [];
  for (let i = 0; i < n; i++) {
    const u = (((i * 37 + variant * 13) % 17) / 17 - 0.5) * e * 2;
    const v = (((i * 53 + variant * 7) % 19) / 19 - 0.5) * e * 2;
    out.push({ ...P(u, v), i });
  }
  // Back to front, so nearer stalks overlap farther ones.
  return out.sort((a, b) => a.y - b.y);
}

// ---------- Wheat ----------

/** Rows of stalks: green while growing, gold when ripe, stubble under the snow. */
function wheatField(ctx: C, f: FormCtx, rows: number, h: number, ripe: number) {
  const winter = f.season === 'winter';
  patch(ctx, 0.44, hsl(36, 34, 48 + f.snow * 32));
  const gold = winter ? 0 : f.season === 'autumn' || f.season === 'summer' ? ripe : ripe * 0.4;
  const hue = 100 - 56 * gold;
  const sat = 40 + 30 * gold;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < 7; c++) {
      const u = -0.38 + (c / 6) * 0.76;
      const v = -0.38 + (r / Math.max(1, rows - 1)) * 0.76;
      const p = P(u, v);
      const hh = winter ? 3 : h * (0.85 + ((r * 7 + c * 3 + f.variant) % 5) / 18);
      const sw = f.sway * (2 + ((r + c) % 3)) * (winter ? 0.2 : 1);
      ctx.strokeStyle = hsl(hue, sat - 8, 40 + 14 * gold);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x, p.y - hh * 0.6, p.x + sw, p.y - hh);
      ctx.stroke();
      if (!winter && ripe > 0.3)
        ellipse(ctx, p.x + sw, p.y - hh - 1.6, 1, 2.4, hsl(hue - 4, sat, 50 + 16 * gold));
    }
  if (f.snow > 0.05) patch(ctx, 0.4, snowA(f, 0.7), 2);
}

export const wheat: Form[] = [
  sprout(46),
  (ctx, f) => wheatField(ctx, f, 3, 5, 0),
  (ctx, f) => wheatField(ctx, f, 5, 8, 0.4),
  (ctx, f) => wheatField(ctx, f, 6, 10, 1),
];

// ---------- Vine ----------

const POST: Hsl = [26, 30, 44];

/** A wooden arbour with vine leaves and, when ripe, bunches of grapes. */
export function pergolaFrame(ctx: C, f: FormCtx, leaves: number, grapes: number, h = 20) {
  const corners = [
    [-0.32, -0.32],
    [0.32, -0.32],
    [-0.32, 0.32],
    [0.32, 0.32],
  ] as const;
  for (const [u, v] of corners.slice(0, 2)) box(ctx, 0.03, 0.03, h, POST, { ou: u, ov: v });
  // Beams across the top.
  box(ctx, 0.36, 0.03, 2, POST, { ov: -0.32, z0: h });
  box(ctx, 0.36, 0.03, 2, POST, { ov: 0.32, z0: h });
  for (const u of [-0.24, 0, 0.24]) box(ctx, 0.025, 0.36, 1.5, [28, 30, 50], { ou: u, z0: h + 2 });
  const winter = f.season === 'winter';
  const hue = f.season === 'autumn' ? 22 : f.leafHue;
  for (let i = 0; i < leaves && !winter; i++) {
    const u = (((i * 31 + f.variant * 5) % 13) / 13 - 0.5) * 0.8;
    const v = (((i * 17 + f.variant * 3) % 11) / 11 - 0.5) * 0.8;
    const p = P(u, v);
    circle(ctx, p.x + f.sway, p.y - h - 3, 3.2, hsl(hue, 42, 40 + (i % 3) * 5));
  }
  for (let i = 0; i < grapes && !winter && f.season !== 'spring'; i++) {
    const p = P(-0.25 + (i % 3) * 0.25, 0.3 - Math.floor(i / 3) * 0.3);
    for (let k = 0; k < 5; k++)
      circle(
        ctx,
        p.x + f.sway + ((k % 2) - 0.5) * 2,
        p.y - h + 1 + Math.floor(k / 2) * 2,
        1.3,
        hsl(285, 40, 38 + (k % 2) * 8),
      );
  }
  for (const [u, v] of corners.slice(2)) box(ctx, 0.03, 0.03, h, POST, { ou: u, ov: v });
  if (f.snow > 0.05) box(ctx, 0.34, 0.34, 1, [0, 0, 97], { z0: h + 3, alpha: f.snow * 0.8 });
}

export const vine: Form[] = [
  sprout(285),
  (ctx, f) => {
    ellipse(ctx, 0, 1, 7, 3.5, 'rgba(40,40,30,0.15)');
    box(ctx, 0.03, 0.03, 14, POST);
    ctx.strokeStyle = hsl(100, 36, 36);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let y = 0; y > -13; y -= 1) ctx.lineTo(Math.sin(y * 0.8) * 2.4 + f.sway * (-y / 13), y);
    ctx.stroke();
    if (f.season !== 'winter')
      for (const y of [-5, -9, -13]) circle(ctx, 2 + f.sway, y, 2.2, hsl(f.leafHue, 42, 44));
  },
  (ctx, f) => {
    ellipse(ctx, 0, 2, 22, 10, 'rgba(40,40,30,0.15)');
    pergolaFrame(ctx, f, 9, 0, 18);
  },
  (ctx, f) => {
    ellipse(ctx, 0, 2, 24, 11, 'rgba(40,40,30,0.17)');
    pergolaFrame(ctx, f, 14, 6, 20);
  },
];

// ---------- Pumpkin ----------

function pumpkinFruit(ctx: C, x: number, y: number, r: number, f: FormCtx, lit = 0) {
  const ripe = f.season === 'autumn' || f.season === 'winter' ? 1 : 0.75;
  for (let k = -2; k <= 2; k++)
    ellipse(
      ctx,
      x + k * r * 0.34,
      y - r * 0.6,
      r * 0.42,
      r * 0.62,
      hsl(26, 70 * ripe + 10, 48 + 6 * ripe - Math.abs(k) * 4),
    );
  ctx.strokeStyle = hsl(100, 30, 30);
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.1);
  ctx.quadraticCurveTo(x + r * 0.15, y - r * 1.45, x + r * 0.35, y - r * 1.5);
  ctx.stroke();
  if (lit > 0.05) {
    // A carved face that glows on autumn nights.
    ctx.fillStyle = `hsla(46,100%,70%,${lit.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.45, y - r * 0.8);
    ctx.lineTo(x - r * 0.2, y - r * 0.8);
    ctx.lineTo(x - r * 0.32, y - r * 0.55);
    ctx.moveTo(x + r * 0.45, y - r * 0.8);
    ctx.lineTo(x + r * 0.2, y - r * 0.8);
    ctx.lineTo(x + r * 0.32, y - r * 0.55);
    ctx.fill();
    ctx.fillRect(x - r * 0.35, y - r * 0.42, r * 0.7, r * 0.14);
    glow(ctx, x, y - r * 0.6, r * 3, 0.3 * lit);
  }
  if (f.snow > 0.05) ellipse(ctx, x, y - r * 1.1, r * 0.6, r * 0.2, snowA(f));
}

function pumpkinLeaves(ctx: C, f: FormCtx, n: number, flowers: number) {
  patch(ctx, 0.4, hsl(32, 30, 46 + f.snow * 30));
  if (f.season === 'winter') return;
  const hue = f.season === 'autumn' ? 50 : f.leafHue;
  for (const p of spots(n, 0.36, f.variant)) {
    ellipse(ctx, p.x + f.sway, p.y - 2, 4.4, 2.6, hsl(hue, 40, 38 + (p.i % 3) * 5));
    if (p.i < flowers) {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        circle(
          ctx,
          p.x + f.sway + Math.cos(a) * 1.6,
          p.y - 4 + Math.sin(a) * 1,
          1.3,
          hsl(48, 90, 62),
        );
      }
      circle(ctx, p.x + f.sway, p.y - 4, 0.8, hsl(36, 90, 50));
    }
  }
}

export const pumpkin: Form[] = [
  sprout(28),
  (ctx, f) => pumpkinLeaves(ctx, f, 6, 3),
  (ctx, f) => {
    pumpkinLeaves(ctx, f, 7, 1);
    pumpkinFruit(ctx, -7, 4, 3.6, f);
    pumpkinFruit(ctx, 6, 2, 3, f);
    pumpkinFruit(ctx, 0, 8, 3.2, f);
  },
  (ctx, f) => {
    pumpkinLeaves(ctx, f, 8, 0);
    ellipse(ctx, 0, 3, 18, 8, 'rgba(40,30,10,0.16)');
    pumpkinFruit(ctx, 9, 6, 3, f);
    const lit = f.season === 'autumn' ? f.night : 0;
    pumpkinFruit(ctx, 0, 2, 9, f, lit);
  },
];

// ---------- Reed ----------

/** A clump of reeds; tall ones carry brown cattails, in bloom they shed fluff. */
export function reedClump(ctx: C, f: FormCtx, n: number, h: number, tails: number, e = 0.38) {
  const winter = f.season === 'winter';
  const t = f.time * f.motion;
  for (const p of spots(n, e, f.variant)) {
    const hh = h * (0.7 + ((p.i * 13) % 7) / 14);
    const sw = f.sway * (2.5 + (p.i % 3)) + Math.sin(t * 1.3 + p.i) * 0.6 * f.motion;
    ctx.strokeStyle = winter
      ? hsl(40, 30, 62)
      : hsl(f.season === 'autumn' ? 48 : 84, 36, 42 + (p.i % 3) * 5);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x, p.y - hh * 0.6, p.x + sw, p.y - hh);
    ctx.stroke();
    if (p.i < tails) ellipse(ctx, p.x + sw * 0.92, p.y - hh * 0.86, 1.3, 3, hsl(24, 40, 32));
  }
  if (f.snow > 0.05) patch(ctx, e * 0.8, snowA(f, 0.5), 1);
}

export const reed: Form[] = [
  sprout(75),
  (ctx, f) => {
    patch(ctx, 0.28, hsl(90, 30, 46 + f.snow * 30));
    reedClump(ctx, f, 6, 8, 0, 0.26);
  },
  (ctx, f) => {
    ellipse(ctx, 0, 1, 15, 7, hsl(196, 40, 64, 0.5));
    reedClump(ctx, f, 12, 14, 3);
  },
  (ctx, f) => {
    ellipse(ctx, 0, 1, 18, 8.5, hsl(196, 44, 64, 0.6));
    reedClump(ctx, f, 18, 18, 8, 0.42);
    // Fluff drifting off the cattails in summer.
    if (f.season === 'summer')
      for (let k = 0; k < 4; k++) {
        const s = (f.time * 0.15 * f.motion + k / 4) % 1;
        circle(
          ctx,
          -6 + k * 5 + s * 14,
          -16 - s * 18,
          0.9,
          `rgba(255,255,250,${(0.8 * (1 - s)).toFixed(3)})`,
        );
      }
  },
];

// ---------- Mushroom ----------

function shroom(ctx: C, x: number, y: number, r: number, f: FormCtx, hue: number, lit: number) {
  ctx.fillStyle = hsl(40, 30, 88);
  ctx.fillRect(x - r * 0.28, y - r * 1.2, r * 0.56, r * 1.2);
  ctx.fillStyle = hsl(hue, hue < 30 || hue > 330 ? 62 : 40, hue < 30 || hue > 330 ? 52 : 60);
  ctx.beginPath();
  ctx.ellipse(x, y - r * 1.2, r, r * 0.7, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  circle(ctx, x - r * 0.4, y - r * 1.5, r * 0.15, 'rgba(255,255,255,0.9)');
  circle(ctx, x + r * 0.3, y - r * 1.7, r * 0.12, 'rgba(255,255,255,0.9)');
  if (f.snow > 0.05) ellipse(ctx, x, y - r * 1.75, r * 0.7, r * 0.2, snowA(f));
  if (lit > 0.05) glow(ctx, x, y - r, r * 4, 0.28 * lit, '190,255,220');
}

export const mushroom: Form[] = [
  sprout(5),
  (ctx, f) => {
    patch(ctx, 0.24, hsl(f.leafHue, 32, 40 + f.snow * 30));
    shroom(ctx, 0, 1, 3.4, f, 8, 0);
  },
  (ctx, f) => {
    patch(ctx, 0.32, hsl(f.leafHue, 32, 38 + f.snow * 30));
    for (const p of spots(4, 0.24, f.variant))
      shroom(ctx, p.x, p.y, 2.8 + (p.i % 2) * 1.6, f, [8, 32, 350, 20][p.i]!, f.night * 0.5);
  },
  (ctx, f) => {
    patch(ctx, 0.4, hsl(f.leafHue, 34, 36 + f.snow * 30));
    // A ring of little mushrooms around a big one; it glows softly at night.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + f.variant;
      const p = P(Math.cos(a) * 0.3, Math.sin(a) * 0.3);
      shroom(ctx, p.x, p.y, 2.2, f, i % 3 ? 160 : 8, f.night * 0.7);
    }
    shroom(ctx, 0, 0, 5, f, 8, f.night);
    if (f.night > 0.3)
      for (let k = 0; k < 4; k++) {
        const a = f.time * 0.8 * f.motion + k * 1.6;
        circle(
          ctx,
          Math.cos(a) * 12,
          -10 + Math.sin(a * 1.3) * 4,
          0.9,
          `hsla(150,100%,80%,${(0.8 * f.night).toFixed(3)})`,
        );
      }
  },
];

// ---------- Shell ----------

/** A spiral shell, pearly; size in pixels. */
function spiral(ctx: C, x: number, y: number, r: number, f: FormCtx) {
  ellipse(ctx, x, y + 1, r * 1.2, r * 0.45, 'rgba(60,40,20,0.15)');
  for (let k = 4; k >= 0; k--) {
    const rr = r * (0.3 + k * 0.17);
    circle(ctx, x + k * r * 0.12, y - rr, rr, hsl(18 + k * 4, 50, 78 - k * 3));
  }
  ctx.strokeStyle = hsl(18, 40, 58);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(x + r * 0.2, y - r * 0.8, r * 0.5, 0.5, 4.2);
  ctx.stroke();
  // Pearly shine.
  circle(
    ctx,
    x - r * 0.3,
    y - r * 1.2,
    r * 0.2,
    `rgba(255,255,255,${(0.6 + 0.3 * Math.sin(f.time * 2 + x)).toFixed(3)})`,
  );
}

/** A little cave of rocks studded with shells, with a pearl that glows. */
export function grotto(ctx: C, f: FormCtx) {
  ellipse(ctx, 0, 3, 24, 11, 'rgba(40,40,40,0.15)');
  const rock: Hsl = [32, 10, 66];
  box(ctx, 0.36, 0.3, 10, rock);
  box(ctx, 0.28, 0.24, 8, [30, 10, 60], { z0: 10 });
  box(ctx, 0.16, 0.14, 6, [30, 10, 56], { z0: 18 });
  // The cave mouth.
  const m = P(0.1, 0.3);
  ctx.fillStyle = hsl(210, 30, 18);
  ctx.beginPath();
  ctx.ellipse(m.x - 2, m.y - 6, 6, 7, 0, Math.PI, 0);
  ctx.lineTo(m.x + 4, m.y);
  ctx.lineTo(m.x - 8, m.y);
  ctx.fill();
  const pulse = 0.6 + 0.4 * Math.sin(f.time * 1.5);
  circle(ctx, m.x - 2, m.y - 3, 1.8, hsl(200, 60, 90));
  glow(ctx, m.x - 2, m.y - 3, 12, 0.35 * pulse * (0.4 + f.night), '200,235,255');
  for (const [u, v, z] of [
    [-0.3, 0.1, 6],
    [0.25, -0.2, 14],
    [-0.1, -0.15, 20],
  ] as const) {
    const p = P(u, v);
    spiral(ctx, p.x, p.y - z, 2.6, f);
  }
  if (f.snow > 0.05) box(ctx, 0.15, 0.13, 1, [0, 0, 97], { z0: 24, alpha: f.snow * 0.8 });
}

export const shell: Form[] = [
  (ctx, f) => {
    ellipse(ctx, 0, 0.5, 6, 3, hsl(30, 25, 45, 0.3));
    circle(ctx, 0, -2, 2.6, hsl(20, 40, 90));
    circle(
      ctx,
      -0.8,
      -2.8,
      0.9,
      `rgba(255,255,255,${(0.7 + 0.3 * Math.sin(f.time * 2)).toFixed(3)})`,
    );
  },
  (ctx, f) => spiral(ctx, 0, 1, 4, f),
  (ctx, f) => {
    spiral(ctx, -4, 2, 6, f);
    spiral(ctx, 7, 4, 3, f);
  },
  (ctx, f) => grotto(ctx, f),
];

// ---------- Fir ----------

/** Layered cone of a fir; carries snow well and lights in the winter festival. */
export function fir(ctx: C, x: number, y: number, h: number, f: FormCtx) {
  const w = h * 0.42;
  const s = f.sway * h * 0.04;
  ctx.fillStyle = hsl(26, 30, 32);
  ctx.fillRect(x - w * 0.1, y - h * 0.22, w * 0.2, h * 0.22);
  for (let k = 0; k < 4; k++) {
    const yb = y - h * (0.18 + k * 0.2);
    const ww = w * (1 - k * 0.2);
    const sk = s * (k / 3);
    ctx.fillStyle = hsl(150, 32, 26 + k * 4);
    ctx.beginPath();
    ctx.moveTo(x - ww + sk * 0.5, yb);
    ctx.lineTo(x + sk, yb - h * 0.34);
    ctx.lineTo(x + ww + sk * 0.5, yb);
    ctx.closePath();
    ctx.fill();
    if (f.snow > 0.05) {
      ctx.fillStyle = snowA(f, 0.85);
      ctx.beginPath();
      ctx.moveTo(x - ww * 0.55 + sk * 0.6, yb - h * 0.15);
      ctx.lineTo(x + sk, yb - h * 0.34);
      ctx.lineTo(x + ww * 0.55 + sk * 0.6, yb - h * 0.15);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Festive lights on winter nights.
  if (f.season === 'winter' && f.night > 0.3)
    for (let i = 0; i < 7; i++) {
      const k = i / 7;
      const lx = x + Math.sin(i * 2.3) * w * (1 - k) * 0.7 + s * k;
      const ly = y - h * (0.25 + k * 0.6);
      const on = 0.5 + 0.5 * Math.sin(f.time * 3 + i * 1.7);
      circle(ctx, lx, ly, 1.1, hsl([0, 45, 200, 120][i % 4]!, 90, 60 + 20 * on));
    }
}

export const pine: Form[] = [
  sprout(150),
  (ctx, f) => {
    ellipse(ctx, 0, 1, 7, 3.5, 'rgba(20,40,30,0.15)');
    fir(ctx, 0, 0, 16, f);
  },
  (ctx, f) => {
    ellipse(ctx, 1, 1, 12, 5.5, 'rgba(20,40,30,0.18)');
    fir(ctx, 0, 0, 30, f);
  },
  (ctx, f) => {
    patch(ctx, 0.34, hsl(150, 22, 40 + f.snow * 34));
    ellipse(ctx, 2, 1, 18, 8, 'rgba(20,40,30,0.2)');
    fir(ctx, 0, 0, 46, f);
    fir(ctx, -12, 6, 16, f);
  },
];

// ---------- Observatory ----------

const DOME: Hsl = [210, 14, 78];
const PLASTER: Hsl = [38, 40, 86];

function stars(ctx: C, f: FormCtx, h: number) {
  if (f.night < 0.3) return;
  for (let k = 0; k < 6; k++) {
    const tw = 0.5 + 0.5 * Math.sin(f.time * 2.2 + k * 1.9);
    circle(
      ctx,
      Math.sin(k * 2.7) * 16,
      -h - 10 - ((k * 7) % 12),
      0.9 + tw * 0.6,
      `hsla(50,100%,92%,${(f.night * tw).toFixed(3)})`,
    );
  }
}

export const observatory: Form[] = [
  sprout(250),
  (ctx) => {
    ellipse(ctx, 0, 2, 16, 8, 'rgba(40,40,40,0.13)');
    box(ctx, 0.26, 0.26, 8, [34, 12, 74]);
    box(ctx, 0.18, 0.18, 4, [34, 10, 66], { z0: 8 });
  },
  (ctx, f) => {
    ellipse(ctx, 0, 2, 20, 9, 'rgba(40,40,40,0.14)');
    box(ctx, 0.28, 0.28, 10, [34, 12, 74]);
    box(ctx, 0.2, 0.2, 12, PLASTER, { z0: 10 });
    ctx.fillStyle = hsl(DOME[0], DOME[1], DOME[2]);
    ctx.beginPath();
    ctx.ellipse(0, -22, 12, 10, 0, Math.PI, 0);
    ctx.fill();
    if (f.snow > 0.05) ellipse(ctx, 0, -30, 8, 2.5, snowA(f));
  },
  (ctx, f) => {
    ellipse(ctx, 0, 2, 24, 11, 'rgba(40,40,40,0.15)');
    box(ctx, 0.32, 0.32, 10, [34, 12, 74]);
    box(ctx, 0.22, 0.22, 16, PLASTER, { z0: 10 });
    const lit = 0.4 + 0.6 * f.night;
    ctx.fillStyle = hsl(44, 90, 50 + 25 * lit);
    ctx.fillRect(3, -20, 3, 4);
    ctx.fillStyle = hsl(DOME[0], DOME[1], DOME[2] + 4);
    ctx.beginPath();
    ctx.ellipse(0, -26, 14, 12, 0, Math.PI, 0);
    ctx.fill();
    // The slit opens at night and the telescope looks out.
    const open = f.night;
    ctx.fillStyle = hsl(230, 30, 20);
    ctx.fillRect(-1.5 - open * 1.5, -37, 3 + open * 3, 11);
    if (open > 0.2) {
      ctx.strokeStyle = hsl(40, 20, 70);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(7 * open, -42 * (0.85 + 0.15 * open));
      ctx.stroke();
    }
    if (f.snow > 0.05) ellipse(ctx, -4, -36, 7, 2.2, snowA(f));
    stars(ctx, f, 36);
    if (f.night > 0.4) glow(ctx, 4, -18, 16, 0.25 * f.night);
  },
];

/** Rough heights, for occlusion and particle origins. */
export const GARDEN_HEIGHT = {
  wheat: [12, 6, 10, 13],
  vine: [12, 15, 22, 26],
  pumpkin: [12, 6, 8, 18],
  reed: [12, 9, 16, 20],
  mushroom: [12, 6, 8, 12],
  shell: [6, 8, 10, 28],
  pine: [12, 18, 32, 48],
  observatory: [12, 12, 32, 44],
};

/** A mountain hut built under a fir: woodshed, hut, smoking hut. */
export function chaletStage(stage: number): Form {
  return (ctx, f) => {
    patch(ctx, 0.4, hsl(150, 22, 40 + f.snow * 34));
    ellipse(ctx, 2, 2, 24, 11, 'rgba(20,40,30,0.2)');
    fir(ctx, -12, -6, 44, f);
    if (stage === 0) {
      sprout(24)(ctx, f);
      return;
    }
    const log: Hsl = [24, 36, 44];
    if (stage === 1) {
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3 - r; c++) {
          const p = P(0.1 + c * 0.1 + r * 0.05, 0.15);
          circle(ctx, p.x, p.y - 3 - r * 4, 2.2, hsl(log[0], log[1], log[2]));
          circle(ctx, p.x, p.y - 3 - r * 4, 1.2, hsl(36, 40, 66));
        }
      return;
    }
    box(ctx, 0.26, 0.22, 12, log, { ou: 0.08, ov: 0.08 });
    for (let k = 1; k < 4; k++)
      box(ctx, 0.265, 0.225, 0.6, [24, 30, 34], { ou: 0.08, ov: 0.08, z0: k * 3 });
    pyramid(ctx, 0.3, 0.26, 12, 9, [14, 30, 36], { ou: 0.08, ov: 0.08, overhang: 0.03 });
    if (f.snow > 0.05)
      pyramid(ctx, 0.3, 0.26, 16, 5, [0, 0, 97], { ou: 0.08, ov: 0.08, alpha: f.snow * 0.85 });
    const lit = 0.3 + 0.7 * f.night;
    const w = P(0.3, 0.1);
    ctx.fillStyle = hsl(44, 90, 50 + 25 * lit);
    ctx.fillRect(w.x - 1, w.y - 9, 3, 3);
    if (stage === 3) {
      box(ctx, 0.04, 0.04, 8, [20, 10, 40], { ou: 0.2, ov: -0.04, z0: 14 });
      const c = P(0.2, -0.04);
      for (let k = 0; k < 4; k++) {
        const s = (f.time * 0.25 * Math.max(0.3, f.motion) + k / 4) % 1;
        circle(
          ctx,
          c.x + s * 6 + f.sway * 2,
          c.y - 24 - s * 18,
          2 + s * 3,
          `rgba(235,235,240,${(0.5 * (1 - s)).toFixed(3)})`,
        );
      }
      if (f.night > 0.4) glow(ctx, w.x, w.y - 8, 14, 0.3 * f.night);
    }
  };
}
