# Germoglio

_Plant seeds, let things grow._

Germoglio is a zen, endless building game for the browser, drawn in 2D isometric.
You never place buildings: you **plant seeds**, and wind, water, light and time
grow them into walls, houses, bridges, towers and greenhouses.

> Status: **M2 – First sprout** (plant five kinds of seed, watch them grow, water the land).
> Combinations between neighbouring plants arrive in M3.

## Play

```bash
npm install
npm run dev          # local dev server
npm run build        # static build in dist/ (GitHub Pages ready)
npm run build:single # one self-contained HTML file in dist-single/
```

Add `?seed=XXXX-XXXX` to the URL to open a specific island, `?debug` (or press `F`) for the FPS counter and `?speed=10` to make everything grow faster while testing.

**Controls:** drag to pan (with inertia), pinch or mouse wheel to zoom. Pick a seed from the pouch and tap the land to plant it, pick the watering can and tap to water, tap a plant to see how it is doing.
Keyboard: arrows/WASD to pan, `+`/`-` to zoom.

## Seeds

| Seed  | Grows into                                     | Likes                               |
| ----- | ---------------------------------------------- | ----------------------------------- |
| Stone | pillar → little wall → turret                  | anywhere, slow and patient          |
| Wood  | shed → house → tall house                      | some moisture                       |
| Moss  | lawn → garden → grove, then sows itself nearby | damp soil, grass and meadows        |
| Glass | crystal → lantern → greenhouse                 | a little moisture                   |
| Water | puddle → fountain → pond                       | nothing: it wets the land around it |

Growth slows down on dry soil but never stops. Every planted seed that matures gives seeds back to the pouch.
The world saves itself in the browser.

## Tech

- TypeScript (strict) + Vite + Canvas 2D, no game engine
- Fixed-timestep simulation with interpolated rendering
- Deterministic, seeded world generation (mulberry32 + value-noise fBm with domain warping)
- Terrain rasterised once to an offscreen canvas and re-rasterised when zoom settles, so it stays crisp
- Everything drawn procedurally: no image or audio assets

```
src/
  core/    loop, seeded RNG, noise
  world/   island generation
  sim/     deterministic simulation (moisture, growth, spreading) and seed data tables
  save/    browser autosave
  render/  isometric projection, terrain cache, living-world effects, renderer
  input/   camera and touch/mouse/keyboard input
  ui/      HUD
  i18n/    Italian (default) and English strings
tests/     Vitest suites
```

## Roadmap

1. **M1 Foundations** ✅
2. **M2 First sprout** ✅
3. M3 Combinations: adjacency and stacking rules, pollen, new seeds
4. M4 Atmosphere: day/night, seasons, weather, generative audio
5. M5 Endless: chunked world expansion, biomes, fog
6. M6 Life & events: inhabitants, generative event engine, photo mode, offline growth
7. M7 Polish: saves, settings, i18n, mobile performance, Pages deploy
