import { isWater } from '../world/island';
import { NEED_SOURCES, type Need } from './neighbourhood';
import type { Sim } from './sim';

/**
 * Paths: little walkways you trace with a finger. People walk on them, and
 * houses joined by one path share what is along it: a pond, a garden or a
 * lantern beside the path counts for every house the path reaches.
 */

export interface PathsState {
  tiles: number[];
}

/** Tiles a path may reach per village level, so it stays a choice. */
export const pathBudget = (level: number) => 30 + level * 20;

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export class Paths {
  tiles = new Set<number>();
  /** Network id of each path tile, and what each network carries. */
  private net = new Map<number, number>();
  private carries = new Map<number, Set<Need>>();

  constructor(private sim: Sim) {}

  has(gx: number, gy: number) {
    return this.sim.inside(gx, gy) && this.tiles.has(this.sim.idx(gx, gy));
  }

  budget() {
    return pathBudget(this.sim.village.level);
  }

  canLay(gx: number, gy: number): 'ok' | 'water' | 'occupied' | 'full' | 'already' {
    const s = this.sim;
    if (!s.inside(gx, gy) || isWater(s.tileKind(gx, gy))) return 'water';
    if (this.has(gx, gy)) return 'already';
    if (s.plantAt(gx, gy) || s.projects.siteAt(gx, gy)) return 'occupied';
    if (this.tiles.size >= this.budget()) return 'full';
    return 'ok';
  }

  lay(gx: number, gy: number) {
    const r = this.canLay(gx, gy);
    if (r !== 'ok') return r;
    this.tiles.add(this.sim.idx(gx, gy));
    this.sim.events.push({ type: 'pathLaid', gx, gy });
    this.update();
    return r;
  }

  lift(gx: number, gy: number) {
    if (!this.has(gx, gy)) return false;
    this.tiles.delete(this.sim.idx(gx, gy));
    this.sim.events.push({ type: 'pathLifted', gx, gy });
    this.update();
    return true;
  }

  /** Which of the four neighbours are path too (for drawing joints). */
  joints(gx: number, gy: number) {
    return DIRS.filter(([dx, dy]) => this.has(gx + dx, gy + dy));
  }

  /** Group connected path tiles and note what each group has along it. */
  update() {
    const s = this.sim;
    this.net.clear();
    this.carries.clear();
    let id = 0;
    for (const start of [...this.tiles].sort((a, b) => a - b)) {
      if (this.net.has(start)) continue;
      id++;
      const needs = new Set<Need>();
      const stack = [start];
      this.net.set(start, id);
      while (stack.length) {
        const k = stack.pop()!;
        const gx = k % s.size;
        const gy = Math.floor(k / s.size);
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const n = s.plantAt(gx + dx, gy + dy);
            if (n)
              for (const need of Object.keys(NEED_SOURCES) as (keyof typeof NEED_SOURCES)[])
                if (NEED_SOURCES[need](n)) needs.add(need);
          }
        for (const [dx, dy] of DIRS) {
          const o = s.idx(gx + dx, gy + dy);
          if (this.has(gx + dx, gy + dy) && !this.net.has(o)) {
            this.net.set(o, id);
            stack.push(o);
          }
        }
      }
      this.carries.set(id, needs);
    }
  }

  /** Does a path touching this tile bring the need from somewhere along it? */
  provides(gx: number, gy: number, need: Need) {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!this.has(gx + dx, gy + dy)) continue;
        const id = this.net.get(this.sim.idx(gx + dx, gy + dy));
        if (id && this.carries.get(id)?.has(need)) return true;
      }
    return false;
  }

  /** Number of houses a path network reaches (for the guide). */
  networks() {
    return new Set(this.net.values()).size;
  }

  save(): PathsState {
    return { tiles: [...this.tiles].sort((a, b) => a - b) };
  }

  load(raw: PathsState | undefined) {
    this.tiles = new Set(raw?.tiles ?? []);
    this.update();
  }
}
