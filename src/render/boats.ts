import { TICKS_PER_SECOND } from '../sim/clock';
import { SAIL_TIME, type Visit } from '../sim/harbor';
import type { Sim } from '../sim/sim';
import { damp } from '../core/loop';
import { depth, isoX, isoY } from './iso';
import type { Drawable } from './life';

/** Sail colours of the six boats that visit. */
export const BOAT_LOOKS: { sail: string; stripe: string; hull: string }[] = [
  { sail: '#fbf7ee', stripe: 'hsl(200,60%,52%)', hull: 'hsl(20,40%,40%)' },
  { sail: '#fff6e6', stripe: 'hsl(8,70%,58%)', hull: 'hsl(210,30%,32%)' },
  { sail: '#f6f8fb', stripe: 'hsl(44,85%,56%)', hull: 'hsl(26,36%,46%)' },
  { sail: '#fdf3f3', stripe: 'hsl(150,40%,44%)', hull: 'hsl(350,30%,38%)' },
  { sail: '#f2f6ff', stripe: 'hsl(270,40%,60%)', hull: 'hsl(30,25%,30%)' },
  { sail: '#fffaf0', stripe: 'hsl(190,55%,45%)', hull: 'hsl(14,45%,48%)' },
];

const ease = (t: number) => t * t * (3 - 2 * t);

/** The visiting boat: sails in, bobs by the pier, sails away. */
export class Boats {
  private x = NaN;
  private y = NaN;
  private id = -1;
  /** Screen-space box of the boat, for taps. */
  hit: { x: number; y: number; r: number } | null = null;

  /** Where the boat should be (tile coordinates) at this moment. */
  private target(sim: Sim, v: Visit) {
    const T = TICKS_PER_SECOND;
    const far = 9;
    const inK = Math.min(1, (sim.tick - v.arrive) / (SAIL_TIME * T));
    const outK = Math.max(0, Math.min(1, (sim.tick - v.leave) / (SAIL_TIME * T)));
    const k = (1 - ease(inK)) * far + ease(outK) * far;
    return { x: v.dock[0] + v.dir[0] * k, y: v.dock[1] + v.dir[1] * k, away: outK > 0.98 };
  }

  drawables(sim: Sim, dt: number, time: number, motion: number, night: number): Drawable[] {
    const v = sim.harbor.visit;
    this.hit = null;
    if (!v) {
      this.id = -1;
      return [];
    }
    const tg = this.target(sim, v);
    if (this.id !== v.id || Number.isNaN(this.x)) {
      this.id = v.id;
      this.x = tg.x;
      this.y = tg.y;
    }
    const k = damp(6, dt);
    this.x += (tg.x - this.x) * k;
    this.y += (tg.y - this.y) * k;
    if (tg.away) return [];
    const look = BOAT_LOOKS[v.boat % BOAT_LOOKS.length]!;
    const x = isoX(this.x, this.y);
    const y = isoY(this.x, this.y) + 2;
    const bob = Math.sin(time * 1.6 * motion) * 1.2;
    const roll = Math.sin(time * 1.1 * motion + 1) * 0.05;
    // Face the way it is going: in toward the pier, or out to sea.
    const sx = isoX(v.dir[0], v.dir[1]) - isoX(0, 0);
    const leaving = sim.tick >= v.leave;
    const face = (leaving ? sx : -sx) >= 0 ? 1 : -1;
    this.hit = { x, y: y - 18, r: 26 };
    const waiting = !leaving && sim.tick - v.arrive > SAIL_TIME * TICKS_PER_SECOND && !v.traded;
    return [
      {
        d: depth(this.x, this.y) + 0.3,
        draw: (ctx) => {
          ctx.save();
          ctx.translate(x, y + bob);
          // Wake rings.
          ctx.strokeStyle = 'rgba(255,255,255,0.4)';
          ctx.lineWidth = 0.8;
          for (let i = 0; i < 2; i++) {
            const ph = (time * 0.5 + i / 2) % 1;
            ctx.globalAlpha = 1 - ph;
            ctx.beginPath();
            ctx.ellipse(0, 2, 16 + ph * 14, 5 + ph * 4, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          ctx.rotate(roll);
          ctx.scale(face, 1);
          // Hull.
          ctx.fillStyle = look.hull;
          ctx.beginPath();
          ctx.moveTo(-17, -4);
          ctx.lineTo(17, -6);
          ctx.quadraticCurveTo(14, 4, 8, 4);
          ctx.lineTo(-12, 4);
          ctx.quadraticCurveTo(-16, 2, -17, -4);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.fillRect(-15, -4, 30, 1.4);
          // Mast and sails.
          ctx.strokeStyle = 'hsl(26,30%,30%)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-1, -4);
          ctx.lineTo(-1, -40);
          ctx.stroke();
          const puff = Math.sin(time * 1.3 * motion) * 1.5;
          ctx.fillStyle = look.sail;
          ctx.beginPath();
          ctx.moveTo(0, -38);
          ctx.quadraticCurveTo(12 + puff, -24, 13, -7);
          ctx.lineTo(0, -7);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = look.stripe;
          ctx.beginPath();
          ctx.moveTo(0, -20);
          ctx.lineTo(11.5 + puff * 0.6, -20);
          ctx.lineTo(12.4 + puff * 0.3, -15);
          ctx.lineTo(0, -15);
          ctx.fill();
          ctx.fillStyle = look.sail;
          ctx.beginPath();
          ctx.moveTo(-2, -34);
          ctx.quadraticCurveTo(-11 - puff * 0.5, -20, -12, -7);
          ctx.lineTo(-2, -7);
          ctx.closePath();
          ctx.fill();
          // Pennant.
          ctx.fillStyle = look.stripe;
          ctx.beginPath();
          ctx.moveTo(-1, -40);
          ctx.lineTo(-9, -38 + Math.sin(time * 4) * 1.2);
          ctx.lineTo(-1, -36);
          ctx.fill();
          // Cabin lantern at night.
          if (night > 0.2) {
            ctx.fillStyle = `rgba(255,210,120,${(0.9 * night).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(10, -8, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          // A small sign that there is something to look at.
          if (waiting) {
            const by = y - 52 + Math.sin(time * 2.2) * 2 * motion;
            ctx.fillStyle = 'rgba(255,255,255,0.95)';
            ctx.beginPath();
            ctx.roundRect(x - 9, by - 8, 18, 14, 7);
            ctx.fill();
            ctx.fillStyle = 'hsl(42,80%,48%)';
            ctx.font = '700 10px ui-rounded, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⇄', x, by - 0.5);
          }
        },
      },
    ];
  }
}
