import { isWater } from '../world/island';
import { bagEntries, countOf, isGood, type Bag, type Item } from './items';
import type { Need } from './neighbourhood';
import type { Sim } from './sim';

/**
 * Village projects: big works the whole village builds together. You pick a
 * spot, then give seeds and goods a little at a time; each phase finished
 * raises the building a step. A finished project helps the island for good.
 */

export type ProjectId = 'fountain' | 'market' | 'belltower' | 'library' | 'theatre' | 'greatlight';

export interface ProjectDef {
  id: ProjectId;
  /** Village level at which it can be started. */
  level: number;
  phases: Bag[];
  stars: number;
}

export const PROJECTS: ProjectDef[] = [
  {
    id: 'fountain',
    level: 2,
    phases: [
      { stone: 8, water: 4 },
      { stone: 6, glass: 3 },
      { stone: 6, flowers: 3 },
    ],
    stars: 3,
  },
  {
    id: 'market',
    level: 3,
    phases: [
      { wood: 10, stone: 4 },
      { wood: 6, bread: 3, honey: 2 },
      { glass: 4, juice: 2, tea: 2 },
    ],
    stars: 4,
  },
  {
    id: 'belltower',
    level: 4,
    phases: [{ stone: 12 }, { stone: 8, wood: 6 }, { glass: 4, lantern: 2 }],
    stars: 4,
  },
  {
    id: 'library',
    level: 5,
    phases: [
      { wood: 10, stone: 6 },
      { glass: 6, tea: 3 },
      { wood: 6, lantern: 3 },
    ],
    stars: 5,
  },
  {
    id: 'theatre',
    level: 6,
    phases: [
      { stone: 10, moss: 6 },
      { wood: 8, flowers: 6 },
      { juice: 4, bread: 4, lantern: 3 },
    ],
    stars: 5,
  },
  {
    id: 'greatlight',
    level: 7,
    phases: [{ stone: 16 }, { stone: 10, glass: 8 }, { lantern: 5, honey: 3 }],
    stars: 6,
  },
];

/** Tiles around a finished fountain or theatre whose houses it helps. */
export const PROJECT_REACH = 4;

export interface Site {
  id: ProjectId;
  gx: number;
  gy: number;
  /** Phases finished (phases.length = done). */
  phase: number;
  /** What has been given toward the current phase. */
  given: Bag;
}

export interface ProjectsState {
  sites: Site[];
}

export type StartResult = 'ok' | 'busy' | 'level' | 'taken' | 'built' | 'water';

export class Projects {
  sites: Site[] = [];

  constructor(private sim: Sim) {}

  def(id: ProjectId) {
    return PROJECTS.find((p) => p.id === id)!;
  }

  siteOf(id: ProjectId) {
    return this.sites.find((x) => x.id === id);
  }

  siteAt(gx: number, gy: number) {
    return this.sites.find((x) => x.gx === gx && x.gy === gy);
  }

  done(id: ProjectId) {
    const x = this.siteOf(id);
    return !!x && x.phase >= this.def(id).phases.length;
  }

  /** The one project being built, if any (only one at a time). */
  building() {
    return this.sites.find((x) => x.phase < this.def(x.id).phases.length);
  }

  canStart(id: ProjectId): StartResult {
    if (this.siteOf(id)) return 'built';
    if (this.building()) return 'busy';
    if (this.sim.village.level < this.def(id).level) return 'level';
    return 'ok';
  }

  start(id: ProjectId, gx: number, gy: number): StartResult {
    const s = this.sim;
    const why = this.canStart(id);
    if (why !== 'ok') return why;
    if (!s.inside(gx, gy) || isWater(s.tileKind(gx, gy))) return 'water';
    if (s.plantAt(gx, gy) || this.siteAt(gx, gy) || s.paths.has(gx, gy)) return 'taken';
    this.sites.push({ id, gx, gy, phase: 0, given: {} });
    s.events.push({ type: 'projectStarted', id, gx, gy });
    return 'ok';
  }

  /** What the current phase still needs. */
  missing(x: Site): Bag {
    const need = this.def(x.id).phases[x.phase];
    if (!need) return {};
    const out: Bag = {};
    for (const [k, n] of bagEntries(need)) {
      const left = n - (x.given[k] ?? 0);
      if (left > 0) out[k] = left;
    }
    return out;
  }

  /** Give whatever helps the project being built. Returns how many items were given. */
  donate(): number {
    const s = this.sim;
    const x = this.building();
    if (!x) return 0;
    let given = 0;
    for (const [k, left] of bagEntries(this.missing(x))) {
      const have = countOf(s.pouch, s.shops.goods, k);
      const n = Math.min(have, left);
      if (n <= 0) continue;
      this.take(k, n);
      x.given[k] = (x.given[k] ?? 0) + n;
      given += n;
    }
    if (given && !bagEntries(this.missing(x)).length) {
      x.phase++;
      x.given = {};
      const d = this.def(x.id);
      const finished = x.phase >= d.phases.length;
      if (finished) s.village.stars += d.stars;
      s.events.push({
        type: 'projectPhase',
        id: x.id,
        gx: x.gx,
        gy: x.gy,
        phase: x.phase,
        finished,
      });
      s.hood.update();
    }
    return given;
  }

  private take(k: Item, n: number) {
    const s = this.sim;
    if (isGood(k)) s.shops.goods[k] -= n;
    else s.pouch[k] -= n;
  }

  /** Does a finished project nearby meet this need of a house? */
  provides(gx: number, gy: number, need: Need) {
    for (const x of this.sites) {
      if (x.phase < this.def(x.id).phases.length) continue;
      if (Math.max(Math.abs(x.gx - gx), Math.abs(x.gy - gy)) > PROJECT_REACH) continue;
      if (x.id === 'fountain' && (need === 'water' || need === 'calm')) return true;
      if (x.id === 'theatre' && need === 'calm') return true;
      if (x.id === 'greatlight' && need === 'light') return true;
    }
    return false;
  }

  save(): ProjectsState {
    return { sites: this.sites.map((x) => ({ ...x, given: { ...x.given } })) };
  }

  load(raw: ProjectsState | undefined) {
    this.sites = raw ? raw.sites.map((x) => ({ ...x, given: { ...x.given } })) : [];
  }
}
