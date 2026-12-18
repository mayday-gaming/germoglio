import { startLoop } from './core/loop';
import { randomSeedCode } from './core/rng';
import { t } from './i18n';
import { attachInput } from './input/input';
import { Renderer, type Picked, type Tone } from './render/renderer';
import { lastSeed, loadWorld, saveWorld } from './save/storage';
import { MAX_STAGE, SEEDS } from './sim/data/seeds';
import { Sim, plantName, type PlantResult } from './sim/sim';
import { createHud, type Inspect } from './ui/hud';
import { generateIsland } from './world/island';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new Renderer(canvas);

const params = new URLSearchParams(location.search);
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
renderer.motion = reduced ? 0.35 : 1;
renderer.showFps = params.has('debug');
/** Debug only: `?speed=10` makes everything grow ten times faster. */
const speed = Math.max(0.1, Math.min(50, Number(params.get('speed')) || 1));

let sim: Sim;
let inspected: Picked | null = null;

const hud = createHud(document.getElementById('hud')!, {
  onNewIsland: () => {
    saveWorld(sim.save());
    loadIsland(randomSeedCode());
  },
  hasProgress: () => sim.plants.size > 0,
  onToolChange: (tool) => {
    renderer.showMoisture = tool?.type === 'water';
    renderer.hover(null);
  },
});

function loadIsland(code: string, instant = false) {
  const next = new Sim(generateIsland(code));
  const saved = loadWorld(code);
  if (saved) next.load(saved);
  renderer.setWorld(next, instant, () => {
    sim = next;
    hud.setPouch(sim.pouch);
    hud.setDiscovered(sim.discovered);
    hud.hideInspect();
    inspected = null;
  });
  if (instant) sim = next;
  hud.setSeed(code);
  try {
    const url = new URL(location.href);
    url.searchParams.set('seed', code);
    history.replaceState(null, '', url);
  } catch {
    // Some embedded contexts don't allow history changes; the seed is still shown.
  }
}

loadIsland(params.get('seed')?.toUpperCase() || lastSeed() || randomSeedCode(), true);
renderer.showMoisture = hud.tool()?.type === 'water';

function inspectInfo(p: Picked): Inspect | null {
  const plant = sim.plants.get(sim.idx(p.gx, p.gy));
  if (!plant) return null;
  const def = SEEDS[plant.kind];
  const factor = sim.growthFactor(plant);
  const status =
    plant.stage >= MAX_STAGE
      ? t.mature
      : factor < 0.55
        ? t.thirsty
        : factor > 0.9
          ? t.thriving
          : t.growing;
  const sub = [def.name];
  if (plant.base) sub.push(t.on(SEEDS[plant.base].name));
  if (plant.gen > 0) sub.push(t.selfSown);
  const pollen = sim.pollen.has(sim.idx(p.gx, p.gy));
  return {
    title: plantName(plant),
    subtitle: sub.join(' · '),
    stage: plant.stage,
    moisture: sim.moisture[sim.idx(p.gx, p.gy)]!,
    status: pollen ? t.hasPollen : status,
    hue: def.hue,
  };
}

const anchorOf = (p: Picked) => {
  const c = renderer.tileCenter(p);
  return renderer.worldToScreen(c.x, c.y);
};

const plantMessage = (r: PlantResult, seedName: string) =>
  r === 'empty'
    ? t.pouchEmpty
    : r === 'soil'
      ? t.wrongSoil(seedName)
      : r === 'water'
        ? t.onWater
        : '';

/** Collect a pollen bubble near the touch, if any: the seed flies into the pouch. */
function tryCollect(sx: number, sy: number) {
  const hit = renderer.pickPollen(sx, sy);
  if (!hit) return false;
  const from = renderer.pollenScreen(hit) ?? { x: sx, y: sy };
  const kind = sim.collect(hit.gx, hit.gy);
  if (!kind) return false;
  hud.setDiscovered(sim.discovered, true);
  requestAnimationFrame(() => hud.flyReward(from, kind, 1, { ...sim.pouch }));
  navigator.vibrate?.(12);
  return true;
}

function toneFor(p: Picked): Tone {
  const tool = hud.tool();
  if (!tool) return 'neutral';
  if (tool.type === 'water') return 'ok';
  const r = sim.canPlant(p.gx, p.gy, tool.kind);
  if (r === 'ok' || r === 'stack') return 'ok';
  if (r === 'occupied') return 'neutral';
  return 'bad';
}

attachInput(canvas, renderer.camera, {
  onTap: (sx, sy) => {
    if (tryCollect(sx, sy)) return;
    const p = renderer.pick(sx, sy);
    if (!p) {
      hud.hideInspect();
      return;
    }
    const tool = hud.tool();
    const occupied = sim.plants.has(sim.idx(p.gx, p.gy));

    if (tool?.type === 'water') {
      sim.water(p.gx, p.gy);
      renderer.tap(p, 'ok', 200);
      navigator.vibrate?.(6);
      return;
    }
    const result = tool ? sim.canPlant(p.gx, p.gy, tool.kind) : 'occupied';
    if (occupied && result === 'notReady') {
      const base = sim.plantAt(p.gx, p.gy)!;
      hud.toast(t.notReady(SEEDS[base.kind].name));
    }
    if (occupied && result !== 'stack') {
      renderer.tap(p, 'neutral');
      const info = inspectInfo(p);
      if (info) {
        inspected = p;
        hud.showInspect(info, anchorOf(p));
      }
      return;
    }
    if (!tool) {
      renderer.tap(p, 'neutral');
      const info = inspectInfo(p);
      if (info) {
        inspected = p;
        hud.showInspect(info, anchorOf(p));
      } else hud.hideInspect();
      return;
    }
    hud.hideInspect();
    const r = sim.plant(p.gx, p.gy, tool.kind);
    if (r === 'ok') {
      renderer.tap(p, 'ok', SEEDS[tool.kind].hue);
      hud.setPouch(sim.pouch);
      navigator.vibrate?.(10);
    } else {
      renderer.tap(p, 'bad');
      hud.toast(plantMessage(r, SEEDS[tool.kind].name));
      navigator.vibrate?.([8, 40, 8]);
    }
  },
  onHover: (sx, sy) => {
    const p = renderer.pick(sx, sy);
    renderer.hover(p, p ? toneFor(p) : 'neutral');
  },
  onLeave: () => renderer.hover(null),
  onFirstInteraction: () => hud.dismissHint(),
  onKey: (k) => {
    if (k === 'f') renderer.showFps = !renderer.showFps;
  },
});

window.addEventListener('resize', () => renderer.resize());

// Autosave: every few seconds and whenever the page is hidden.
const persist = () => sim && saveWorld(sim.save());
setInterval(persist, 5000);
document.addEventListener('visibilitychange', () => document.hidden && persist());
window.addEventListener('pagehide', persist);

startLoop({
  update: (tickDt) => sim.step(tickDt * speed),
  render: (_alpha, frameDt, time) => {
    const events = sim.drainEvents();
    if (events.length) {
      renderer.handleEvents(events);
      for (const e of events)
        if (e.type === 'discovered') hud.setDiscovered(sim.discovered, true);
        else if (e.type === 'reward') {
          const c = renderer.tileCenter(e);
          const at = renderer.worldToScreen(c.x, c.y - 30);
          hud.flyReward(at, e.kind, e.amount, { ...sim.pouch });
        }
    }
    renderer.render(frameDt, time);
    if (inspected && hud.inspecting()) hud.moveInspect(inspectInfo(inspected), anchorOf(inspected));
  },
});
