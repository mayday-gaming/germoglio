import { DAY_SECONDS, tickFor, TICKS_PER_SECOND } from './clock';
import { MAX_STAGE, type SeedKind } from './data/seeds';
import { isHouse } from './neighbourhood';
import type { Plant, Sim } from './sim';

/**
 * Seasons that ask something of you, once a year each:
 *  - a summer drought: keep the plants watered;
 *  - an autumn storm surge: shelter the coast with stone and trees;
 *  - a winter festival: light up the houses with lanterns.
 * Nothing is ever lost: plants hit by the sea only pause for a while.
 * Doing well brings stars and gifts.
 */

export type SeasonalKind = 'drought' | 'storm' | 'festival';

export interface Seasonal {
  kind: SeasonalKind;
  phase: 'warn' | 'on';
  start: number;
  end: number;
  /** Storm: coastal tiles (for spray); festival: lights needed. */
  coast: number[];
  target: number;
  /** Drought: plants that wilted during it. Storm: plants hit by the sea. */
  hit: number[];
  ok: boolean;
}

export interface SeasonsState {
  active: Seasonal | null;
  done: Partial<Record<SeasonalKind, number>>;
}

const T = TICKS_PER_SECOND;
/** When each happens: season index, day within the season (1-4), time of day. */
const SCHEDULE: Record<
  SeasonalKind,
  { season: number; day: number; at: number; warn: number; length: number }
> = {
  drought: { season: 1, day: 2, at: 0.3, warn: 0, length: DAY_SECONDS * 0.8 },
  storm: { season: 2, day: 3, at: 0.35, warn: DAY_SECONDS * 0.6, length: 100 },
  festival: { season: 3, day: 2, at: 0.62, warn: 0, length: DAY_SECONDS * 0.9 },
};
/** Drought makes plants this much thirstier. */
export const DROUGHT_THIRST = 0.16;
const SHELTER_R = 2;

export class Seasons {
  active: Seasonal | null = null;
  private done: Partial<Record<SeasonalKind, number>> = {};

  constructor(private sim: Sim) {}

  private year() {
    return Math.floor((this.sim.clock.day - 1) / 16);
  }

  /** Tick at which this year's event of a kind begins. */
  private startTick(kind: SeasonalKind) {
    const s = SCHEDULE[kind];
    const day = this.year() * 16 + s.season * 4 + s.day; // 1-based day counter
    return tickFor(day, s.at);
  }

  isOn(kind: SeasonalKind) {
    return this.active?.kind === kind && this.active.phase === 'on';
  }

  /** Plants on the shore: land with open sea next to them. */
  private coastal(p: Plant) {
    const s = this.sim;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const)
      if (s.isWaterTile(p.gx + dx, p.gy + dy) && !s.plants.has(s.idx(p.gx + dx, p.gy + dy)))
        return true;
    return false;
  }

  private sheltered(p: Plant) {
    const s = this.sim;
    for (let dy = -SHELTER_R; dy <= SHELTER_R; dy++)
      for (let dx = -SHELTER_R; dx <= SHELTER_R; dx++) {
        const n = s.plantAt(p.gx + dx, p.gy + dy);
        if (!n) continue;
        if (n.kind === 'stone' && n.stage >= 2) return true;
        if (n.kind === 'tree' && n.stage === MAX_STAGE) return true;
      }
    return false;
  }

  lights() {
    const s = this.sim;
    const houses = [...s.plants.values()].filter(isHouse);
    let n = 0;
    for (const p of s.plants.values()) {
      const light =
        (p.kind === 'glass' && p.stage >= 2) ||
        p.form === 'beacon' ||
        ((p.kind === 'ember' ||
          p.kind === 'lumen' ||
          p.kind === 'mushroom' ||
          p.kind === 'observatory') &&
          p.stage >= 2) ||
        (p.kind === 'lighthouse' && p.stage === MAX_STAGE);
      if (light && houses.some((h) => Math.abs(h.gx - p.gx) <= 3 && Math.abs(h.gy - p.gy) <= 3))
        n++;
    }
    return n;
  }

  update() {
    const s = this.sim;
    if (s.village.level < 2) return;
    const a = this.active;
    if (a) {
      if (a.phase === 'warn' && s.tick >= a.start) {
        a.phase = 'on';
        this.begin(a);
      } else if (a.phase === 'on') {
        this.during(a);
        if (s.tick >= a.end) this.finish(a);
      }
      return;
    }
    const year = this.year();
    for (const kind of ['drought', 'storm', 'festival'] as SeasonalKind[]) {
      if ((this.done[kind] ?? -1) >= year) continue;
      const sc = SCHEDULE[kind];
      const start = this.startTick(kind);
      if (s.tick >= start + sc.length * T) {
        // Missed while away or before reaching level 2: skip this year quietly.
        this.done[kind] = year;
        continue;
      }
      if (s.tick < start - sc.warn * T) continue;
      if (kind === 'festival' && ![...s.plants.values()].some(isHouse)) {
        this.done[kind] = year;
        continue;
      }
      this.active = {
        kind,
        phase: s.tick >= start ? 'on' : 'warn',
        start,
        end: start + Math.round(sc.length * T),
        coast: [],
        target: 0,
        hit: [],
        ok: false,
      };
      if (this.active.phase === 'on') this.begin(this.active);
      else s.events.push({ type: 'seasonal', kind, phase: 'warn', stars: 0, ok: false });
      return;
    }
  }

  private begin(a: Seasonal) {
    const s = this.sim;
    if (a.kind === 'storm') {
      const coast: number[] = [];
      for (const [k, p] of s.plants)
        if (this.coastal(p)) {
          coast.push(k);
          if (!this.sheltered(p) && p.form !== 'bridge' && p.form !== 'pier') {
            p.battered = true;
            a.hit.push(k);
          }
        }
      a.coast = coast.sort((x, y) => x - y);
    }
    if (a.kind === 'festival') {
      const houses = [...s.plants.values()].filter(isHouse).length;
      a.target = Math.max(3, Math.min(8, 2 + Math.ceil(houses / 2)));
      s.director.force('lanterns');
    }
    s.events.push({ type: 'seasonal', kind: a.kind, phase: 'start', stars: 0, ok: false });
  }

  private during(a: Seasonal) {
    const s = this.sim;
    if (a.kind === 'drought') {
      for (const [k, p] of s.plants) if (p.wilted && !a.hit.includes(k)) a.hit.push(k);
    }
    if (a.kind === 'festival' && !a.ok && this.lights() >= a.target) {
      a.ok = true;
      s.village.stars += 3;
      const gift: Partial<Record<SeedKind, number>> = { glass: 2, bell: 1 };
      for (const [k, n] of Object.entries(gift)) s.pouch[k as SeedKind] += n;
      s.discovered.add('bell');
      s.director.force('fireworks');
      s.stats.festivals++;
      s.events.push({ type: 'seasonal', kind: 'festival', phase: 'end', stars: 3, ok: true });
    }
  }

  private finish(a: Seasonal) {
    const s = this.sim;
    this.done[a.kind] = this.year();
    this.active = null;
    if (a.kind === 'storm') {
      for (const k of a.hit) {
        const p = s.plants.get(k);
        if (p) p.battered = false;
      }
      const safe = a.coast.length - a.hit.length;
      const stars = a.coast.length === 0 ? 1 : a.hit.length === 0 ? 3 : safe > a.hit.length ? 2 : 1;
      s.village.stars += stars;
      if (a.hit.length === 0) s.stats.stormsHeld++;
      s.events.push({
        type: 'seasonal',
        kind: 'storm',
        phase: 'end',
        stars,
        ok: a.hit.length === 0,
      });
    } else if (a.kind === 'drought') {
      const ok = a.hit.length <= 2;
      const stars = ok ? 3 : a.hit.length <= 6 ? 1 : 0;
      s.village.stars += stars;
      if (ok) s.stats.droughtsPassed++;
      s.events.push({ type: 'seasonal', kind: 'drought', phase: 'end', stars, ok });
    } else if (!a.ok) {
      s.events.push({ type: 'seasonal', kind: 'festival', phase: 'end', stars: 0, ok: false });
    }
  }

  save(): SeasonsState {
    return { active: this.active ? structuredClone(this.active) : null, done: { ...this.done } };
  }

  load(raw: SeasonsState | undefined) {
    if (!raw) return;
    this.active = raw.active ? structuredClone(raw.active) : null;
    this.done = { ...raw.done };
  }
}
