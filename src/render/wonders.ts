import type { Plant, Sim } from '../sim/sim';
import type { Wonder } from '../sim/wonders';
import { tileAt } from '../world/island';
import { depth, isoX, isoY, LEVEL_H, TILE_H, TILE_W } from './iso';
import type { Drawable } from './life';
import { heightOf } from './specials';

/**
 * What a wonder adds on top of the plants that make it: a crystal dome,
 * strings of lights, banners, bunting, a golden halo. Drawn as extra
 * depth-sorted items so the plants in front still cover them.
 */

interface Pt {
  x: number;
  y: number;
}

function topOf(sim: Sim, k: number): Pt & { h: number } {
  const gx = k % sim.size;
  const gy = Math.floor(k / sim.size);
  const lvl = (tileAt(sim.island, gx, gy)?.level ?? 0) * LEVEL_H;
  const p = sim.plants.get(k);
  return { x: isoX(gx, gy), y: isoY(gx, gy) - lvl, h: p ? heightOf(p as Plant) : 0 };
}

function centre(sim: Sim, w: Wonder): Pt {
  const lvl = (tileAt(sim.island, Math.round(w.cx), Math.round(w.cy))?.level ?? 0) * LEVEL_H;
  return { x: isoX(w.cx, w.cy), y: isoY(w.cx, w.cy) - lvl };
}

/** A sagging string between two points, with glowing bulbs. */
function lights(
  ctx: CanvasRenderingContext2D,
  a: Pt,
  b: Pt,
  sag: number,
  night: number,
  time: number,
  hues: number[],
  flags = false,
) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2 + sag;
  ctx.strokeStyle = 'rgba(70,55,45,0.55)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(mx, my, b.x, b.y);
  ctx.stroke();
  const n = 6;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * mx + t * t * b.x;
    const y = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * my + t * t * b.y;
    const hue = hues[i % hues.length]!;
    if (flags) {
      const sw = Math.sin(time * 2 + i) * 0.6;
      ctx.fillStyle = `hsl(${hue},70%,62%)`;
      ctx.beginPath();
      ctx.moveTo(x - 1.6, y);
      ctx.lineTo(x + 1.6, y);
      ctx.lineTo(x + sw, y + 3.4);
      ctx.fill();
    } else {
      const tw = 0.75 + 0.25 * Math.sin(time * 3 + i * 1.7);
      if (night > 0.2) {
        ctx.fillStyle = `hsla(${hue},90%,70%,${(0.25 * night * tw).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y + 1, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = `hsl(${hue},${night > 0.2 ? 95 : 60}%,${night > 0.2 ? 75 : 60}%)`;
      ctx.beginPath();
      ctx.arc(x, y + 1, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
  ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.25, y - r * 0.25);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + r * 0.25, y + r * 0.25);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.25, y + r * 0.25);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - r * 0.25, y - r * 0.25);
  ctx.closePath();
  ctx.fill();
}

export function wonderDrawables(sim: Sim, time: number, night: number, motion: number): Drawable[] {
  const out: Drawable[] = [];
  const t = time * motion;
  for (const w of sim.wonders.list) {
    const c = centre(sim, w);
    const born = Math.min(1, (sim.tick - w.since) / 40);
    const d = depth(w.cx, w.cy);
    switch (w.id) {
      case 'crystal': {
        out.push({
          d: d + 1.2,
          draw: (ctx) => {
            const rx = TILE_W * 0.95;
            const ry = TILE_H * 0.95;
            const h = 74 * born;
            ctx.save();
            ctx.translate(c.x, c.y);
            const g = ctx.createLinearGradient(0, -h, 0, 0);
            g.addColorStop(0, 'rgba(220,250,255,0.26)');
            g.addColorStop(1, 'rgba(160,220,240,0.08)');
            ctx.fillStyle = g;
            ctx.strokeStyle = 'rgba(255,255,255,0.55)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
            ctx.bezierCurveTo(-rx, -h * 0.75, -rx * 0.55, -h, 0, -h);
            ctx.bezierCurveTo(rx * 0.55, -h, rx, -h * 0.75, rx, 0);
            ctx.fill();
            ctx.stroke();
            // Ribs.
            ctx.strokeStyle = 'rgba(255,255,255,0.28)';
            for (const k of [-0.5, 0, 0.5]) {
              ctx.beginPath();
              ctx.moveTo(rx * k * 1.6, ry * Math.sqrt(1 - (k * 0.8) ** 2) * 0.9);
              ctx.quadraticCurveTo(rx * k * 1.2, -h * 0.9, 0, -h);
              ctx.stroke();
            }
            // A glint sliding over the glass.
            const gl = (t * 0.25) % 1.6;
            if (gl < 1) {
              ctx.strokeStyle = `rgba(255,255,255,${(0.5 * Math.sin(gl * Math.PI)).toFixed(3)})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(
                0,
                -h * 0.35,
                h * 0.62,
                Math.PI * (1.1 + gl * 0.5),
                Math.PI * (1.25 + gl * 0.5),
              );
              ctx.stroke();
            }
            for (let i = 0; i < 5; i++) {
              const ph = (t * 0.4 + i / 5) % 1;
              sparkle(
                ctx,
                Math.sin(i * 2.3) * rx * 0.6,
                -h * (0.2 + 0.6 * ph),
                2.4,
                0.7 * Math.sin(ph * Math.PI),
              );
            }
            ctx.restore();
          },
        });
        break;
      }
      case 'ring': {
        const tops = w.tiles.slice(1).map((k) => {
          const p = topOf(sim, k);
          return { x: p.x, y: p.y - 30 };
        });
        // Order the trees around the pond so the string goes round.
        tops.sort((a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x));
        out.push({
          d: d + 1.6,
          draw: (ctx) => {
            ctx.globalAlpha = born;
            for (let i = 0; i < tops.length; i++)
              lights(ctx, tops[i]!, tops[(i + 1) % tops.length]!, 6, night, t, [44, 30, 52, 20]);
            // Fireflies over the water at night.
            if (night > 0.3)
              for (let i = 0; i < 8; i++) {
                const a = t * 0.3 + i * 0.8;
                const x = c.x + Math.cos(a) * (12 + (i % 3) * 8);
                const y = c.y - 12 + Math.sin(a * 1.3) * 6 - (i % 4) * 3;
                ctx.fillStyle = `hsla(70,90%,70%,${(0.6 * night * (0.5 + 0.5 * Math.sin(t * 4 + i))).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(x, y, 1.3, 0, Math.PI * 2);
                ctx.fill();
              }
            ctx.globalAlpha = 1;
          },
        });
        break;
      }
      case 'mill': {
        for (const k of w.tiles.slice(1)) {
          const p = topOf(sim, k);
          const gx = k % sim.size;
          const gy = Math.floor(k / sim.size);
          out.push({
            d: depth(gx, gy) + 0.4,
            draw: (ctx) => {
              const top = p.y - p.h;
              ctx.strokeStyle = 'hsl(26,30%,34%)';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(p.x, top + 2);
              ctx.lineTo(p.x, top - 16 * born);
              ctx.stroke();
              const sw = Math.sin(t * 2.4 + gx) * 2;
              ctx.fillStyle = 'hsl(44,85%,58%)';
              ctx.beginPath();
              ctx.moveTo(p.x, top - 16 * born);
              ctx.quadraticCurveTo(
                p.x + 6,
                top - 15 * born + sw * 0.5,
                p.x + 11,
                top - 13 * born + sw,
              );
              ctx.lineTo(p.x, top - 9 * born);
              ctx.fill();
              // Sheaves of wheat at the foot.
              for (const dx of [-7, 7]) {
                ctx.fillStyle = 'hsl(42,70%,58%)';
                ctx.beginPath();
                ctx.ellipse(p.x + dx, p.y - 4, 2, 5, dx > 0 ? 0.2 : -0.2, 0, Math.PI * 2);
                ctx.fill();
              }
            },
          });
        }
        break;
      }
      case 'plaza': {
        const corners = w.tiles.slice(1).map((k) => {
          const p = topOf(sim, k);
          return { x: p.x, y: p.y - p.h * 0.62 };
        });
        corners.sort((a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x));
        out.push({
          d: d + 1.4,
          draw: (ctx) => {
            ctx.globalAlpha = born;
            for (let i = 0; i < 4; i++)
              lights(
                ctx,
                corners[i]!,
                corners[(i + 1) % 4]!,
                7,
                night,
                t,
                [350, 45, 200, 120, 280],
                night < 0.4,
              );
            if (night >= 0.4)
              for (let i = 0; i < 4; i++)
                lights(ctx, corners[i]!, corners[(i + 1) % 4]!, 7, night, t, [44, 30, 52]);
            ctx.globalAlpha = 1;
          },
        });
        break;
      }
      case 'belfry': {
        const p = topOf(sim, w.k);
        out.push({
          d: d - 0.2,
          draw: (ctx) => {
            const y = p.y - p.h * 0.7;
            ctx.save();
            ctx.translate(p.x, y);
            ctx.globalAlpha = born * (0.5 + 0.2 * Math.sin(t * 1.5));
            const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
            g.addColorStop(0, 'rgba(255,225,140,0.55)');
            g.addColorStop(1, 'rgba(255,225,140,0)');
            ctx.fillStyle = g;
            ctx.rotate(t * 0.15);
            for (let i = 0; i < 10; i++) {
              ctx.rotate((Math.PI * 2) / 10);
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(-5, -46);
              ctx.lineTo(5, -46);
              ctx.fill();
            }
            ctx.restore();
          },
        });
        out.push({
          d: d + 0.6,
          draw: (ctx) => {
            // Notes drift away from the bell.
            for (let i = 0; i < 3; i++) {
              const ph = (t * 0.25 + i / 3) % 1;
              const x = p.x + 8 + ph * 18 + Math.sin(ph * 6 + i) * 3;
              const y = p.y - p.h - 4 - ph * 26;
              ctx.globalAlpha = born * Math.sin(ph * Math.PI) * 0.85;
              ctx.fillStyle = 'hsl(42,70%,40%)';
              ctx.beginPath();
              ctx.ellipse(x, y, 2, 1.5, -0.4, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillRect(x + 1.4, y - 7, 0.8, 7);
            }
            ctx.globalAlpha = 1;
          },
        });
        break;
      }
    }
  }
  return out;
}
