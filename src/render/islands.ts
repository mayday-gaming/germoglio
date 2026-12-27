import { hash2 } from '../core/rng';
import type { Sim } from '../sim/sim';
import type { Biome } from '../world/biomes';
import { isWater } from '../world/island';
import { CHUNK, chunkXY } from '../world/world';
import { isoX, isoY, LEVEL_H } from './iso';

/**
 * The mood of the special islands: smoke and a glow over the volcano,
 * fireflies at dusk on their island, slow banks of mist on the misty one.
 */

interface Spot {
  x: number;
  y: number;
}

interface IsleLook {
  biome: Biome;
  peak: Spot;
  spots: Spot[];
}

export class SpecialIsles {
  private looks = new Map<number, IsleLook>();

  private lookFor(sim: Sim, key: number, biome: Biome): IsleLook {
    const hit = this.looks.get(key);
    if (hit) return hit;
    const [cx, cy] = chunkXY(key);
    const land: { gx: number; gy: number; level: number; e: number }[] = [];
    for (let y = 0; y < CHUNK; y++)
      for (let x = 0; x < CHUNK; x++) {
        const gx = cx * CHUNK + x;
        const gy = cy * CHUNK + y;
        const t = sim.island.tiles[sim.idx(gx, gy)]!;
        if (!isWater(t.kind)) land.push({ gx, gy, level: t.level, e: t.elevation });
      }
    const top = land.reduce((a, b) => (b.e > a.e ? b : a), land[0]!);
    const toSpot = (p: { gx: number; gy: number; level: number }) => ({
      x: isoX(p.gx, p.gy),
      y: isoY(p.gx, p.gy) - p.level * LEVEL_H,
    });
    const spots: Spot[] = [];
    const n = biome === 'mist' ? 9 : 36;
    for (let i = 0; i < n && land.length; i++)
      spots.push(toSpot(land[Math.floor(hash2(i, key, 77) * land.length)]!));
    const look = { biome, peak: toSpot(top), spots };
    this.looks.set(key, look);
    return look;
  }

  reset() {
    this.looks.clear();
  }

  draw(
    ctx: CanvasRenderingContext2D,
    sim: Sim,
    time: number,
    night: number,
    motion: number,
    wind: number,
  ) {
    const t = time * motion;
    for (const [key, biome] of sim.island.revealed) {
      if (biome !== 'volcano' && biome !== 'fireflies' && biome !== 'mist') continue;
      const look = this.lookFor(sim, key, biome);
      if (biome === 'volcano') {
        const { x, y } = look.peak;
        // A warm glow in the crater, stronger at night.
        const g = ctx.createRadialGradient(x, y - 4, 2, x, y - 4, 40);
        g.addColorStop(0, `rgba(255,140,60,${(0.25 + 0.45 * night).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,140,60,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y - 4, 40, 0, Math.PI * 2);
        ctx.fill();
        // Lazy smoke drifting with the wind.
        for (let i = 0; i < 9; i++) {
          const ph = (t * 0.045 + i / 9) % 1;
          const r = 6 + ph * 26;
          const sx = x + ph * 60 * (0.4 + wind) + Math.sin(t * 0.3 + i) * 4;
          const sy = y - 10 - ph * 110;
          ctx.fillStyle = `rgba(${night > 0.5 ? '120,110,120' : '235,232,228'},${(0.32 * Math.sin(ph * Math.PI)).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (biome === 'fireflies') {
        const k = Math.max(0, (night - 0.15) / 0.5);
        if (k <= 0.01) continue;
        for (let i = 0; i < look.spots.length; i++) {
          const s = look.spots[i]!;
          const a = t * (0.4 + (i % 5) * 0.08) + i;
          const fx = s.x + Math.cos(a) * 10;
          const fy = s.y - 10 - Math.abs(Math.sin(a * 1.3)) * 14;
          const tw = 0.5 + 0.5 * Math.sin(t * (3 + (i % 3)) + i * 2.1);
          const al = Math.min(1, k) * tw;
          ctx.fillStyle = `hsla(68,100%,70%,${(0.25 * al).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(fx, fy, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `hsla(65,100%,78%,${al.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(fx, fy, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        for (let i = 0; i < look.spots.length; i++) {
          const s = look.spots[i]!;
          const dx = ((t * 4 + i * 40) % 160) - 80;
          const al = 0.2 * Math.sin((((t * 4 + i * 40) % 160) / 160) * Math.PI);
          ctx.fillStyle = `rgba(242,246,252,${al.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(s.x + dx, s.y - 8, 70, 16, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}
