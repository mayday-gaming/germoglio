import { hash2 } from '../../core/rng';
import { SPECIAL_BIOMES, type Biome } from '../../world/biomes';
import { CHUNK, chunkKey, frontier } from '../../world/world';
import { DAY_SECONDS, TICKS_PER_SECOND } from '../clock';
import { BASE_SEEDS, LEVEL_UNLOCKS, MAX_STAGE, SEEDS, type SeedKind } from '../data/seeds';
import type { Plant, Sim } from '../sim';
import { HERB_PAGES, WONDER_ORDER } from '../wonders';
import {
  ACHIEVEMENTS,
  QUESTS,
  slotsFor,
  starsForLevel,
  TIMED_CHANCE,
  TIMED_DAYS,
  tiersFor,
  type Goal,
  type Tier,
} from './data';

/**
 * Quests, stars, the village level and achievements. Progress is measured
 * on the world itself (plants that exist now and did not when the quest
 * began), so nothing can be missed or counted twice.
 */

export interface Quest {
  id: number;
  template: string;
  tier: Tier;
  goal: Goal;
  start: number;
  /** Tick by which it must be done (timed quests only). */
  deadline?: number;
  stars: number;
  reward: Partial<Record<SeedKind, number>>;
  /** Plants that already matched at the start, or a counter's starting value. */
  baselinePlants?: number[];
  baselineValue?: number;
}

export interface VillageState {
  quests: Quest[];
  stars: number;
  level: number;
  achieved: string[];
  nextQuestAt: number;
  lastRerollDay: number;
  nextId: number;
}

const TPS = TICKS_PER_SECOND;
const QUEST_GAP = 20; // seconds before a new quest fills an empty slot

export class Village {
  quests: Quest[] = [];
  /** Stars toward the next level. */
  stars = 0;
  level = 1;
  achieved = new Set<string>();
  private nextQuestAt = 0;
  private lastRerollDay = -1;
  private nextId = 1;
  private salt = 0;

  constructor(private sim: Sim) {}

  private rand() {
    return hash2(this.sim.tick, 0x711 + this.salt++, this.sim.seed ^ 0x7111);
  }
  private pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.rand() * arr.length)]!;
  }

  // ---------- Measuring ----------

  private biomeOf(p: Plant): Biome {
    const key = chunkKey(Math.floor(p.gx / CHUNK), Math.floor(p.gy / CHUNK));
    return this.sim.island.revealed.get(key) ?? 'home';
  }

  /** Plants that answer a goal right now (by index). */
  private matching(goal: Goal): number[] {
    const out: number[] = [];
    for (const [k, p] of this.sim.plants) {
      let ok = false;
      if (goal.type === 'grow') {
        ok =
          p.kind === goal.seed &&
          p.form !== 'bridge' &&
          p.stage >= goal.stage &&
          (!goal.biome || this.biomeOf(p) === goal.biome);
      } else if (goal.type === 'form') {
        const need =
          goal.form === 'bridge' || goal.form === 'arch' || goal.form === 'pier' ? MAX_STAGE : 2;
        ok = p.form === goal.form && p.stage >= need;
      }
      if (ok) out.push(k);
    }
    return out.sort((a, b) => a - b);
  }

  private counter(goal: Goal): number {
    const s = this.sim;
    switch (goal.type) {
      case 'stat':
        return s.stats[goal.stat];
      case 'lands':
        return s.reveals.length;
      case 'events':
        return s.director.history.size;
      case 'herb':
        return s.wonders.herb.size;
      default:
        return 0;
    }
  }

  /** How far along a quest is: [done, needed]. */
  progress(q: Quest): [number, number] {
    const g = q.goal;
    if (g.type === 'grow' || g.type === 'form') {
      const base = new Set(q.baselinePlants ?? []);
      const done = this.matching(g).filter((k) => !base.has(k)).length;
      return [Math.min(done, g.count), g.count];
    }
    if (g.type === 'happy') return [Math.min(this.sim.hood.happyCount(), g.count), g.count];
    if (g.type === 'district') return [Math.min(this.sim.hood.topDistrict(), g.level), g.level];
    if (g.type === 'vitality')
      return [Math.min(Math.floor(this.sim.vitality()), g.target), g.target];
    const done = this.counter(g) - (q.baselineValue ?? 0);
    return [Math.min(Math.max(0, done), g.count), g.count];
  }

  // ---------- Making quests ----------

  private makeQuest(): Quest | null {
    const s = this.sim;
    const biomes = [...new Set(s.island.revealed.values())].filter((b) => b !== 'home');
    const ctx = {
      discovered: s.discovered,
      biomes,
      vitality: s.vitality(),
      frontier: frontier(s.island).length > 0,
      pick: <T>(arr: readonly T[]) => this.pick(arr),
    };
    const active = new Set(this.quests.map((q) => q.template));
    const options = QUESTS.filter((t) => t.minLevel <= this.level && !active.has(t.id));
    const tiers = tiersFor(this.level);
    for (let tries = 0; tries < 20 && options.length; tries++) {
      const tpl = this.pick(options);
      const tier = weighted(tiers, this.rand());
      const goal = tpl.goal(tier, ctx);
      if (!goal) continue;
      const timed = (goal.type === 'grow' || goal.type === 'form') && this.rand() < TIMED_CHANCE;
      const q: Quest = {
        id: this.nextId++,
        template: tpl.id,
        tier,
        goal,
        start: s.tick,
        stars: tier + (timed ? 1 : 0),
        reward: this.rewardFor(goal, tier, timed),
      };
      if (timed) q.deadline = s.tick + Math.round(TIMED_DAYS * DAY_SECONDS * TPS);
      if (goal.type === 'grow' || goal.type === 'form') q.baselinePlants = this.matching(goal);
      else if (goal.type !== 'vitality') q.baselineValue = this.counter(goal);
      if (goal.type === 'vitality' && s.vitality() >= goal.target) continue;
      return q;
    }
    return null;
  }

  private rewardFor(goal: Goal, tier: Tier, timed: boolean) {
    const r: Partial<Record<SeedKind, number>> = {};
    const add = (k: SeedKind, n: number) => (r[k] = (r[k] ?? 0) + n);
    if (goal.type === 'grow' && !SEEDS[goal.seed].rare) add(goal.seed, tier);
    add(this.pick(BASE_SEEDS), tier + (timed ? 2 : 1));
    if (tier === 3 && this.rand() < 0.5) add(this.pick(['bell', 'mill', 'lighthouse'] as const), 1);
    return r;
  }

  /** Swap one quest for another, once per island day. */
  canReroll() {
    return this.lastRerollDay !== this.sim.clock.day;
  }

  reroll(id: number) {
    if (!this.canReroll()) return false;
    const i = this.quests.findIndex((q) => q.id === id);
    if (i < 0) return false;
    const fresh = this.makeQuest();
    if (!fresh) return false;
    this.quests.splice(i, 1, fresh);
    this.lastRerollDay = this.sim.clock.day;
    this.sim.events.push({ type: 'questNew', quest: fresh });
    return true;
  }

  // ---------- Every second ----------

  update() {
    this.salt = 0;
    const s = this.sim;

    for (const q of [...this.quests]) {
      const [done, need] = this.progress(q);
      if (done >= need) {
        this.quests = this.quests.filter((x) => x.id !== q.id);
        this.give(q.reward);
        this.stars += q.stars;
        s.events.push({ type: 'questDone', quest: q });
        this.nextQuestAt = s.tick + QUEST_GAP * TPS;
      } else if (q.deadline !== undefined && s.tick > q.deadline) {
        this.quests = this.quests.filter((x) => x.id !== q.id);
        s.events.push({ type: 'questExpired', quest: q });
        this.nextQuestAt = s.tick + QUEST_GAP * TPS;
      }
    }

    // A fresh world gets its first quests at once; later ones arrive after a short pause.
    const slots = slotsFor(this.level);
    const firstFill = this.nextId === 1;
    while (this.quests.length < slots && (firstFill || s.tick >= this.nextQuestAt)) {
      const q = this.makeQuest();
      if (!q) break;
      this.quests.push(q);
      s.events.push({ type: 'questNew', quest: q });
      if (!firstFill) this.nextQuestAt = s.tick + QUEST_GAP * TPS;
    }

    this.checkAchievements();
    this.checkUnlocks();

    while (this.stars >= starsForLevel(this.level)) {
      this.stars -= starsForLevel(this.level);
      this.level++;
      const gift: Partial<Record<SeedKind, number>> = {};
      for (let i = 0; i < 2 + this.level; i++) {
        const k = this.pick(BASE_SEEDS);
        gift[k] = (gift[k] ?? 0) + 1;
      }
      if (this.level % 3 === 0) {
        const rare = this.pick(['bell', 'mill', 'lighthouse'] as const);
        gift[rare] = (gift[rare] ?? 0) + 1;
      }
      for (const u of LEVEL_UNLOCKS)
        if (u.level === this.level) gift[u.kind] = (gift[u.kind] ?? 0) + u.gift;
      this.give(gift);
      s.events.push({ type: 'levelUp', level: this.level, gift });
    }
  }

  /** Worlds saved before new seeds existed still get them for the levels already reached. */
  private checkUnlocks() {
    const s = this.sim;
    for (const u of LEVEL_UNLOCKS)
      if (this.level >= u.level && !s.discovered.has(u.kind)) this.give({ [u.kind]: u.gift });
  }

  /** Seeds unlocked by a level that the village has not reached yet. */
  static lockedAt(level: number): SeedKind[] {
    return LEVEL_UNLOCKS.filter((u) => u.level > level).map((u) => u.kind);
  }

  private give(gift: Partial<Record<SeedKind, number>>) {
    const s = this.sim;
    for (const [k, n] of Object.entries(gift) as [SeedKind, number][]) {
      s.pouch[k] += n;
      if (!s.discovered.has(k)) {
        s.discovered.add(k);
        s.events.push({ type: 'discovered', kind: k });
      }
    }
  }

  // ---------- Achievements ----------

  private checkAchievements() {
    const s = this.sim;
    const plants = [...s.plants.values()];
    const count = (f: (p: Plant) => boolean) => plants.filter(f).length;
    const inBiome = (biome: Biome, f: (p: Plant) => boolean) =>
      plants.some((p) => f(p) && this.biomeOf(p) === biome);
    const tests: Record<string, () => boolean> = {
      firstSeed: () => s.stats.planted >= 1,
      firstMature: () => s.stats.matured >= 1,
      firstCombo: () => plants.some((p) => !!p.form && p.stage >= 2),
      firstBridge: () => count((p) => p.form === 'bridge' && p.stage === MAX_STAGE) >= 1,
      arch: () => plants.some((p) => p.form === 'arch'),
      rare1: () => ['bell', 'mill', 'lighthouse'].some((k) => s.discovered.has(k as SeedKind)),
      rare3: () => ['bell', 'mill', 'lighthouse'].every((k) => s.discovered.has(k as SeedKind)),
      lands3: () => s.reveals.length >= 3,
      lands8: () => s.reveals.length >= 8,
      houses10: () => count((p) => p.kind === 'wood' && p.form !== 'bridge' && p.stage >= 2) >= 10,
      plants50: () => plants.length >= 50,
      pollen50: () => s.stats.pollen >= 50,
      pollen200: () => s.stats.pollen >= 200,
      wishes5: () => s.stats.wishes >= 5,
      wishes20: () => s.stats.wishes >= 20,
      kinds10: () => s.director.seen.size >= 10,
      legendary: () => s.director.diary.some((d) => d.rarity === 'legendary'),
      cliffLight: () => inBiome('cliffs', (p) => p.kind === 'lighthouse' && p.stage === MAX_STAGE),
      birchMill: () => inBiome('birch', (p) => p.kind === 'mill' && p.stage === MAX_STAGE),
      snowBell: () => inBiome('snowy', (p) => p.kind === 'bell' && p.stage === MAX_STAGE),
      marshGlass: () => inBiome('marsh', (p) => p.kind === 'glass' && p.stage === MAX_STAGE),
      winterWarm: () =>
        s.clock.season === 'winter' &&
        count(
          (p) =>
            p.stage < 2 &&
            p.kind !== 'stone' &&
            p.kind !== 'glass' &&
            p.form !== 'bridge' &&
            !p.frozen,
        ) >= 3,
      firstTree: () => count((p) => p.kind === 'tree' && p.stage === MAX_STAGE) >= 1,
      forest: () => count((p) => p.kind === 'tree' && p.stage === MAX_STAGE) >= 10,
      treehouse: () => plants.some((p) => p.form === 'treehouse' && p.stage >= 2),
      park: () => plants.some((p) => p.form === 'park'),
      meadow: () => count((p) => p.kind === 'flowers' && p.stage === MAX_STAGE) >= 12,
      hive: () => plants.some((p) => p.kind === 'hive' && p.stage >= 2),
      honey: () => s.stats.honey >= 30,
      happyHome: () => s.hood.happyCount() >= 1,
      happyTen: () => s.hood.happyCount() >= 10,
      district: () => s.hood.districts.length > 0,
      districtTop: () => s.hood.topDistrict() >= 5,
      gardener: () => s.stats.brambles >= 20,
      stormHeld: () => s.stats.stormsHeld >= 1,
      droughtPassed: () => s.stats.droughtsPassed >= 1,
      festival: () => s.stats.festivals >= 1,
      firstTrade: () => s.stats.trades >= 1,
      merchant: () => s.stats.trades >= 10,
      farIsles: () => SPECIAL_BIOMES.every((b) => [...s.island.revealed.values()].includes(b)),
      lavaFlower: () => plants.some((p) => p.kind === 'ember' && p.stage === MAX_STAGE),
      glowNight: () => count((p) => p.kind === 'lumen' && p.stage === MAX_STAGE) >= 3,
      wonderFirst: () => s.wonders.found.size >= 1,
      wonderAll: () => s.wonders.found.size >= WONDER_ORDER.length,
      herbHalf: () => s.wonders.herb.size >= HERB_PAGES.length / 2,
      herbAll: () => s.wonders.herb.size >= HERB_PAGES.length,
      level5: () => this.level >= 5,
      level10: () => this.level >= 10,
    };
    for (const a of ACHIEVEMENTS) {
      if (this.achieved.has(a.id) || !tests[a.id]?.()) continue;
      this.achieved.add(a.id);
      this.stars += a.stars;
      s.events.push({ type: 'achievement', id: a.id });
    }
  }

  // ---------- Saving ----------

  save(): VillageState {
    return {
      quests: this.quests.map((q) => structuredClone(q)),
      stars: this.stars,
      level: this.level,
      achieved: [...this.achieved],
      nextQuestAt: this.nextQuestAt,
      lastRerollDay: this.lastRerollDay,
      nextId: this.nextId,
    };
  }

  load(v: VillageState) {
    this.quests = v.quests.map((q) => structuredClone(q));
    this.stars = v.stars;
    this.level = v.level;
    this.achieved = new Set(v.achieved);
    this.nextQuestAt = v.nextQuestAt;
    this.lastRerollDay = v.lastRerollDay;
    this.nextId = v.nextId;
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
