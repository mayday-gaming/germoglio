import { startLoop } from './core/loop';
import { randomSeedCode } from './core/rng';
import { attachInput } from './input/input';
import { Renderer } from './render/renderer';
import { createHud } from './ui/hud';
import { generateIsland } from './world/island';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new Renderer(canvas);

const params = new URLSearchParams(location.search);
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
renderer.motion = reduced ? 0.35 : 1;
renderer.showFps = params.has('debug');

const hud = createHud(document.getElementById('hud')!, () => loadIsland(randomSeedCode()));

function loadIsland(code: string, instant = false) {
  renderer.setIsland(generateIsland(code), instant);
  hud.setSeed(code);
  try {
    const url = new URL(location.href);
    url.searchParams.set('seed', code);
    history.replaceState(null, '', url);
  } catch {
    // Some embedded contexts don't allow history changes; the seed is still shown.
  }
}

loadIsland(params.get('seed')?.toUpperCase() || randomSeedCode(), true);

attachInput(canvas, renderer.camera, {
  onTap: (sx, sy) => {
    const p = renderer.pick(sx, sy);
    if (!p) return;
    renderer.tap(p);
    navigator.vibrate?.(8);
  },
  onHover: (sx, sy) => renderer.hover(renderer.pick(sx, sy)),
  onLeave: () => renderer.hover(null),
  onFirstInteraction: () => hud.dismissHint(),
  onKey: (k) => {
    if (k === 'f') renderer.showFps = !renderer.showFps;
  },
});

window.addEventListener('resize', () => renderer.resize());

// The simulation clock ticks at a fixed rate; M2 plugs seed growth in here.
const sim = { time: 0 };
startLoop({
  update: (tickDt) => {
    sim.time += tickDt;
  },
  render: (_alpha, frameDt, time) => renderer.render(frameDt, time),
});
