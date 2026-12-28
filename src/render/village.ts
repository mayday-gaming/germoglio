import { SPECIES, type Species } from '../sim/animals';
import { FOLK } from '../sim/folk';
import type { Good } from '../sim/items';
import { PROJECTS, type ProjectId, type Site } from '../sim/projects';
import { SHOPS, type ShopId } from '../sim/shops';
import type { Sim } from '../sim/sim';
import { isWater, tileAt } from '../world/island';
import { depth, isoX, isoY, TILE_H, TILE_W, viewDir } from './iso';
import type { Drawable } from './life';
import { hsl } from './palette';
import { box, circle, ellipse, P, pyramid, type Hsl } from './shapes';
import { surfaceLevel } from './terrain';

/**
 * The newer life of the village: paths, shop signs, building sites,
 * wild animals and the named villagers.
 */

type C = CanvasRenderingContext2D;
type View = { minX: number; maxX: number; minY: number; maxY: number };

function center(sim: Sim, gx: number, gy: number) {
  const t = tileAt(sim.island, gx, gy);
  const lvl = t ? surfaceLevel(t.level, isWater(t.kind)) : 0;
  return { x: isoX(gx, gy), y: isoY(gx, gy, lvl) };
}

// ---------- Paths ----------

/** Flat stepping-stone paths, with joints toward neighbouring path tiles. */
export function drawPaths(ctx: C, sim: Sim, view: View, season: string) {
  const paths = sim.paths;
  if (!paths.tiles.size) return;
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  const snow = season === 'winter';
  for (const k of paths.tiles) {
    const gx = k % sim.size;
    const gy = Math.floor(k / sim.size);
    const c = center(sim, gx, gy);
    if (
      c.x < view.minX - 40 ||
      c.x > view.maxX + 40 ||
      c.y < view.minY - 30 ||
      c.y > view.maxY + 30
    )
      continue;
    ctx.save();
    ctx.translate(c.x, c.y);
    // A soft earth bed under the stones.
    ctx.fillStyle = snow ? 'rgba(200,205,215,0.55)' : 'rgba(150,120,85,0.35)';
    ctx.beginPath();
    ctx.moveTo(0, -hh * 0.42);
    ctx.lineTo(hw * 0.42, 0);
    ctx.lineTo(0, hh * 0.42);
    ctx.lineTo(-hw * 0.42, 0);
    ctx.closePath();
    ctx.fill();
    for (const [dx, dy] of paths.joints(gx, gy)) {
      const [vx, vy] = viewDir(dx, dy);
      const a = P(vx * 0.5, vy * 0.5);
      ctx.strokeStyle = snow ? 'rgba(200,205,215,0.55)' : 'rgba(150,120,85,0.35)';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(a.x, a.y);
      ctx.stroke();
    }
    // Stepping stones.
    const stones: [number, number, number][] = [
      [-0.12, -0.1, 4.2],
      [0.14, 0.05, 3.6],
      [-0.02, 0.18, 3.2],
    ];
    for (const [dx, dy] of paths.joints(gx, gy)) {
      const [vx, vy] = viewDir(dx, dy);
      stones.push([vx * 0.36, vy * 0.36, 3]);
    }
    for (const [u, v, r] of stones) {
      const p = P(u, v);
      ellipse(ctx, p.x, p.y + 0.8, r, r * 0.5, 'rgba(60,50,40,0.25)');
      ellipse(
        ctx,
        p.x,
        p.y,
        r,
        r * 0.5,
        snow ? hsl(210, 10, 92) : hsl(36, 12, 72 + ((gx + gy) % 3) * 3),
      );
    }
    ctx.restore();
  }
}

// ---------- Shop signs ----------

const SHOP_HUE: Record<ShopId, number> = {
  bakery: 32,
  press: 285,
  honey: 44,
  lanterns: 22,
  herbs: 120,
};

/** A tiny picture of each good, centred on (x, y). */
export function goodGlyph(ctx: C, good: Good, x: number, y: number, r: number) {
  switch (good) {
    case 'bread':
      ellipse(ctx, x, y, r, r * 0.6, hsl(32, 62, 56));
      ctx.strokeStyle = hsl(30, 50, 76);
      ctx.lineWidth = r * 0.18;
      for (const k of [-0.4, 0, 0.4]) {
        ctx.beginPath();
        ctx.moveTo(x + k * r - r * 0.12, y - r * 0.3);
        ctx.lineTo(x + k * r + r * 0.12, y + r * 0.3);
        ctx.stroke();
      }
      break;
    case 'juice':
      for (let i = 0; i < 6; i++)
        circle(
          ctx,
          x + ((i % 3) - 1) * r * 0.45 + (i > 2 ? r * 0.22 : 0),
          y - r * 0.4 + Math.floor(i / 3) * r * 0.5,
          r * 0.3,
          hsl(285, 40, 44),
        );
      circle(ctx, x, y + r * 0.55, r * 0.3, hsl(285, 40, 40));
      break;
    case 'honey':
      ctx.fillStyle = hsl(44, 80, 52);
      ctx.fillRect(x - r * 0.6, y - r * 0.4, r * 1.2, r * 1.1);
      ctx.fillStyle = hsl(30, 40, 92);
      ctx.fillRect(x - r * 0.7, y - r * 0.7, r * 1.4, r * 0.35);
      break;
    case 'lantern':
      ellipse(ctx, x, y + r * 0.1, r * 0.85, r * 0.75, hsl(26, 78, 54));
      ctx.fillStyle = hsl(50, 100, 72);
      ctx.fillRect(x - r * 0.4, y - r * 0.05, r * 0.25, r * 0.2);
      ctx.fillRect(x + r * 0.15, y - r * 0.05, r * 0.25, r * 0.2);
      ctx.fillStyle = hsl(100, 30, 34);
      ctx.fillRect(x - r * 0.08, y - r * 0.85, r * 0.16, r * 0.3);
      break;
    case 'tea':
      ctx.fillStyle = hsl(120, 34, 46);
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.5, r, 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hsl(120, 30, 70);
      ctx.lineWidth = r * 0.12;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.5, y + r * 0.5);
      ctx.lineTo(x + r * 0.5, y - r * 0.5);
      ctx.stroke();
      break;
  }
}

/** A striped awning and a hanging sign on a house that has become a shop. */
export function drawShopSign(ctx: C, shop: ShopId, time: number, motion: number) {
  const hue = SHOP_HUE[shop];
  // Awning over the front-right face.
  const a = P(0.24, 0.3);
  ctx.save();
  ctx.translate(a.x, a.y - 13);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? 'hsl(40, 40%, 94%)' : hsl(hue, 55, 52);
    ctx.beginPath();
    const x0 = -9 + i * 4.5;
    ctx.moveTo(x0, -2 - i * 2.2);
    ctx.lineTo(x0 + 4.5, -2 - (i + 1) * 2.2);
    ctx.lineTo(x0 + 6.5, 2 - (i + 1) * 2.2);
    ctx.lineTo(x0 + 2, 2 - i * 2.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // A round sign swinging gently on a little arm.
  const s = P(0.42, 0.14);
  const sw = Math.sin(time * 1.4) * 0.12 * motion;
  ctx.save();
  ctx.translate(s.x, s.y - 20);
  ctx.strokeStyle = hsl(24, 30, 30);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(3, -1.5);
  ctx.stroke();
  ctx.rotate(sw);
  ctx.beginPath();
  ctx.moveTo(1.5, -1);
  ctx.lineTo(1.5, 2);
  ctx.stroke();
  circle(ctx, 1.5, 6.5, 5, 'hsl(40, 45%, 95%)');
  ctx.strokeStyle = hsl(hue, 45, 40);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(1.5, 6.5, 5, 0, Math.PI * 2);
  ctx.stroke();
  goodGlyph(ctx, SHOPS.find((d) => d.id === shop)!.good, 1.5, 6.5, 2.8);
  ctx.restore();
}

// ---------- Building sites ----------

const STONE: Hsl = [36, 10, 74];
const WOOD: Hsl = [26, 36, 48];

function scaffold(ctx: C, h: number, time: number, motion: number) {
  for (const [u, v] of [
    [-0.38, -0.38],
    [0.38, -0.38],
    [-0.38, 0.38],
    [0.38, 0.38],
  ] as const)
    box(ctx, 0.02, 0.02, h, WOOD, { ou: u, ov: v });
  for (let z = 8; z < h; z += 10) {
    box(ctx, 0.38, 0.015, 1, WOOD, { ov: -0.38, z0: z });
    box(ctx, 0.015, 0.38, 1, WOOD, { ou: -0.38, z0: z });
  }
  // A little crane arm turning slowly.
  const a = time * 0.3 * motion;
  const top = -h - 6;
  ctx.strokeStyle = hsl(44, 70, 50);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, top);
  ctx.lineTo(Math.cos(a) * 18, top + Math.sin(a) * 6);
  ctx.stroke();
}

/** The finished buildings. */
function building(ctx: C, id: ProjectId, f: { time: number; night: number; motion: number }) {
  const lit = 0.3 + 0.7 * f.night;
  switch (id) {
    case 'fountain': {
      box(ctx, 0.42, 0.42, 5, STONE);
      ellipse(ctx, 0, -6, 17, 8.5, hsl(196, 50, 66));
      box(ctx, 0.08, 0.08, 14, STONE);
      ellipse(ctx, 0, -20, 7, 3.5, hsl(196, 50, 70));
      for (let i = 0; i < 6; i++) {
        const k = ((f.time * 0.9 + i / 6) % 1) * f.motion;
        const ang = (i / 6) * Math.PI * 2;
        circle(
          ctx,
          Math.cos(ang) * (2 + k * 9),
          -22 + k * 14 - Math.sin(k * Math.PI) * 6,
          1,
          'rgba(230,248,255,0.9)',
        );
      }
      break;
    }
    case 'market': {
      box(ctx, 0.4, 0.4, 2, STONE);
      for (const [u, v] of [
        [-0.34, -0.34],
        [0.34, -0.34],
        [-0.34, 0.34],
        [0.34, 0.34],
      ] as const)
        box(ctx, 0.03, 0.03, 16, WOOD, { ou: u, ov: v, z0: 2 });
      pyramid(ctx, 0.46, 0.46, 18, 10, [8, 50, 52], { overhang: 0.02 });
      for (let i = 0; i < 3; i++) {
        const p = P(-0.2 + i * 0.2, 0.1);
        box(ctx, 0.08, 0.06, 5, [36, 40, 70], { ou: -0.2 + i * 0.2, ov: 0.1, z0: 2 });
        circle(ctx, p.x, p.y - 9, 2, hsl([30, 280, 44][i]!, 60, 55));
      }
      break;
    }
    case 'belltower': {
      box(ctx, 0.22, 0.22, 44, STONE);
      ctx.fillStyle = hsl(210, 20, 22);
      const w = P(0.22, 0);
      ctx.fillRect(w.x - 3, w.y - 40, 4, 8);
      circle(ctx, 2, -36 + Math.sin(f.time * 2) * 0.6 * f.motion, 2.6, hsl(44, 70, 52));
      pyramid(ctx, 0.26, 0.26, 44, 16, [10, 40, 44], { overhang: 0.02 });
      break;
    }
    case 'library': {
      box(ctx, 0.42, 0.34, 20, [40, 30, 84]);
      for (const k of [-0.24, 0, 0.24]) box(ctx, 0.03, 0.03, 20, [40, 20, 94], { ou: k, ov: 0.36 });
      pyramid(ctx, 0.46, 0.38, 20, 9, [200, 18, 42], { overhang: 0.02 });
      const d = P(0.2, 0.34);
      ctx.fillStyle = hsl(44, 90, 50 + 25 * lit);
      ctx.fillRect(d.x - 2, d.y - 15, 4, 6);
      break;
    }
    case 'theatre': {
      // A half ring of stone steps around a little stage.
      for (let r = 0; r < 3; r++) {
        ctx.fillStyle = hsl(36, 10, 70 - r * 4);
        ctx.beginPath();
        ctx.ellipse(0, -r * 3, 24 - r * 5, 12 - r * 2.5, 0, Math.PI, 0);
        ctx.fill();
      }
      box(ctx, 0.18, 0.12, 4, WOOD, { ov: 0.2 });
      box(ctx, 0.16, 0.02, 12, [350, 50, 46], { ov: 0.1, z0: 4 });
      if (f.night > 0.3)
        for (const x of [-10, 10]) {
          circle(ctx, x, -14, 1.6, hsl(44, 100, 75));
        }
      break;
    }
    case 'greatlight': {
      box(ctx, 0.3, 0.3, 8, STONE);
      for (let k = 0; k < 4; k++)
        box(ctx, 0.2 - k * 0.02, 0.2 - k * 0.02, 12, k % 2 ? [0, 0, 96] : [4, 60, 52], {
          z0: 8 + k * 12,
        });
      box(ctx, 0.12, 0.12, 8, [48, 40, 86], { z0: 56 });
      pyramid(ctx, 0.14, 0.14, 64, 7, [4, 60, 44]);
      circle(ctx, 0, -60, 3.5, hsl(48, 100, 60 + 30 * lit));
      if (f.night > 0.2) {
        const a = f.time * 0.8 * f.motion;
        ctx.save();
        ctx.globalAlpha = 0.35 * f.night;
        ctx.fillStyle = 'hsl(50, 100%, 85%)';
        ctx.beginPath();
        ctx.moveTo(0, -60);
        ctx.lineTo(Math.cos(a) * 140, -60 + Math.sin(a) * 40 - 12);
        ctx.lineTo(Math.cos(a) * 140, -60 + Math.sin(a) * 40 + 12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }
  }
}

/** Height of a site, for sorting and the tap target. */
const SITE_H: Record<ProjectId, number> = {
  fountain: 24,
  market: 30,
  belltower: 62,
  library: 30,
  theatre: 18,
  greatlight: 70,
};

export function siteDrawables(sim: Sim, time: number, night: number, motion: number): Drawable[] {
  return sim.projects.sites.map((x: Site) => {
    const c = center(sim, x.gx, x.gy);
    const def = PROJECTS.find((p) => p.id === x.id)!;
    const total = def.phases.length;
    const done = x.phase >= total;
    return {
      d: depth(x.gx, x.gy) + 0.1,
      draw: (ctx: C) => {
        ctx.save();
        ctx.translate(c.x, c.y);
        ellipse(ctx, 2, 2, 24, 11, 'rgba(40,40,30,0.18)');
        if (done) building(ctx, x.id, { time, night, motion });
        else {
          // Foundations, then the building rising a third at a time behind scaffolding.
          box(ctx, 0.44, 0.44, 2, [36, 14, 66]);
          const k = x.phase / total;
          if (k > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(-40, -SITE_H[x.id] * k - 4, 80, SITE_H[x.id] * k + 30);
            ctx.clip();
            ctx.globalAlpha *= 0.9;
            building(ctx, x.id, { time, night, motion: 0 });
            ctx.restore();
          }
          scaffold(ctx, Math.max(16, SITE_H[x.id] * (k + 0.34)), time, motion);
          // Little stacked crates of what is still needed.
          box(ctx, 0.08, 0.08, 4, WOOD, { ou: 0.3, ov: 0.32 });
          box(ctx, 0.06, 0.06, 3, STONE, { ou: 0.18, ov: 0.36 });
        }
        ctx.restore();
      },
    };
  });
}

// ---------- Wild animals ----------

function frog(ctx: C, x: number, y: number, t: number) {
  const hop = Math.max(0, Math.sin(t * 2.2)) * 3;
  ellipse(ctx, x, y + 0.5, 3, 1.2, 'rgba(0,0,0,0.18)');
  ellipse(ctx, x, y - 2 - hop, 3, 2.2, hsl(100, 45, 42));
  circle(ctx, x - 1.4, y - 4 - hop, 0.9, hsl(60, 60, 80));
  circle(ctx, x + 1.4, y - 4 - hop, 0.9, hsl(60, 60, 80));
}
function fox(ctx: C, x: number, y: number, t: number, face: number) {
  ellipse(ctx, x, y + 0.5, 6, 2, 'rgba(0,0,0,0.18)');
  ellipse(ctx, x, y - 4, 5, 2.6, hsl(22, 75, 52));
  ctx.fillStyle = hsl(22, 75, 52);
  ctx.beginPath();
  ctx.moveTo(x - face * 5, y - 4);
  ctx.quadraticCurveTo(x - face * 10, y - 8 - Math.sin(t * 3) * 1.5, x - face * 9, y - 2);
  ctx.fill();
  circle(ctx, x - face * 8.6, y - 2.6, 1.2, '#fff');
  circle(ctx, x + face * 5, y - 6, 2.4, hsl(22, 75, 54));
  ctx.beginPath();
  ctx.moveTo(x + face * 4, y - 8);
  ctx.lineTo(x + face * 5, y - 11);
  ctx.lineTo(x + face * 6, y - 8);
  ctx.fill();
  for (const k of [-3, 3]) {
    ctx.fillStyle = hsl(20, 30, 20);
    ctx.fillRect(x + k, y - 2, 1, 2);
  }
}
function deer(ctx: C, x: number, y: number, t: number, face: number) {
  ellipse(ctx, x, y + 0.5, 7, 2.4, 'rgba(0,0,0,0.18)');
  for (const k of [-4, -2, 2, 4]) {
    ctx.fillStyle = hsl(26, 40, 30);
    ctx.fillRect(x + k, y - 6, 1, 6);
  }
  ellipse(ctx, x, y - 8, 6, 3, hsl(28, 48, 46));
  const nod = Math.sin(t * 0.8) > 0.6 ? 3 : 0;
  ellipse(ctx, x + face * 6, y - 13 + nod, 2.2, 1.8, hsl(28, 48, 46));
  ctx.fillStyle = hsl(28, 48, 46);
  ctx.fillRect(x + face * 4.5, y - 13 + nod, 1.5, 5);
  ctx.strokeStyle = hsl(30, 30, 72);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x + face * 6, y - 14 + nod);
  ctx.lineTo(x + face * 5, y - 19 + nod);
  ctx.lineTo(x + face * 3.5, y - 20 + nod);
  ctx.moveTo(x + face * 5.5, y - 17 + nod);
  ctx.lineTo(x + face * 7.5, y - 19 + nod);
  ctx.stroke();
}
function hedgehog(ctx: C, x: number, y: number, t: number, face: number) {
  const walk = Math.sin(t * 1.2) * 2;
  x += walk;
  ellipse(ctx, x, y + 0.5, 4, 1.4, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = hsl(28, 30, 32);
  ctx.beginPath();
  ctx.ellipse(x, y - 2.5, 4, 2.8, 0, Math.PI, 0);
  ctx.fill();
  for (let i = -3; i <= 3; i++) {
    ctx.strokeStyle = hsl(30, 20, 22);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(x + i, y - 3);
    ctx.lineTo(x + i * 1.3, y - 5.5);
    ctx.stroke();
  }
  circle(ctx, x + face * 4, y - 1.5, 1.4, hsl(30, 30, 62));
}
function owl(ctx: C, x: number, y: number, t: number) {
  const blink = Math.sin(t * 0.9) > 0.95;
  ellipse(ctx, x, y, 3, 4, hsl(30, 30, 44));
  circle(ctx, x, y - 4, 2.6, hsl(30, 30, 48));
  if (!blink) {
    circle(ctx, x - 1.1, y - 4.2, 0.9, hsl(48, 100, 70));
    circle(ctx, x + 1.1, y - 4.2, 0.9, hsl(48, 100, 70));
  }
}
function heron(ctx: C, x: number, y: number, t: number, face: number) {
  const dip = Math.sin(t * 0.5) > 0.7 ? 4 : 0;
  ctx.strokeStyle = hsl(30, 10, 40);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x - 1, y);
  ctx.lineTo(x - 1, y - 7);
  ctx.moveTo(x + 1, y);
  ctx.lineTo(x + 1, y - 7);
  ctx.stroke();
  ellipse(ctx, x, y - 9, 4, 2.4, hsl(210, 10, 88));
  ctx.strokeStyle = hsl(210, 10, 88);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + face * 2, y - 10);
  ctx.quadraticCurveTo(x + face * 3, y - 16 + dip, x + face * 4, y - 17 + dip);
  ctx.stroke();
  ctx.strokeStyle = hsl(40, 80, 50);
  ctx.beginPath();
  ctx.moveTo(x + face * 4, y - 17 + dip);
  ctx.lineTo(x + face * 7, y - 16 + dip);
  ctx.stroke();
}
function squirrel(ctx: C, x: number, y: number, t: number, face: number) {
  const hop = Math.max(0, Math.sin(t * 3)) * 2.5;
  ellipse(ctx, x, y + 0.5, 3, 1.1, 'rgba(0,0,0,0.18)');
  ellipse(ctx, x, y - 3 - hop, 2.2, 2.6, hsl(20, 60, 44));
  circle(ctx, x + face * 1.8, y - 6 - hop, 1.6, hsl(20, 60, 46));
  ctx.fillStyle = hsl(22, 60, 50);
  ctx.beginPath();
  ctx.ellipse(x - face * 2.8, y - 6 - hop, 1.8, 3.8, -face * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

export function wildlifeDrawables(
  sim: Sim,
  time: number,
  night: number,
  motion: number,
): Drawable[] {
  const out: Drawable[] = [];
  for (const a of sim.animals.animals.values()) {
    if (!sim.animals.present(a.species)) continue;
    const nightly = SPECIES[a.species].night;
    if (nightly && night < 0.35) continue;
    const c = center(sim, a.gx, a.gy);
    const t = time * motion + a.gx * 1.3;
    // Each one strolls slowly around its home.
    const ang = t * 0.15 + a.gy;
    const r = a.species === 'owl' ? 0 : 0.55;
    const u = Math.cos(ang) * r;
    const v = Math.sin(ang) * r;
    const o = P(u + 0.5, v + 0.2);
    const x = c.x + o.x;
    const y = c.y + o.y;
    const face = Math.cos(ang + Math.PI / 2) - Math.sin(ang + Math.PI / 2) >= 0 ? 1 : -1;
    const sp: Species = a.species;
    out.push({
      d: depth(a.gx + u + 0.5, a.gy + v + 0.2) + 0.3,
      x,
      y: y - 4,
      draw: (ctx) => {
        switch (sp) {
          case 'frog':
            frog(ctx, x, y, t);
            break;
          case 'fox':
            fox(ctx, x, y, t, face);
            break;
          case 'deer':
            deer(ctx, x, y, t, face);
            break;
          case 'hedgehog':
            hedgehog(ctx, x, y, t, face);
            break;
          case 'owl':
            owl(ctx, c.x + 6, c.y - 30, t);
            break;
          case 'heron':
            heron(ctx, x, y, t, face);
            break;
          case 'squirrel':
            squirrel(ctx, x, y, t, face);
            break;
          case 'fireflies':
            for (let i = 0; i < 9; i++) {
              const a2 = t * 0.7 + i * 0.9;
              const fx = c.x + Math.cos(a2) * (8 + (i % 3) * 5);
              const fy = c.y - 10 - (i % 4) * 4 + Math.sin(a2 * 1.3) * 3;
              const on = 0.5 + 0.5 * Math.sin(t * 3 + i);
              circle(ctx, fx, fy, 1 + on * 0.6, `hsla(70, 100%, 75%, ${(night * on).toFixed(3)})`);
            }
            break;
        }
      },
    });
  }
  return out;
}

// ---------- Named villagers ----------

export function folkDrawables(
  sim: Sim,
  time: number,
  motion: number,
  zoom: number,
  names: (id: string) => string,
): Drawable[] {
  const out: Drawable[] = [];
  for (const r of sim.folk.residents.values()) {
    const home = sim.plants.get(r.house);
    if (!home) continue;
    const def = FOLK.find((f) => f.id === r.id)!;
    const c = center(sim, home.gx, home.gy);
    // They stand on their doorstep, pacing a little.
    const pace = Math.sin(time * 0.4 * motion + r.house) * 0.12;
    const o = P(0.42 + pace, 0.5);
    const x = c.x + o.x;
    const y = c.y + o.y;
    const ready = !!sim.folk.current(r);
    out.push({
      d: depth(home.gx, home.gy) + 0.6,
      x,
      y: y - 6,
      draw: (ctx) => {
        ellipse(ctx, x, y, 3.4, 1.5, 'rgba(30,40,30,0.22)');
        ctx.fillStyle = hsl(220, 20, 30);
        ctx.fillRect(x - 1.5, y - 4, 1.2, 4);
        ctx.fillRect(x + 0.3, y - 4, 1.2, 4);
        ctx.fillStyle = hsl(def.hue, 45, 55);
        ctx.fillRect(x - 2.4, y - 9, 4.8, 5.5);
        circle(ctx, x, y - 11, 2.2, hsl(28, 50, 76));
        // A wide hat in their colour.
        ellipse(ctx, x, y - 12.6, 3.8, 1.2, hsl(def.hue, 55, 40));
        ctx.fillStyle = hsl(def.hue, 55, 40);
        ctx.fillRect(x - 1.8, y - 15, 3.6, 2.5);
        if (ready) {
          // Something to ask: a small bubble with an exclamation.
          const bob = Math.sin(time * 2.4) * 1.5 * motion;
          circle(ctx, x + 6, y - 22 + bob, 4.4, 'rgba(255,255,255,0.95)');
          ctx.fillStyle = hsl(def.hue, 60, 42);
          ctx.fillRect(x + 5.4, y - 25 + bob, 1.3, 4);
          ctx.fillRect(x + 5.4, y - 20 + bob, 1.3, 1.3);
        }
        if (zoom > 1.25) {
          ctx.font = '600 6px system-ui, sans-serif';
          ctx.textAlign = 'center';
          const label = names(r.id);
          const w = ctx.measureText(label).width + 6;
          ctx.fillStyle = 'rgba(255,253,246,0.9)';
          ctx.beginPath();
          ctx.roundRect(x - w / 2, y + 2, w, 8, 4);
          ctx.fill();
          ctx.fillStyle = hsl(def.hue, 40, 30);
          ctx.fillText(label, x, y + 8);
        }
      },
    });
  }
  return out;
}

/** Floating good rising from a shop when it makes one. */
export interface Puff {
  x: number;
  y: number;
  good: Good;
  t: number;
}

export function drawPuffs(ctx: C, puffs: Puff[], dt: number) {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i]!;
    p.t += dt;
    if (p.t > 2.2) {
      puffs.splice(i, 1);
      continue;
    }
    const k = p.t / 2.2;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - k) * 2);
    circle(ctx, p.x, p.y - 30 - k * 26, 6, 'rgba(255,253,246,0.92)');
    goodGlyph(ctx, p.good, p.x, p.y - 30 - k * 26, 3.6);
    ctx.restore();
  }
}
