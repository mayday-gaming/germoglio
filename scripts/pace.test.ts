import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { STAGES } from '../src/sim/journey';
import { Sim } from '../src/sim/sim';
import { SEEDS, type SeedKind } from '../src/sim/data/seeds';
import { CHUNK, createWorld, HOME } from '../src/world/world';

/**
 * A rough stand-in for an attentive player: one action every few seconds,
 * planting what the journey asks for, watering, stacking, sailing.
 * Run with: npx vitest run scripts/pace.test.ts
 */
it('pace', () => {
  const sim = new Sim(createWorld('PACE-0001'));
  const o = HOME * CHUNK;
  const ACTION = 5; // seconds between actions
  const HOURS = Number(process.env.HOURS ?? 8);
  const log: string[] = [];
  const tally: Record<string, number> = {};
  let lastStage = 0;
  let spiral = 0;
  const cx = o + 22;
  const cy = o + 22;
  const spot = () => {
    // Walk a square spiral around the island centre, skipping odd tiles for room.
    for (let tries = 0; tries < 4000; tries++) {
      spiral++;
      const r = Math.floor(Math.sqrt(spiral)) % 60;
      const a = spiral * 2.399;
      const x = Math.round(cx + Math.cos(a) * r * 1.3);
      const y = Math.round(cy + Math.sin(a) * r * 1.3);
      if (!sim.plantAt(x, y)) return [x, y] as const;
    }
    return [cx, cy] as const;
  };
  const want = (): SeedKind[] => {
    const st = sim.journey.current;
    const out: SeedKind[] = [];
    for (const ob of st?.objectives ?? []) {
      if (ob.type === 'seed') out.push(ob.seed);
      if (ob.type === 'houses' || ob.type === 'districts' || ob.type === 'happy')
        out.push('wood', 'water', 'moss');
    }
    return out;
  };
  const steps = (HOURS * 3600) / ACTION;
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < ACTION * 4; k++) sim.step(0.25);
    for (const e of sim.drainEvents()) {
      const add = (k: string, n: number) => (tally[k] = (tally[k] ?? 0) + n);
      if (e.type === 'reward') add('seeds:refund', e.amount);
      if (e.type === 'collected') add('seeds:pollen', e.amount);
      if (e.type === 'levelUp')
        add(
          'seeds:level',
          Object.values(e.gift).reduce((a, b) => a + (b ?? 0), 0),
        );
      if (e.type === 'questDone') add('quests', 1);
      if (e.type === 'stageDone')
        add(
          'seeds:stage',
          Object.values(e.stage.gift).reduce((a, b) => a + (b ?? 0), 0),
        );
      add('ev:' + e.type, 1);
    }
    if (i === Math.round(1800 / ACTION)) log.push('TALLY 30min ' + JSON.stringify(tally));
    const plants = [...sim.plants.values()];
    // Explore when everything is ready.
    if (sim.explore())
      log.push(`${(sim.tick / 20 / 60).toFixed(0)} min: new land (${sim.reveals.length})`);
    // Water a young dry plant every other action.
    if (i % 2 === 0) {
      const young = plants.filter((p) => p.stage < 3 && SEEDS[p.kind].thirst > 0.3);
      const p = young[i % Math.max(1, young.length)];
      if (p) sim.water(p.gx, p.gy);
    }
    // Stack: wood on a grown stone or tree, vine on a house, reed on a pond, shell on stone.
    const stacks: [SeedKind, SeedKind][] = [
      ['stone', 'wood'],
      ['tree', 'wood'],
      ['wood', 'vine'],
      ['water', 'reed'],
      ['stone', 'shell'],
      ['pine', 'wood'],
      ['stone', 'glass'],
    ];
    if (i % 3 === 1) {
      const asked = want();
      for (const [base, top] of stacks) {
        if (sim.pouch[top] <= 0 || asked.includes(base)) continue;
        const b = plants.find((p) => p.kind === base && p.stage === 3 && !p.form);
        if (b && sim.plant(b.gx, b.gy, top) === 'ok') break;
      }
      continue;
    }
    // Plant: what the stage asks for first, then whatever the pouch has most of.
    const kinds = (Object.keys(sim.pouch) as SeedKind[]).filter(
      (k) => sim.pouch[k] > 0 && !SEEDS[k].wild,
    );
    if (!kinds.length) continue;
    const asked = want().filter((k) => sim.pouch[k] > 0);
    const kind =
      asked.length && i % 2
        ? asked[i % asked.length]!
        : kinds.sort((a, b) => sim.pouch[b] - sim.pouch[a])[0]!;
    // Keep a small reserve for supplies.
    if (sim.pouch[kind] <= 2 && !asked.includes(kind)) continue;
    for (let t = 0; t < 6; t++) {
      const [x, y] = spot();
      if (sim.plant(x, y, kind) === 'ok') break;
    }
    if (sim.journey.stage !== lastStage) {
      for (let s = lastStage; s < sim.journey.stage; s++)
        log.push(
          `${(sim.tick / 20 / 60).toFixed(0)} min: stage ${s + 1} ${STAGES[s]!.id} done · lv ${sim.village.level} · plants ${plants.length} · pouch ${Object.values(sim.pouch).reduce((a, b) => a + b, 0)}`,
        );
      lastStage = sim.journey.stage;
    }
    if (i % Math.round(1800 / ACTION) === 0)
      log.push(
        `  [${(sim.tick / 20 / 60).toFixed(0)} min] lv ${sim.village.level} ★${sim.village.stars} plants ${plants.length} pouch ${Object.values(sim.pouch).reduce((a, b) => a + b, 0)} pollen ${sim.stats.pollen} stage ${sim.journey.stage + 1}: ${JSON.stringify(sim.journey.progress())}`,
      );
  }
  writeFileSync('/tmp/pace.log', log.join('\n'));
}, 600000);
