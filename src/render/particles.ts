/** Small pooled particle system: leaves, dust, droplets, glints. No allocations per frame. */
export type Shape = 'dot' | 'leaf' | 'drop' | 'heart';

interface Particle {
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  age: number;
  life: number;
  size: number;
  hue: number;
  sat: number;
  light: number;
  spin: number;
  shape: Shape;
  /** Optional floor: particles settle here instead of falling forever. */
  floor: number;
}

export interface Burst {
  x: number;
  y: number;
  count: number;
  hue: number;
  sat?: number;
  light?: number;
  shape?: Shape;
  speed?: number;
  up?: number;
  gravity?: number;
  life?: number;
  size?: number;
  spread?: number;
  floor?: number;
}

export class Particles {
  private pool: Particle[] = Array.from({ length: 320 }, () => ({
    alive: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    gravity: 0,
    drag: 2,
    age: 0,
    life: 1,
    size: 1,
    hue: 0,
    sat: 0,
    light: 100,
    spin: 0,
    shape: 'dot' as Shape,
    floor: Infinity,
  }));

  burst(b: Burst) {
    let n = 0;
    for (const p of this.pool) {
      if (p.alive) continue;
      const a = Math.random() * Math.PI * 2;
      const sp = (b.speed ?? 24) * (0.4 + Math.random() * 0.8);
      const spread = b.spread ?? 6;
      Object.assign(p, {
        alive: true,
        x: b.x + Math.cos(a) * spread * Math.random(),
        y: b.y + Math.sin(a) * spread * 0.5 * Math.random(),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.5 - (b.up ?? 20) * (0.5 + Math.random()),
        gravity: b.gravity ?? 30,
        drag: 2.2,
        age: 0,
        life: (b.life ?? 1.2) * (0.7 + Math.random() * 0.6),
        size: (b.size ?? 1.6) * (0.7 + Math.random() * 0.6),
        hue: b.hue + (Math.random() - 0.5) * 16,
        sat: b.sat ?? 45,
        light: (b.light ?? 65) + (Math.random() - 0.5) * 10,
        spin: (Math.random() - 0.5) * 8,
        shape: b.shape ?? 'dot',
        floor: b.floor ?? Infinity,
      });
      if (++n >= b.count) break;
    }
  }

  draw(ctx: CanvasRenderingContext2D, dt: number) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        continue;
      }
      const f = Math.exp(-p.drag * dt);
      p.vx *= f;
      p.vy = p.vy * f + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > p.floor) {
        p.y = p.floor;
        p.vy = 0;
        p.vx *= 0.5;
      }
      const t = p.age / p.life;
      const a = Math.min(1, (1 - t) * 1.6) * Math.min(1, p.age * 12);
      ctx.fillStyle = `hsla(${p.hue.toFixed(0)},${p.sat}%,${p.light.toFixed(0)}%,${a.toFixed(3)})`;
      if (p.shape === 'leaf') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin * p.age);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.8, p.size * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.shape === 'heart') {
        const r = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + r * 1.2);
        ctx.bezierCurveTo(
          p.x - r * 2,
          p.y - r * 0.2,
          p.x - r * 0.9,
          p.y - r * 1.6,
          p.x,
          p.y - r * 0.5,
        );
        ctx.bezierCurveTo(
          p.x + r * 0.9,
          p.y - r * 1.6,
          p.x + r * 2,
          p.y - r * 0.2,
          p.x,
          p.y + r * 1.2,
        );
        ctx.fill();
      } else if (p.shape === 'drop') {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 0.7, p.size * 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
