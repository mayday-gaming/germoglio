import { hash2 } from '../../core/rng';
import { BIOMES } from '../../world/biomes';
import { isWater } from '../../world/island';
import { CHUNK, chunkKey, chunkXY } from '../../world/world';
import type { Moment, Outcome, Rarity, WishId, EventKindDef, Anchor } from './data';
import { CLOSINGS, EVENT_KINDS, KIND_BY_ID, MOMENT_WORDS, PLACE_WORDS, WISHES } from './data';
import { BASE_SEEDS, MAX_STAGE, SEEDS, type SeedKind } from '../data/seeds';
import type { Plant, Sim } from '../sim';

/**
 * The event director: decides what happens, when, and makes sure the
 * world keeps surprising. Every event is a fresh combination of parts,
 * remembered by its signature so the exact same one never comes back.
 */

const TPS = 20;

export interface Happening {
  id: number;
  kind: string;
  /** The combination that makes it unique. */
  sig: string;
  rarity: Rarity;
  subject: string;
  variant: string;
  /** Tile the event is anchored to. */
  gx: number;
  gy: number;
  start: number;
  end: number;
  /** Small integer for colours and shapes. */
  look: number;
  outcome: Outcome;
  text: string;
}

export interface Wish {
  id: number;
  wish: WishId;
  line: string;
  /** Home of the inhabitant who asked. */
  gx: number;
  gy: number;
  start: number;
  /** How many matching things existed when it was asked: one more grants it. */
  baseline: number;
}

export interface DiaryEntry {
  day: number;
  season: string;
  title: string;
  text: string;
  rarity: Rarity | 'wish';
  kind: string;
}

export interface DirectorState {
  history: [string, number][];
  sentences: number[];
  diary: DiaryEntry[];
  seen: string[];
  wishes: Wish[];
  chains: { at: number; type: 'travelerGift'; gx: number; gy: number }[];
  next: Record<Rarity | 'wish', number>;
  flags: Record<string, number>;
  nextId: number;
}

/** Seconds between events of each tier: [min, max]. */
const PACE: Record<Rarity | 'wish', [number, number]> = {
  common: [28, 60],
  unusual: [200, 380],
  rare: [800, 1500],
  legendary: [2700, 5400],
  wish: [180, 330],
};
const MAX_ACTIVE = 3;
const MAX_WISHES = 2;
const DIARY_LIMIT = 200;

export type Calendar = () => Date;

export class Director {
  /** Events currently on screen (not saved: they are short). */
  active: Happening[] = [];
  history = new Map<string, number>();
  private sentences = new Set<number>();
  diary: DiaryEntry[] = [];
  seen = new Set<string>();
  wishes: Wish[] = [];
  private chains: DirectorState['chains'] = [];
  next: DirectorState['next'];
  private flags: Record<string, number> = {};
  private nextId = 1;
  private salt = 0;

  constructor(
    private sim: Sim,
    private calendar: Calendar = () => new Date(),
  ) {
    // The first small thing happens soon, so a new world feels alive at once.
    this.next = {
      common: 40 * TPS,
      unusual: 300 * TPS,
      rare: 1200 * TPS,
      legendary: 4000 * TPS,
      wish: 150 * TPS,
    };
  }

  private rand() {
    return hash2(this.sim.tick, 0x4e5 + this.salt++, this.sim.seed ^ 0xe7e7);
  }
  private pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.rand() * arr.length)]!;
  }
  private span([a, b]: [number, number]) {
    return Math.round((a + (b - a) * this.rand()) * TPS);
  }

  moment(): Moment {
    const t = this.sim.clock.timeOfDay;
    if (t >= 0.2 && t < 0.32) return 'dawn';
    if (t >= 0.32 && t < 0.68) return 'day';
    if (t >= 0.68 && t < 0.8) return 'dusk';
    return 'night';
  }

  /** Called once per simulated second. */
  update() {
    this.salt = 0;
    const tick = this.sim.tick;
    this.active = this.active.filter((e) => e.end > tick);

    this.specials();

    for (const tier of ['legendary', 'rare', 'unusual', 'common'] as Rarity[]) {
      if (tick < this.next[tier] || this.active.length >= MAX_ACTIVE) continue;
      const ok = this.startRandom(tier);
      // If nothing fits right now, try again a little later instead of waiting a whole cycle.
      this.next[tier] = tick + (ok ? this.span(PACE[tier]) : 30 * TPS);
    }

    if (tick >= this.next.wish) {
      this.askWish();
      this.next.wish = tick + this.span(PACE.wish);
    }
    this.checkWishes();
    this.runChains();
  }

  // ---------- Picking events ----------

  private fits(def: EventKindDef, moment: Moment) {
    const c = this.sim.clock;
    if (!def.moments.includes(moment)) return false;
    if (def.seasons && !def.seasons.includes(c.season)) return false;
    const w = c.weather.intensity > 0.2 ? c.weather.kind : 'clear';
    if (def.weather && !def.weather.includes(w)) return false;
    if (def.notWeather?.includes(w)) return false;
    return true;
  }

  private plantsWhere(f: (p: Plant) => boolean) {
    const out: Plant[] = [];
    for (const p of this.sim.plants.values()) if (f(p)) out.push(p);
    return out.sort((a, b) => this.sim.idx(a.gx, a.gy) - this.sim.idx(b.gx, b.gy));
  }

  /** A real spot of the kind an event needs, or null if the world has none yet. */
  /**
   * The passing boat crosses the screen in a straight line from its spot
   * (see the renderer): accept the spot only if that whole course is water.
   */
  private sailable(x: number, y: number) {
    const sim = this.sim;
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const px = (-180 + 360 * t) / 32;
      const py = (30 + 40 * t) / 16;
      const gx = Math.round(x + (px + py) / 2);
      const gy = Math.round(y + (py - px) / 2);
      if (!sim.inside(gx, gy)) return false;
      if (!isWater(sim.island.tiles[sim.idx(gx, gy)]!.kind)) return false;
      if (sim.plants.has(sim.idx(gx, gy))) return false;
    }
    return true;
  }

  private spot(anchor: Anchor, kind: string): [number, number] | null {
    const sim = this.sim;
    const chunks = [...sim.island.revealed.keys()].sort((a, b) => a - b);
    const chunk = () => chunkXY(this.pick(chunks));
    switch (anchor) {
      case 'sky': {
        const [cx, cy] = chunk();
        return [cx * CHUNK + CHUNK / 2, cy * CHUNK + CHUNK / 2];
      }
      case 'coast':
      case 'meadow': {
        for (let tries = 0; tries < 60; tries++) {
          const [cx, cy] = chunk();
          const x = cx * CHUNK + 3 + Math.floor(this.rand() * (CHUNK - 6));
          const y = cy * CHUNK + 3 + Math.floor(this.rand() * (CHUNK - 6));
          const t = sim.island.tiles[sim.idx(x, y)]!;
          if (anchor === 'meadow') {
            if ((t.kind === 'grass' || t.kind === 'meadow') && !sim.plants.has(sim.idx(x, y)))
              return [x, y];
            continue;
          }
          if (!isWater(t.kind)) continue;
          if (kind === 'boat' && !this.sailable(x, y)) continue;
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ] as const)
            if (!isWater(sim.island.tiles[sim.idx(x + dx, y + dy)]!.kind)) return [x, y];
        }
        return null;
      }
      case 'garden': {
        const g = this.plantsWhere((p) => p.kind === 'moss' && p.stage >= 2);
        return g.length ? [this.pick(g).gx, this.pick(g).gy] : null;
      }
      case 'houses': {
        const h = this.plantsWhere((p) => p.kind === 'wood' && p.form !== 'bridge' && p.stage >= 2);
        if (!h.length || (kind === 'harvest' && h.length < 3)) return null;
        const p = this.pick(h);
        return [p.gx, p.gy];
      }
      case 'bridge': {
        const b = this.plantsWhere((p) => p.form === 'bridge' && p.stage === MAX_STAGE);
        if (b.length < 2) return null;
        const p = this.pick(b);
        return [p.gx, p.gy];
      }
      case 'tower': {
        const t = this.plantsWhere(
          (p) =>
            p.stage === MAX_STAGE &&
            (p.kind === 'lighthouse' || p.form === 'beacon' || (p.kind === 'stone' && !p.form)),
        );
        if (!t.length) return null;
        const p = this.pick(t);
        return [p.gx, p.gy];
      }
    }
  }

  private placeOf(gx: number, gy: number) {
    const key = chunkKey(Math.floor(gx / CHUNK), Math.floor(gy / CHUNK));
    return BIOMES[this.sim.island.revealed.get(key) ?? 'home'];
  }

  /** Try to start a never-seen combination of a kind of this tier. */
  private startRandom(tier: Rarity) {
    const moment = this.moment();
    const kinds = EVENT_KINDS.filter(
      (k) => k.rarity === tier && !k.special && this.fits(k, moment),
    );
    if (!kinds.length) return false;
    for (let attempt = 0; attempt < 12; attempt++) {
      const def = this.pick(kinds);
      const spot = this.spot(def.anchor, def.id);
      if (!spot) continue;
      if (this.start(def, spot, moment)) return true;
    }
    return false;
  }

  /** Build the combination, check it is new, and start it. */
  private start(def: EventKindDef, [gx, gy]: [number, number], moment: Moment, force = false) {
    const c = this.sim.clock;
    const subject = this.pick(def.subjects);
    const variant = this.pick(def.variants);
    const place = chunkKey(Math.floor(gx / CHUNK), Math.floor(gy / CHUNK));
    const weather = c.weather.intensity > 0.2 ? c.weather.kind : 'clear';
    const sig = [def.id, subject, variant, place, c.season, moment, weather].join('|');
    if (!force && this.history.has(sig)) return false;

    const outcome = weighted(def.outcomes, this.rand());
    const text = this.sentence(def, subject, variant, gx, gy, moment);
    const ev: Happening = {
      id: this.nextId++,
      kind: def.id,
      sig,
      rarity: def.rarity,
      subject,
      variant,
      gx,
      gy,
      start: this.sim.tick,
      end: this.sim.tick + this.span(def.duration),
      look: Math.floor(this.rand() * 4),
      outcome,
      text,
    };
    this.history.set(sig, this.sim.tick);
    this.seen.add(def.id);
    this.active.push(ev);
    this.write({ title: def.title, text, rarity: def.rarity, kind: def.id });
    this.sim.events.push({ type: 'happening', ev });
    this.applyOutcome(ev);
    return true;
  }

  /** A diary line, never written twice. */
  private sentence(
    def: EventKindDef,
    s: string,
    v: string,
    gx: number,
    gy: number,
    moment: Moment,
  ) {
    const place = this.placeOf(gx, gy);
    let text = '';
    for (let tries = 0; tries < 12; tries++) {
      const opening = this.pick(MOMENT_WORDS[moment]);
      const action = this.pick(def.phrases).replace('{s}', s).replace('{v}', v);
      const where = this.pick(PLACE_WORDS[def.anchor]).replace('{d}', place.of);
      const closing = this.pick(CLOSINGS);
      text = `${opening} ${action} ${where}, ${closing}`
        .replace(/,\s*,/g, ',')
        .replace(/\s+/g, ' ');
      const h = hashText(text);
      if (!this.sentences.has(h)) {
        this.sentences.add(h);
        break;
      }
    }
    return text;
  }

  private write(e: Omit<DiaryEntry, 'day' | 'season'>) {
    this.diary.push({ day: this.sim.clock.day, season: this.sim.clock.season, ...e });
    if (this.diary.length > DIARY_LIMIT) this.diary.splice(0, this.diary.length - DIARY_LIMIT);
  }

  // ---------- What events leave behind ----------

  private giveSeed(kind: SeedKind, gx: number, gy: number, amount = 1) {
    const sim = this.sim;
    sim.pouch[kind] += amount;
    sim.events.push({ type: 'reward', gx, gy, kind, amount });
    if (!sim.discovered.has(kind)) {
      sim.discovered.add(kind);
      sim.events.push({ type: 'discovered', kind });
    }
  }

  private rareSeed(): SeedKind {
    const rare: SeedKind[] = ['bell', 'mill', 'lighthouse'];
    const unknown = rare.filter((k) => !this.sim.discovered.has(k));
    return this.pick(unknown.length ? unknown : rare);
  }

  private applyOutcome(ev: Happening) {
    const sim = this.sim;
    if (ev.outcome === 'seed') this.giveSeed(this.pick(BASE_SEEDS), ev.gx, ev.gy);
    if (ev.outcome === 'seeds') {
      this.giveSeed(this.rareSeed(), ev.gx, ev.gy);
      this.giveSeed(this.pick(BASE_SEEDS), ev.gx, ev.gy, 2);
    }
    if (ev.outcome === 'pollen') {
      // Pollen bubbles bloom on a few mature plants, even beyond the usual calm limit.
      const mature = this.plantsWhere(
        (p) => p.stage === MAX_STAGE && p.gen === 0 && !sim.pollen.has(sim.idx(p.gx, p.gy)),
      );
      for (let k = 0; k < Math.min(3, mature.length); k++) {
        const p = mature[Math.floor(this.rand() * mature.length)]!;
        const i = sim.idx(p.gx, p.gy);
        if (sim.pollen.has(i)) continue;
        sim.pollen.set(i, { kind: p.kind, born: sim.tick });
        sim.events.push({ type: 'pollen', gx: p.gx, gy: p.gy, kind: p.kind });
      }
    }
  }

  /** Debug: start an event of this kind right now, wherever it can happen. */
  force(kind: string) {
    const def = KIND_BY_ID.get(kind);
    if (!def) return false;
    const spot = this.spot(def.anchor, def.id) ?? this.spot('sky', def.id);
    return spot ? this.start(def, spot, this.moment(), true) : false;
  }

  // ---------- Seasons and calendar ----------

  private specials() {
    const c = this.sim.clock;
    const year = Math.floor((c.day - 1) / 16);
    const moment = this.moment();
    const once = (flag: string, value: number, def: EventKindDef | undefined, ok: boolean) => {
      if (!def || !ok || this.flags[flag] === value || this.active.length >= MAX_ACTIVE) return;
      if (!this.fits(def, moment)) return;
      const spot = this.spot(def.anchor, def.id);
      if (!spot) return;
      if (this.start(def, spot, moment, true)) this.flags[flag] = value;
    };
    once(
      'firstSnow',
      year,
      KIND_BY_ID.get('firstSnow'),
      c.weather.kind === 'snow' && c.weather.intensity > 0.3,
    );
    once('bloom', year, KIND_BY_ID.get('bloom'), c.season === 'spring' && c.seasonT < 0.4);
    once(
      'solstice',
      year,
      KIND_BY_ID.get('solstice'),
      c.season === 'summer' && c.seasonT > 0.45 && c.seasonT < 0.6,
    );
    once('harvest', year, KIND_BY_ID.get('harvest'), c.season === 'autumn' && c.seasonT > 0.3);
    // Real calendar: the last nights of the year and the first of the next one.
    const d = this.calendar();
    const festive =
      (d.getMonth() === 11 && d.getDate() >= 24) || (d.getMonth() === 0 && d.getDate() <= 6);
    once('yearEnd', c.day, KIND_BY_ID.get('fireworks'), festive);
  }

  // ---------- Wishes ----------

  private houses() {
    return this.plantsWhere((p) => p.kind === 'wood' && p.form !== 'bridge' && p.stage >= 2);
  }

  /** How many things currently satisfy a wish (one more than at the start grants it). */
  count(id: WishId, w?: { gx: number; gy: number }): number {
    const sim = this.sim;
    const near = (p: Plant, r: number) =>
      !w || Math.max(Math.abs(p.gx - w.gx), Math.abs(p.gy - w.gy)) <= r;
    const byWater = (p: Plant) => {
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++)
          if (isWater(sim.island.tiles[sim.idx(p.gx + dx, p.gy + dy)]!.kind)) return true;
      return false;
    };
    const n = (f: (p: Plant) => boolean) => this.plantsWhere(f).length;
    switch (id) {
      case 'seaTower':
        return n(
          (p) =>
            p.stage === MAX_STAGE &&
            (p.kind === 'lighthouse' ||
              p.form === 'beacon' ||
              (p.kind === 'stone' && !p.form && !p.base)) &&
            byWater(p),
        );
      case 'bridge':
        return n((p) => p.form === 'bridge' && p.stage === MAX_STAGE);
      case 'garden':
        return n((p) => p.kind === 'moss' && p.stage >= 2 && near(p, 4));
      case 'lantern':
        return n((p) => p.kind === 'glass' && p.stage >= 2);
      case 'fountain':
        return n((p) => p.kind === 'water' && p.stage >= 2);
      case 'greenRoof':
        return n((p) => p.form === 'greenroof');
      case 'mill':
        return n((p) => p.kind === 'mill' && p.stage === MAX_STAGE);
      case 'bell':
        return n((p) => p.kind === 'bell' && p.stage === MAX_STAGE);
      case 'traveler':
        return this.houses().length;
    }
  }

  private askWish() {
    const homes = this.houses();
    if (!homes.length || this.wishes.length >= MAX_WISHES) return;
    const options = WISHES.filter(
      (w) =>
        !this.wishes.some((a) => a.wish === w.id) &&
        (w.needs ?? []).every((k) => this.sim.discovered.has(k as SeedKind)),
    );
    if (!options.length) return;
    const def = this.pick(options);
    const home = this.pick(homes);
    const wish: Wish = {
      id: this.nextId++,
      wish: def.id,
      line: this.pick(def.lines),
      gx: home.gx,
      gy: home.gy,
      start: this.sim.tick,
      baseline: 0,
    };
    wish.baseline = this.count(def.id, wish);
    this.wishes.push(wish);
    this.sim.events.push({ type: 'wish', wish });
  }

  private checkWishes() {
    for (const w of [...this.wishes]) {
      if (this.count(w.wish, w) <= w.baseline) continue;
      this.wishes = this.wishes.filter((x) => x.id !== w.id);
      const def = WISHES.find((d) => d.id === w.wish)!;
      this.write({ title: 'Desiderio esaudito', text: def.granted, rarity: 'wish', kind: w.wish });
      this.sim.events.push({ type: 'wishGranted', wish: w, text: def.granted });
      this.sim.stats.wishes++;
      // A thank-you: a seed of the thing itself and one surprise.
      const related: Partial<Record<WishId, SeedKind>> = {
        seaTower: 'stone',
        bridge: 'wood',
        garden: 'moss',
        lantern: 'glass',
        fountain: 'water',
        greenRoof: 'moss',
        mill: 'mill',
        bell: 'bell',
        traveler: 'wood',
      };
      this.giveSeed(related[w.wish] ?? 'moss', w.gx, w.gy, 2);
      if (w.wish === 'traveler')
        this.chains.push({
          at: this.sim.tick + this.span([180, 300]),
          type: 'travelerGift',
          gx: w.gx,
          gy: w.gy,
        });
      else this.giveSeed(this.pick(BASE_SEEDS), w.gx, w.gy);
    }
  }

  private runChains() {
    const now = this.sim.tick;
    for (const ch of this.chains.filter((c) => c.at <= now)) {
      const seed = this.rareSeed();
      this.write({
        title: 'Il dono del viandante',
        text: `Sulla soglia di casa il viandante ha lasciato un seme ${SEEDS[seed].rare ? 'mai visto' : 'speciale'}: ${SEEDS[seed].name.toLowerCase()}.`,
        rarity: 'rare',
        kind: 'travelerGift',
      });
      this.seen.add('travelerGift');
      this.giveSeed(seed, ch.gx, ch.gy, 2);
      this.sim.events.push({ type: 'chain', text: this.diary[this.diary.length - 1]!.text });
    }
    this.chains = this.chains.filter((c) => c.at > now);
  }

  // ---------- Saving ----------

  save(): DirectorState {
    return {
      history: [...this.history.entries()],
      sentences: [...this.sentences],
      diary: this.diary.map((d) => ({ ...d })),
      seen: [...this.seen],
      wishes: this.wishes.map((w) => ({ ...w })),
      chains: this.chains.map((c) => ({ ...c })),
      next: { ...this.next },
      flags: { ...this.flags },
      nextId: this.nextId,
    };
  }

  load(s: DirectorState) {
    this.history = new Map(s.history);
    this.sentences = new Set(s.sentences);
    this.diary = s.diary.map((d) => ({ ...d }));
    this.seen = new Set(s.seen);
    this.wishes = s.wishes.map((w) => ({ ...w }));
    this.chains = s.chains.map((c) => ({ ...c }));
    this.next = { ...this.next, ...s.next };
    this.flags = { ...s.flags };
    this.nextId = s.nextId;
    this.active = [];
  }
}

function weighted<T>(items: [T, number][], r: number): T {
  const total = items.reduce((a, [, w]) => a + w, 0);
  let acc = 0;
  for (const [v, w] of items) {
    acc += w / total;
    if (r < acc) return v;
  }
  return items[items.length - 1]![0];
}

function hashText(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
