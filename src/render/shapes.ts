import { TILE_H, TILE_W } from './iso';
import { hsl } from './palette';

/** Screen offset of a point (u, v) in tile units relative to the tile centre. */
export const P = (u: number, v: number) => ({
  x: (u - v) * (TILE_W / 2),
  y: (u + v) * (TILE_H / 2),
});

export type Hsl = [number, number, number];

/** 0..1 snow resting on roofs; set per frame by the plant layer. */
let roofSnow = 0;
export const setRoofSnow = (k: number) => (roofSnow = k);

function poly(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0]!.x, pts[0]!.y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]!.x, pts[i]!.y);
  ctx.closePath();
  ctx.fill();
}

/**
 * Isometric box with half extents eu (along gx) and ev (along gy), in tile units,
 * standing on (ou, ov) and rising from z0 to z0 + h pixels. Light from the top-left.
 */
export function box(
  ctx: CanvasRenderingContext2D,
  eu: number,
  ev: number,
  h: number,
  c: Hsl,
  opts: { ou?: number; ov?: number; z0?: number; alpha?: number; top?: Hsl } = {},
) {
  const { ou = 0, ov = 0, z0 = 0, alpha = 1 } = opts;
  const B = P(ou - eu, ov - ev);
  const R = P(ou + eu, ov - ev);
  const F = P(ou + eu, ov + ev);
  const L = P(ou - eu, ov + ev);
  const lo = (p: { x: number; y: number }) => ({ x: p.x, y: p.y - z0 });
  const hi = (p: { x: number; y: number }) => ({ x: p.x, y: p.y - z0 - h });
  const [hh, s, l] = c;
  poly(ctx, [lo(L), lo(F), hi(F), hi(L)], hsl(hh, s, l - 8, alpha));
  poly(ctx, [lo(F), lo(R), hi(R), hi(F)], hsl(hh, s * 0.9, l - 18, alpha));
  const t = opts.top ?? c;
  poly(ctx, [hi(B), hi(R), hi(F), hi(L)], hsl(t[0], t[1], t[2] + 4, alpha));
}

/** Four-sided pyramid roof over a box footprint. */
export function pyramid(
  ctx: CanvasRenderingContext2D,
  eu: number,
  ev: number,
  z0: number,
  rh: number,
  c: Hsl,
  opts: { ou?: number; ov?: number; alpha?: number; overhang?: number } = {},
) {
  const { ou = 0, ov = 0, alpha = 1, overhang = 0.04 } = opts;
  const e = (p: { x: number; y: number }) => ({ x: p.x, y: p.y - z0 });
  const L = e(P(ou - eu - overhang, ov + ev + overhang));
  const F = e(P(ou + eu + overhang, ov + ev + overhang));
  const R = e(P(ou + eu + overhang, ov - ev - overhang));
  const B = e(P(ou - eu - overhang, ov - ev - overhang));
  const c0 = P(ou, ov);
  const apex = { x: c0.x, y: c0.y - z0 - rh };
  const [h, s0, l0] = c;
  // Snow pales the roof toward white.
  const s = s0 * (1 - roofSnow * 0.85);
  const l = l0 + (93 - l0) * roofSnow;
  poly(ctx, [B, R, apex], hsl(h, s, l + 6, alpha));
  poly(ctx, [L, B, apex], hsl(h, s, l + 2, alpha));
  poly(ctx, [L, F, apex], hsl(h, s, l - 4, alpha));
  poly(ctx, [F, R, apex], hsl(h, s * 0.9, l - 14, alpha));
}

/** A rectangle painted on the left (+v) or right (+u) face of a box: doors, windows. */
export function faceRect(
  ctx: CanvasRenderingContext2D,
  face: 'L' | 'R',
  eu: number,
  ev: number,
  a0: number,
  a1: number,
  z0: number,
  z1: number,
  fill: string,
) {
  // a in [0, 1] along the face from its left end to its right end.
  const along = (a: number) => (face === 'L' ? P(-eu + 2 * eu * a, ev) : P(eu, ev - 2 * ev * a));
  const p0 = along(a0);
  const p1 = along(a1);
  poly(
    ctx,
    [
      { x: p0.x, y: p0.y - z0 },
      { x: p1.x, y: p1.y - z0 },
      { x: p1.x, y: p1.y - z1 },
      { x: p0.x, y: p0.y - z1 },
    ],
    fill,
  );
}

export function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Flat diamond patch on the ground (lawns, puddles' rims). */
export function patch(ctx: CanvasRenderingContext2D, e: number, fill: string, lift = 0.6) {
  poly(
    ctx,
    [P(-e, -e), P(e, -e), P(e, e), P(-e, e)].map((p) => ({ x: p.x, y: p.y - lift })),
    fill,
  );
}
