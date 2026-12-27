import { hash2 } from '../core/rng';
import type { Season } from '../sim/clock';
import { MAX_STAGE } from '../sim/data/seeds';
import type { Sim } from '../sim/sim';
import { isWater, tileAt } from '../world/island';
import { CHUNK, chunkXY } from '../world/world';
import { isoX, isoY, LEVEL_H, toGrid } from './iso';
import type { Particles } from './particles';
import { heightOf } from './specials';

/**
 * Small life that never stops, so the island always feels awake:
 * smoke from chimneys, gulls over the sea, butterflies over the gardens,
 * fish leaping by the shore, leaves falling in autumn, far-off sails.
 * Purely for the eyes; none of it is simulated or saved.
 */

interface View {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface Pt {
  x: number;
  y: number;
}

interface Mood {
  time: number;
  dt: number;
  night: number;
  season: Season;
  rain: number;
  wind: number;
  motion: number;
}

export class Ambient {
  private chimneys: Pt[] = [];
  private gardens: Pt[] = [];
  private trees: Pt[] = [];
  private shore: Pt[] = [];
  private scanTimer = 0;
  private fishTimer = 1;
  private leafTimer = 0;
  private sails: { x: number; y: number; dir: number; speed: number; born: number }[] = [];
  private sailTimer = 8;

  private scan(sim: Sim) {
    const chimneys: Pt[] = [];
    const gardens: Pt[] = [];
    const trees: Pt[] = [];
    const lvl = (gx: number, gy: number) => (tileAt(sim.island, gx, gy)?.level ?? 0) * LEVEL_H;
    for (const p of sim.plants.values()) {
      const x = isoX(p.gx, p.gy);
      const y = isoY(p.gx, p.gy) - lvl(p.gx, p.gy);
      if (p.kind === 'wood' && p.stage === MAX_STAGE && p.form !== 'bridge' && p.form !== 'pier')
        chimneys.push({ x: x + 7, y: y - heightOf(p) + 8 });
      if ((p.kind === 'flowers' || p.kind === 'moss') && p.stage >= 2)
        gardens.push({ x, y: y - 6 });
      if (p.kind === 'tree' && p.stage === MAX_STAGE) trees.push({ x, y: y - 26 });
    }
    // Shore tiles of the revealed lands, for gulls and leaping fish.
    const shore: Pt[] = [];
    for (const key of sim.island.revealed.keys()) {
      const [cx, cy] = chunkXY(key);
      for (let i = 0; i < 60; i++) {
        const gx = cx * CHUNK + Math.floor(hash2(i, key, 5) * CHUNK);
        const gy = cy * CHUNK + Math.floor(hash2(i, key, 9) * CHUNK);
        const t = tileAt(sim.island, gx, gy);
        if (!t || !isWater(t.kind)) continue;
        const nearLand = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dy]) => {
          const n = tileAt(sim.island, gx + dx!, gy + dy!);
          return n && !isWater(n.kind);
        });
        if (nearLand) shore.push({ x: isoX(gx, gy), y: isoY(gx, gy) });
      }
    }
    this.chimneys = chimneys.slice(0, 40);
    this.gardens = gardens.slice(0, 60);
    this.trees = trees.slice(0, 40);
    this.shore = shore;
  }

  /** Effects that are particles (leaves, splashes) are spawned here. */
  private sim: Sim | null = null;

  update(sim: Sim, m: Mood, view: View, particles: Particles) {
    this.sim = sim;
    this.scanTimer -= m.dt;
    if (this.scanTimer <= 0) {
      this.scanTimer = 2;
      this.scan(sim);
    }
    const inView = (p: Pt) =>
      p.x > view.minX && p.x < view.maxX && p.y > view.minY && p.y < view.maxY;
    if (m.motion <= 0) return;

    // A fish leaps somewhere along the shore every few seconds (not in the dark or in storms).
    this.fishTimer -= m.dt;
    if (this.fishTimer <= 0 && this.shore.length) {
      this.fishTimer = 2.5 + Math.random() * 4;
      const near = this.shore.filter(inView);
      const s = near[Math.floor(Math.random() * near.length)];
      if (s && m.night < 0.7 && m.rain < 0.5)
        particles.burst({
          x: s.x,
          y: s.y,
          count: 8,
          hue: 200,
          sat: 40,
          light: 95,
          speed: 18,
          up: 30,
          gravity: 110,
          life: 0.7,
          size: 1.3,
          floor: s.y + 2,
        });
    }

    // Autumn leaves drift down from the trees.
    if (m.season === 'autumn' && this.trees.length) {
      this.leafTimer -= m.dt;
      if (this.leafTimer <= 0) {
        this.leafTimer = 0.5 + Math.random() * 0.8;
        const near = this.trees.filter(inView);
        const t = near[Math.floor(Math.random() * near.length)];
        if (t)
          particles.burst({
            x: t.x + (Math.random() - 0.5) * 16,
            y: t.y,
            count: 1,
            hue: 20 + Math.random() * 25,
            sat: 70,
            light: 50,
            shape: 'leaf',
            speed: 8 + m.wind * 10,
            up: 2,
            gravity: 12,
            life: 3.2,
            size: 1.6,
            floor: t.y + 30,
          });
      }
    }

    // Now and then a far-off sail crosses the sea.
    this.sailTimer -= m.dt;
    if (this.sailTimer <= 0) {
      this.sailTimer = 25 + Math.random() * 35;
      if (this.sails.length < 2 && m.rain < 0.6) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const y = view.minY + (view.maxY - view.minY) * (0.15 + Math.random() * 0.2);
        this.sails.push({
          x: dir > 0 ? view.minX - 40 : view.maxX + 40,
          y,
          dir,
          speed: 6 + Math.random() * 5,
          born: m.time,
        });
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, m: Mood, view: View) {
    const t = m.time * m.motion;
    const inView = (p: Pt) =>
      p.x > view.minX - 40 && p.x < view.maxX + 40 && p.y > view.minY - 80 && p.y < view.maxY + 40;

    // Chimney smoke: thicker in the cold and in the evening.
    const smoky =
      (m.season === 'winter' ? 1 : m.season === 'autumn' ? 0.7 : 0.35) * (0.6 + 0.6 * m.night);
    for (let i = 0; i < this.chimneys.length; i++) {
      const c = this.chimneys[i]!;
      if (!inView(c)) continue;
      for (let k = 0; k < 4; k++) {
        const ph = (t * 0.22 + k / 4 + i * 0.37) % 1;
        const r = 2 + ph * 7;
        const x = c.x + ph * (8 + m.wind * 18) + Math.sin(t + k + i) * 1.5;
        const y = c.y - ph * 30;
        const a = smoky * 0.32 * Math.sin(ph * Math.PI);
        if (a < 0.01) continue;
        ctx.fillStyle =
          m.night > 0.5 ? `rgba(150,150,165,${a.toFixed(3)})` : `rgba(245,245,242,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Butterflies over the gardens on mild days.
    if (m.night < 0.4 && m.rain < 0.3 && (m.season === 'spring' || m.season === 'summer')) {
      const n = Math.min(10, this.gardens.length);
      for (let i = 0; i < n; i++) {
        const g = this.gardens[(i * 7) % this.gardens.length]!;
        if (!inView(g)) continue;
        const a = t * (0.5 + (i % 3) * 0.15) + i * 2.1;
        const x = g.x + Math.sin(a) * 14 + Math.sin(a * 2.3) * 4;
        const y = g.y - 10 - Math.abs(Math.sin(a * 1.7)) * 10;
        const flap = Math.abs(Math.sin(t * 14 + i));
        const hue = [48, 200, 330, 20, 280][i % 5]!;
        ctx.fillStyle = `hsl(${hue},80%,72%)`;
        ctx.beginPath();
        ctx.ellipse(x - 1.6 * flap, y, 2 * flap + 0.4, 1.5, -0.5, 0, Math.PI * 2);
        ctx.ellipse(x + 1.6 * flap, y, 2 * flap + 0.4, 1.5, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Gulls glide over the sea in wide, lazy loops.
    if (m.night < 0.5 && this.shore.length) {
      for (let i = 0; i < 3; i++) {
        const s = this.shore[(i * 13) % this.shore.length]!;
        const a = t * 0.16 + i * 2.2;
        const x = s.x + Math.cos(a) * 70;
        const y = s.y - 70 + Math.sin(a) * 26;
        const p = { x, y };
        if (!inView(p)) continue;
        const flap = Math.sin(t * 5 + i) * 2.5;
        ctx.strokeStyle = 'rgba(70,80,90,0.75)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x - 6, y - flap);
        ctx.quadraticCurveTo(x - 3, y - 2 - flap * 0.5, x, y);
        ctx.quadraticCurveTo(x + 3, y - 2 - flap * 0.5, x + 6, y - flap);
        ctx.stroke();
        // Shadow on the water.
        ctx.fillStyle = 'rgba(20,50,70,0.08)';
        ctx.beginPath();
        ctx.ellipse(x + 8, y + 70, 5, 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Far-off sails.
    this.sails = this.sails.filter((s) => s.x > view.minX - 80 && s.x < view.maxX + 80);
    for (const s of this.sails) {
      s.x += s.dir * s.speed * m.dt;
      // Sails only ever show on open water: over land they wait out of sight.
      const g = toGrid(s.x, s.y);
      const tile = this.sim && tileAt(this.sim.island, Math.round(g.gx), Math.round(g.gy));
      if (!tile || !isWater(tile.kind)) continue;
      const bob = Math.sin(t * 1.3 + s.born) * 0.6;
      ctx.fillStyle = 'rgba(80,60,50,0.55)';
      ctx.fillRect(s.x - 5, s.y + bob, 10, 1.6);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - 11 + bob);
      ctx.lineTo(s.x + 4 * s.dir, s.y - 1 + bob);
      ctx.lineTo(s.x - 1 * s.dir, s.y - 1 + bob);
      ctx.closePath();
      ctx.fill();
    }
  }
}
