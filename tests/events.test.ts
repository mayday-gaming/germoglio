import { describe, expect, it } from 'vitest';
import { clockAt } from '../src/sim/clock';
import { KIND_BY_ID } from '../src/sim/events/data';
import { Director, type Happening } from '../src/sim/events/director';
import { Sim } from '../src/sim/sim';
import { tileAt, isWater } from '../src/world/island';
import { CHUNK, createWorld, HOME } from '../src/world/world';

const ripen = (sim: Sim) => {
  for (let k = 0; k < 5; k++) {
    for (const p of sim.plants.values()) if (p.stage < 3) p.progress = 1;
    sim.step(0.05);
  }
};

/** A small village: houses, gardens, a lantern, a fountain. */
function village(seed = 'K7Q2-9XMB') {
  const sim = new Sim(createWorld(seed));
  for (const k of Object.keys(sim.pouch) as (keyof typeof sim.pouch)[]) sim.pouch[k] = 99;
  const kinds = ['wood', 'moss', 'wood', 'glass', 'moss', 'water', 'wood', 'moss'] as const;
  let n = 0;
  for (let y = HOME * CHUNK; y < (HOME + 1) * CHUNK && n < 24; y += 3)
    for (let x = HOME * CHUNK; x < (HOME + 1) * CHUNK && n < 24; x += 3) {
      const t = tileAt(sim.island, x, y)!;
      if (t.kind === 'grass' && sim.plant(x, y, kinds[n % kinds.length]!) === 'ok') n++;
    }
  ripen(sim);
  sim.drainEvents();
  return sim;
}

/** Jump the clock forward without simulating every tick (the director only reads it). */
function jump(sim: Sim, seconds: number) {
  sim.tick += Math.round(seconds * 20);
  sim.clock = clockAt(sim.tick, sim.seed);
}

describe('event director', () => {
  it('produces thousands of events, never the same twice, always coherent', () => {
    const sim = village();
    const d = new Director(sim, () => new Date(2026, 5, 1));
    const started: Happening[] = [];
    for (let i = 0; i < 10_000; i++) {
      jump(sim, 37);
      d.next.common = 0;
      if (i % 7 === 0) d.next.unusual = 0;
      if (i % 31 === 0) d.next.rare = 0;
      if (i % 97 === 0) d.next.legendary = 0;
      d.active = [];
      const before = sim.events.length;
      d.update();
      for (const e of sim.events.slice(before)) if (e.type === 'happening') started.push(e.ev);
    }
    // Some slots find nothing new that fits the moment: that is fine, the world waits.
    expect(started.length).toBeGreaterThan(3000);
    // Every random combination is unique (seasonal festivities come back each year by design).
    const random = started.filter((e) => !KIND_BY_ID.get(e.kind)!.special);
    expect(new Set(random.map((e) => e.sig)).size).toBe(random.length);
    // Variety: many kinds, many subjects, and no sentence written twice.
    const kinds = new Set(started.map((e) => e.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(12);
    const texts = new Set(started.map((e) => e.text));
    expect(texts.size).toBe(started.length);
    // Coherence with the time and season of each event.
    for (const e of started) {
      const c = clockAt(e.start, sim.seed);
      const def = KIND_BY_ID.get(e.kind)!;
      if (def.seasons) expect(def.seasons).toContain(c.season);
      if (e.kind === 'stars' || e.kind === 'aurora') expect(c.daylight).toBeLessThan(0.5);
    }
    // Rarer things are rarer.
    const count = (r: string) => started.filter((e) => e.rarity === r).length;
    expect(count('common')).toBeGreaterThan(count('unusual'));
    expect(count('unusual')).toBeGreaterThan(count('rare'));
    expect(count('rare')).toBeGreaterThanOrEqual(count('legendary'));
  });

  it('writes a diary and remembers which kinds were seen', () => {
    const sim = village();
    for (let i = 0; i < 200; i++) {
      jump(sim, 90);
      sim.director.next.common = 0;
      sim.director.active = [];
      sim.director.update();
    }
    expect(sim.director.diary.length).toBeGreaterThan(50);
    expect(sim.director.seen.size).toBeGreaterThan(2);
    const save = JSON.parse(JSON.stringify(sim.save()));
    const copy = new Sim(createWorld('K7Q2-9XMB'));
    copy.load(save);
    expect(copy.director.diary).toEqual(sim.director.diary);
    expect([...copy.director.history.keys()]).toEqual([...sim.director.history.keys()]);
  });

  it('celebrates the end of the year with fireworks, only in those days', () => {
    const sim = village();
    const night = () => {
      while (sim.clock.daylight > 0) jump(sim, 20);
    };
    const festive = new Director(sim, () => new Date(2026, 11, 31));
    night();
    festive.update();
    expect(festive.active.some((e) => e.kind === 'fireworks')).toBe(true);
    const plain = new Director(sim, () => new Date(2026, 6, 10));
    plain.update();
    expect(plain.active.some((e) => e.kind === 'fireworks')).toBe(false);
  });
});

describe('wishes', () => {
  it('grants a wish when something new answers it, with a thank-you', () => {
    const sim = village();
    const d = sim.director;
    d.next.wish = 0;
    d.update();
    expect(d.wishes.length).toBe(1);
    const w = d.wishes[0]!;
    // Answer the wish directly by building what it asks for.
    const build: Record<string, () => void> = {
      garden: () => plantNear(sim, w.gx, w.gy, 'moss'),
      lantern: () => plantNear(sim, w.gx, w.gy, 'glass'),
      fountain: () => plantNear(sim, w.gx, w.gy, 'water'),
      traveler: () => plantNear(sim, w.gx, w.gy, 'wood'),
      greenRoof: () => {
        const house = [...sim.plants.values()].find(
          (p) => p.kind === 'wood' && !p.form && p.stage === 3,
        )!;
        sim.plant(house.gx, house.gy, 'moss');
      },
      seaTower: () => plantShore(sim, 'stone'),
      bridge: () => {},
      mill: () => {},
      bell: () => {},
    };
    build[w.wish]!();
    ripen(sim);
    if (w.wish === 'bridge' || w.wish === 'mill' || w.wish === 'bell') return; // not buildable in this tiny test
    const pouch = { ...sim.pouch };
    d.update();
    expect(d.wishes.find((x) => x.id === w.id)).toBeUndefined();
    expect(Object.entries(sim.pouch).some(([k, n]) => n > pouch[k as keyof typeof pouch])).toBe(
      true,
    );
    expect(d.diary.some((e) => e.rarity === 'wish')).toBe(true);
  });

  it('lets the traveler leave a rare seed after finding a home', () => {
    const sim = village();
    const d = sim.director;
    d.wishes.push({
      id: 999,
      wish: 'traveler',
      line: '',
      gx: HOME * CHUNK + 20,
      gy: HOME * CHUNK + 20,
      start: sim.tick,
      baseline: d.count('traveler'),
    });
    plantNear(sim, HOME * CHUNK + 20, HOME * CHUNK + 20, 'wood');
    ripen(sim);
    d.update();
    expect(d.wishes).toHaveLength(0);
    jump(sim, 400);
    d.update();
    expect(d.diary.some((e) => e.kind === 'travelerGift')).toBe(true);
  });
});

function plantNear(sim: Sim, gx: number, gy: number, kind: 'moss' | 'glass' | 'water' | 'wood') {
  for (let r = 1; r < 8; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) if (sim.plant(gx + dx, gy + dy, kind) === 'ok') return;
}

function plantShore(sim: Sim, kind: 'stone') {
  const o = HOME * CHUNK;
  for (let y = o; y < o + CHUNK; y++)
    for (let x = o; x < o + CHUNK; x++) {
      if (isWater(tileAt(sim.island, x, y)!.kind)) continue;
      if (isWater(tileAt(sim.island, x + 1, y)!.kind) && sim.plant(x, y, kind) === 'ok') return;
    }
}
