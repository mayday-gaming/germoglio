import { AudioEngine } from './audio/engine';
import { startLoop } from './core/loop';
import { randomSeedCode } from './core/rng';
import { t } from './i18n';
import { attachInput } from './input/input';
import { Renderer, type Picked, type Tone } from './render/renderer';
import { lastSeed, loadWorld, saveWorld } from './save/storage';
import { tickFor } from './sim/clock';
import { MAX_STAGE, SEEDS } from './sim/data/seeds';
import { Sim, plantName, type PlantResult } from './sim/sim';
import { createHud, type Inspect } from './ui/hud';
import { BIOMES } from './world/biomes';
import { createWorld } from './world/world';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new Renderer(canvas);

const params = new URLSearchParams(location.search);
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
renderer.motion = reduced ? 0.35 : 1;
renderer.showFps = params.has('debug');
/** Debug only: `?speed=10` makes everything grow ten times faster. */
const speed = Math.max(0.1, Math.min(50, Number(params.get('speed')) || 1));

let sim!: Sim;
let inspected: Picked | null = null;

const audio = new AudioEngine();
// Browsers only allow sound after a gesture: unlock on the first touch or click.
const unlockAudio = () => {
  audio.unlock();
  if (audio.running) {
    window.removeEventListener('pointerdown', unlockAudio, true);
    window.removeEventListener('keydown', unlockAudio, true);
  }
};
window.addEventListener('pointerdown', unlockAudio, true);
window.addEventListener('keydown', unlockAudio, true);

const hud = createHud(document.getElementById('hud')!, {
  audio: audio.settings,
  onAudioChange: (s) => audio.setSettings(s),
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
  const next = new Sim(createWorld(code));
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
// Debug only: `?day=13&hour=21` jumps the clock (day 1-4 spring, 5-8 summer, 9-12 autumn, 13-16 winter).
if (params.has('day') || params.has('hour')) {
  sim.tick = tickFor(Number(params.get('day')) || 1, (Number(params.get('hour')) || 9) / 24);
  sim.step(0.05);
}
renderer.showMoisture = hud.tool()?.type === 'water';

function inspectInfo(p: Picked): Inspect | null {
  const plant = sim.plants.get(sim.idx(p.gx, p.gy));
  if (!plant) return null;
  const def = SEEDS[plant.kind];
  const factor = sim.thirstFactor(plant);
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
      audio.denied();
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
document.addEventListener('visibilitychange', () => {
  if (document.hidden) persist();
  audio.setHidden(document.hidden);
});
window.addEventListener('pagehide', persist);

let skyTimer = 0;
startLoop({
  update: (tickDt) => sim.step(tickDt * speed),
  render: (_alpha, frameDt, time) => {
    const events = sim.drainEvents();
    if (events.length) {
      renderer.handleEvents(events);
      for (const e of events) {
        if (e.type === 'planted' || e.type === 'stacked') audio.planted();
        else if (e.type === 'grew') {
          audio.grew(e.stage);
          if (e.kind === 'bell' && e.stage === MAX_STAGE) audio.ringBell();
        } else if (e.type === 'watered') audio.watered();
        else if (e.type === 'collected') audio.collected();
        else if (e.type === 'transformed' && e.form) audio.transformed();
        else if (e.type === 'discovered') audio.discovered();
        else if (e.type === 'revealed') {
          audio.discovered();
          const gifts = Object.entries(e.gift)
            .map(([k, n]) => `${n} ${SEEDS[k as keyof typeof SEEDS].name.toLowerCase()}`)
            .join(', ');
          hud.announce(t.newLand(BIOMES[e.biome].name), t.gifts(gifts));
          hud.setPouch(sim.pouch);
        }
      }
      for (const e of events)
        if (e.type === 'discovered') hud.setDiscovered(sim.discovered, true);
        else if (e.type === 'reward') {
          const c = renderer.tileCenter(e);
          const at = renderer.worldToScreen(c.x, c.y - 30);
          hud.flyReward(at, e.kind, e.amount, { ...sim.pouch });
        }
    }
    renderer.render(frameDt, time);
    // The sky pill and the soundscape follow the world a few times per second.
    skyTimer -= frameDt;
    if (skyTimer <= 0 && renderer.atmos) {
      skyTimer = 0.25;
      hud.setSky(sim.clock);
      hud.setVitality(sim.progress(), sim.island.revealed.size);
      let bells = 0;
      for (const p of sim.plants.values()) if (p.kind === 'bell' && p.stage === MAX_STAGE) bells++;
      const a = renderer.atmos;
      audio.update({ night: a.night, rain: a.rain, gust: a.gust, season: a.season, bells });
    }
    if (inspected && hud.inspecting()) hud.moveInspect(inspectInfo(inspected), anchorOf(inspected));
  },
});
