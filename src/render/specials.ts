import { MAX_STAGE } from '../sim/data/seeds';
import type { Plant } from '../sim/sim';
import {
  beam,
  crown,
  flowerBed,
  FORM_HEIGHT,
  FORMS,
  glowAt,
  ROOFS,
  STONE,
  STONE_DARK,
  TIMBER,
  WATER,
  type Form,
} from './forms';
import { hsl } from './palette';
import { box, circle, ellipse, P, patch, pyramid } from './shapes';
import { chaletStage, grotto, pergolaFrame, reedClump } from './garden';

/**
 * Shapes born from combinations. `formFor` decides which drawing a plant
 * uses, so the plant layer never needs to know the rules.
 */

const PLINTH_H = 12;

function plinth(ctx: CanvasRenderingContext2D) {
  ellipse(ctx, 0, 3, 24, 12, 'rgba(40,40,40,0.12)');
  box(ctx, 0.38, 0.34, PLINTH_H, STONE);
  box(ctx, 0.12, 0.07, 6, STONE_DARK, { ov: 0.4 });
  box(ctx, 0.12, 0.05, 3, STONE_DARK, { ov: 0.5 });
}

/** Wood that grows on a stone plinth. */
const onPlinth =
  (form: Form): Form =>
  (ctx, f) => {
    plinth(ctx);
    ctx.save();
    ctx.translate(0, -PLINTH_H);
    form(ctx, f);
    ctx.restore();
  };

/** A gateway: two pillars and a lintel, oriented along the wall. */
const arch: Form = (ctx, f) => {
  const alongU = f.dir[0] !== 0;
  ellipse(ctx, 0, 3, 24, 11, 'rgba(40,40,40,0.12)');
  const side = (o: number) =>
    box(ctx, alongU ? 0.1 : 0.16, alongU ? 0.16 : 0.1, 26, STONE, {
      ou: alongU ? o : 0,
      ov: alongU ? 0 : o,
    });
  side(-0.32);
  side(0.32);
  box(ctx, alongU ? 0.46 : 0.15, alongU ? 0.15 : 0.46, 8, STONE_DARK, { z0: 24 });
  // A small keystone and a flag that moves with the wind.
  box(ctx, 0.06, 0.06, 5, STONE, { z0: 32 });
  const top = { x: 0, y: -37 };
  ctx.strokeStyle = hsl(24, 20, 30);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x, top.y - 12);
  ctx.stroke();
  const w = f.sway * 2;
  ctx.fillStyle = hsl(8 + f.variant * 60, 60, 62);
  ctx.beginPath();
  ctx.moveTo(top.x, top.y - 12);
  ctx.quadraticCurveTo(top.x + 4, top.y - 13 + w, top.x + 8, top.y - 10 + w);
  ctx.lineTo(top.x, top.y - 8);
  ctx.closePath();
  ctx.fill();
};

/** Bridge segments: posts, then a deck, then railings. Adjacent segments join up. */
const bridgeStage =
  (stage: number): Form =>
  (ctx, f) => {
    const alongU = f.dir[0] !== 0;
    const L = f.lift;
    if (stage === 0) {
      ellipse(ctx, 0, 0, 9, 4.5, hsl(110, 40, 46));
      FORMS.wood[0]!(ctx, f);
      return;
    }
    const posts: [number, number][] = alongU
      ? [
          [-0.35, -0.22],
          [0.35, -0.22],
          [-0.35, 0.22],
          [0.35, 0.22],
        ]
      : [
          [-0.22, -0.35],
          [-0.22, 0.35],
          [0.22, -0.35],
          [0.22, 0.35],
        ];
    for (const [u, v] of posts)
      box(ctx, 0.035, 0.035, L + (stage >= 3 ? 7 : 1), TIMBER, { ou: u, ov: v, z0: -2 });
    if (stage === 1) {
      ctx.save();
      ctx.translate(0, 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }
    ellipse(ctx, 0, 1, 26, 10, 'rgba(20,50,70,0.14)');
    const [eu, ev] = alongU ? [0.5, 0.24] : [0.24, 0.5];
    box(ctx, eu, ev, 3, [28, 38, 58], { z0: L });
    // Plank lines across the deck.
    ctx.strokeStyle = hsl(26, 30, 46, 0.6);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let k = -4; k <= 4; k++) {
      const a = alongU ? P(k * 0.11, -ev) : P(-eu, k * 0.11);
      const b = alongU ? P(k * 0.11, ev) : P(eu, k * 0.11);
      ctx.moveTo(a.x, a.y - L - 3);
      ctx.lineTo(b.x, b.y - L - 3);
    }
    ctx.stroke();
    if (stage >= MAX_STAGE) {
      for (const s of [-0.22, 0.22])
        box(ctx, alongU ? 0.5 : 0.02, alongU ? 0.02 : 0.5, 1.5, TIMBER, {
          ou: alongU ? 0 : s,
          ov: alongU ? s : 0,
          z0: L + 7,
        });
    }
  };

/** House on a pier: a deck reaching over the water, with a little boat. */
const pier: Form = (ctx, f) => {
  const [dx, dy] = f.dir;
  const front = dx + dy > 0;
  const deck = () => {
    const eu = dx !== 0 ? 0.42 : 0.18;
    const ev = dy !== 0 ? 0.42 : 0.18;
    const ou = dx * 0.62;
    const ov = dy * 0.62;
    for (const s of [-1, 1]) {
      const pu = ou + dx * 0.3 + (dy !== 0 ? s * 0.14 : 0);
      const pv = ov + dy * 0.3 + (dx !== 0 ? s * 0.14 : 0);
      box(ctx, 0.03, 0.03, 16, TIMBER, { ou: pu, ov: pv, z0: -14 });
    }
    box(ctx, eu, ev, 2.5, [28, 38, 60], { ou, ov, z0: 0 });
    const tip = P(ou + dx * 0.45 + dy * 0.35, ov + dy * 0.45 + dx * 0.35);
    const bob = Math.sin(f.time * 1.3 + f.variant) * 1.2 * f.motion;
    ctx.save();
    ctx.translate(tip.x, tip.y + 12 + bob);
    ctx.rotate(Math.sin(f.time * 0.9) * 0.05 * f.motion);
    ellipse(ctx, 0, 1, 11, 3.5, 'rgba(20,50,70,0.18)');
    ctx.fillStyle = hsl(12, 50, 56);
    ctx.beginPath();
    ctx.moveTo(-10, -3);
    ctx.lineTo(10, -3);
    ctx.quadraticCurveTo(7, 3, 0, 3);
    ctx.quadraticCurveTo(-7, 3, -10, -3);
    ctx.fill();
    ctx.fillStyle = hsl(40, 40, 86);
    ctx.fillRect(-7, -4, 14, 1.4);
    ctx.restore();
  };
  if (!front) deck();
  ctx.save();
  const back = P(-dx * 0.12, -dy * 0.12);
  ctx.translate(back.x, back.y);
  FORMS.wood[2]!(ctx, f);
  ctx.restore();
  if (front) deck();
};

/** Glass grown on top of a stone tower: crystal, lantern, then a beacon. */
const tower = (ctx: CanvasRenderingContext2D) => {
  ellipse(ctx, 0, 3, 20, 10, 'rgba(40,40,40,0.12)');
  box(ctx, 0.26, 0.26, 34, STONE);
  box(ctx, 0.3, 0.3, 4, STONE_DARK, { z0: 34 });
};
const beaconStage =
  (stage: number): Form =>
  (ctx, f) => {
    tower(ctx);
    ctx.save();
    ctx.translate(0, -38);
    if (stage <= 1) {
      ctx.scale(0.7, 0.7);
      FORMS.glass[1]!(ctx, f);
    } else if (stage === 2) {
      box(ctx, 0.12, 0.12, 9, [44, 80, 80], { alpha: 0.9 });
      pyramid(ctx, 0.12, 0.12, 9, 5, [24, 20, 30], { overhang: 0.03 });
      glowAt(ctx, 0, -5, 28, 0.35 * f.glow);
    } else {
      box(ctx, 0.15, 0.15, 11, [46, 90, 82], { alpha: 0.95 });
      pyramid(ctx, 0.16, 0.16, 11, 7, [24, 20, 30], { overhang: 0.03 });
      const pulse = 0.85 + 0.15 * Math.sin(f.time * 2.2);
      glowAt(ctx, 0, -6, 40, 0.5 * pulse * f.glow);
      beam(ctx, 0, -6, f, 90);
    }
    ctx.restore();
  };

/** Wood grown in a great tree: a platform, then a hut with a ladder and a little window. */
const treehouseStage =
  (stage: number): Form =>
  (ctx, f) => {
    patch(ctx, 0.36, hsl(f.leafHue, 36, 48 + f.snow * 30));
    ellipse(ctx, 2, 1, 22, 9, 'rgba(30,50,20,0.2)');
    crown(ctx, 0, 0, 12, f);
    if (stage === 0) return;
    // Ladder.
    ctx.strokeStyle = hsl(26, 34, 40);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(7, -18);
    ctx.moveTo(9, 0);
    ctx.lineTo(10, -18);
    for (let y = -3; y > -18; y -= 3) {
      ctx.moveTo(6.2 + -y / 18, y);
      ctx.lineTo(9.2 + -y / 18, y);
    }
    ctx.stroke();
    ctx.save();
    ctx.translate(0, -18);
    box(ctx, 0.26, 0.24, 2, TIMBER);
    if (stage >= 2) {
      const h = stage === 3 ? 10 : 7;
      box(ctx, 0.16, 0.15, h, [30, 38, 66], { z0: 2 });
      pyramid(ctx, 0.18, 0.17, 2 + h, 6, ROOFS[f.variant % ROOFS.length]!, { overhang: 0.03 });
      if (stage === 3) {
        const lit = 0.4 + 0.6 * f.night;
        ctx.fillStyle = hsl(44, 90, 60 + 20 * lit);
        ctx.fillRect(2, -9, 3, 3);
        if (f.night > 0.4) glowAt(ctx, 3.5, -7.5, 16, 0.3 * f.night);
        // Bunting between branches.
        ctx.strokeStyle = 'rgba(80,60,40,0.6)';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(-14, -6);
        ctx.quadraticCurveTo(-7, -1 + f.sway, 0, -4);
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const x = -12 + i * 3.4;
          const y = -4 + Math.sin(i) * 0.8 + f.sway * 0.5;
          ctx.fillStyle = hsl([350, 45, 200, 120][i]!, 70, 64);
          ctx.beginPath();
          ctx.moveTo(x - 1.2, y - 1);
          ctx.lineTo(x + 1.2, y - 1);
          ctx.lineTo(x, y + 1.6);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  };

/** Flower beds next to water become a small park: path, bench and a fountain. */
const park: Form = (ctx, f) => {
  flowerBed(ctx, f, 12, 1, 0.46);
  // Gravel path across the tile.
  ctx.fillStyle = hsl(38, 30, 78 + f.snow * 15);
  const a = P(-0.46, 0.05);
  const b = P(0.46, -0.05);
  const c = P(0.46, 0.12);
  const d = P(-0.46, 0.22);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();
  // Fountain.
  const fo = P(0.18, -0.18);
  ellipse(ctx, fo.x, fo.y, 7, 3.5, hsl(34, 12, 70));
  ellipse(ctx, fo.x, fo.y - 1, 5.5, 2.6, hsl(WATER[0], WATER[1], WATER[2]));
  const t = f.time * f.motion;
  for (let i = 0; i < 3; i++) {
    const k = (t * 1.4 + i / 3) % 1;
    circle(
      ctx,
      fo.x + Math.sin(i * 2.1) * k * 3,
      fo.y - 3 - Math.sin(k * Math.PI) * 6,
      0.8,
      'rgba(220,240,255,0.85)',
    );
  }
  // Bench.
  const be = P(-0.2, 0.32);
  ctx.fillStyle = hsl(26, 34, 44);
  ctx.fillRect(be.x - 5, be.y - 4, 10, 1.6);
  ctx.fillRect(be.x - 5, be.y - 7, 10, 1.2);
  ctx.fillRect(be.x - 4, be.y - 4, 1, 4);
  ctx.fillRect(be.x + 3, be.y - 4, 1, 4);
};

/** A grown house with a vine arbour leaning on its front. */
const pergola: Form = (ctx, f) => {
  FORMS.wood[MAX_STAGE]!(ctx, f);
  ctx.save();
  const p = P(0.3, 0.3);
  ctx.translate(p.x, p.y);
  ctx.scale(0.6, 0.6);
  pergolaFrame(ctx, f, 10, 5, 20);
  ctx.restore();
};

/** A pond fringed with reeds: a clump behind, one in front. */
const marsh: Form = (ctx, f) => {
  const back = P(-0.3, -0.3);
  ctx.save();
  ctx.translate(back.x, back.y);
  reedClump(ctx, f, 10, 18, 4, 0.16);
  ctx.restore();
  FORMS.water[MAX_STAGE]!(ctx, f);
  for (const [u, v] of [
    [0.34, -0.1],
    [-0.1, 0.36],
  ] as const) {
    const p = P(u, v);
    ctx.save();
    ctx.translate(p.x, p.y);
    reedClump(ctx, f, 6, 14, 2, 0.1);
    ctx.restore();
  }
};

const CHALET = [0, 1, 2, 3].map(chaletStage);
const TREEHOUSE = [0, 1, 2, 3].map(treehouseStage);
const BRIDGE = [0, 1, 2, 3].map(bridgeStage);
const BEACON = [0, 1, 2, 3].map(beaconStage);
const STONEHOUSE = FORMS.wood.map(onPlinth);

export function formFor(p: Plant, stage = p.stage): Form {
  switch (p.form) {
    case 'bridge':
      return BRIDGE[stage]!;
    case 'beacon':
      return BEACON[stage]!;
    case 'stonehouse':
      return STONEHOUSE[stage]!;
    case 'treehouse':
      return TREEHOUSE[stage]!;
    case 'chalet':
      return CHALET[stage]!;
    case 'pergola':
      if (stage === MAX_STAGE) return pergola;
      break;
    case 'grotto':
      if (stage === MAX_STAGE) return grotto;
      break;
    case 'marsh':
      if (stage === MAX_STAGE) return marsh;
      break;
    case 'park':
      if (stage === MAX_STAGE) return park;
      break;
    case 'arch':
      if (stage === MAX_STAGE) return arch;
      break;
    case 'pier':
      if (stage === MAX_STAGE) return pier;
      break;
  }
  return FORMS[p.kind][stage]!;
}

export function heightOf(p: Plant, stage = p.stage) {
  if (p.form === 'beacon') return 38 + [12, 20, 22, 30][stage]!;
  if (p.form === 'stonehouse') return PLINTH_H + FORM_HEIGHT.wood[stage]!;
  if (p.form === 'bridge') return 14;
  if (p.form === 'treehouse') return 46;
  if (p.form === 'chalet') return 46;
  if (p.form === 'grotto' && stage === MAX_STAGE) return 28;
  if (p.form === 'arch' && stage === MAX_STAGE) return 50;
  return FORM_HEIGHT[p.kind][stage]!;
}

// ---------- Links: walls and canals ----------

/** A stretch of wall between two neighbouring stones, drawn at the shared edge. */
export function drawWall(ctx: CanvasRenderingContext2D, dx: number, dy: number) {
  const alongU = dx !== 0;
  const ou = dx * 0.5;
  const ov = dy * 0.5;
  const [eu, ev] = alongU ? [0.42, 0.09] : [0.09, 0.42];
  box(ctx, eu, ev, 11, STONE, { ou, ov });
  for (let k = -1; k <= 1; k++) {
    const o = k * 0.28;
    box(ctx, alongU ? 0.06 : 0.09, alongU ? 0.09 : 0.06, 3, STONE_DARK, {
      ou: ou + (alongU ? o : 0),
      ov: ov + (alongU ? 0 : o),
      z0: 11,
    });
  }
}

/** A stone-lined channel of moving water between two tiles. */
export function drawCanal(
  ctx: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  time: number,
  motion: number,
) {
  const alongU = dx !== 0;
  const ou = dx * 0.5;
  const ov = dy * 0.5;
  const [eu, ev] = alongU ? [0.5, 0.16] : [0.16, 0.5];
  const corners = [
    P(ou - eu, ov - ev),
    P(ou + eu, ov - ev),
    P(ou + eu, ov + ev),
    P(ou - eu, ov + ev),
  ];
  ctx.fillStyle = hsl(34, 14, 70);
  ctx.beginPath();
  corners.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y + 1) : ctx.moveTo(c.x, c.y + 1)));
  ctx.closePath();
  ctx.fill();
  const [iu, iv] = alongU ? [0.5, 0.11] : [0.11, 0.5];
  const inner = [
    P(ou - iu, ov - iv),
    P(ou + iu, ov - iv),
    P(ou + iu, ov + iv),
    P(ou - iu, ov + iv),
  ];
  ctx.fillStyle = hsl(196, 52, 64);
  ctx.beginPath();
  inner.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y + 0.5) : ctx.moveTo(c.x, c.y + 0.5)));
  ctx.closePath();
  ctx.fill();
  // Little glints drifting along the flow.
  for (let k = 0; k < 3; k++) {
    const t = (time * 0.35 * Math.max(0.3, motion) + k / 3) % 1;
    const a = P(ou + (alongU ? (t - 0.5) * 0.9 * dx : 0), ov + (alongU ? 0 : (t - 0.5) * 0.9 * dy));
    ctx.fillStyle = `rgba(255,255,255,${(0.7 * Math.sin(t * Math.PI)).toFixed(3)})`;
    ctx.fillRect(a.x - 2.5, a.y, 5, 1);
  }
}
