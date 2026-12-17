# Germoglio

_Plant seeds, let things grow._

Germoglio is a zen, endless building game for the browser, drawn in 2D isometric.
You never place buildings: you **plant seeds**, and wind, water, light and time
grow them into walls, houses, bridges, towers and greenhouses.

> Status: **M1 – Foundations** (procedural island, smooth camera, living world).
> Seeds and growth arrive in M2.

## Play

```bash
npm install
npm run dev          # local dev server
npm run build        # static build in dist/ (GitHub Pages ready)
npm run build:single # one self-contained HTML file in dist-single/
```

Add `?seed=XXXX-XXXX` to the URL to open a specific island, and `?debug` (or press `F`) for the FPS counter.

**Controls:** drag to pan (with inertia), pinch or mouse wheel to zoom, tap a tile to touch it.
Keyboard: arrows/WASD to pan, `+`/`-` to zoom.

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
  render/  isometric projection, terrain cache, living-world effects, renderer
  input/   camera and touch/mouse/keyboard input
  ui/      HUD
  i18n/    Italian (default) and English strings
tests/     Vitest suites
```

## Roadmap

1. **M1 Foundations** ✅
2. M2 First sprout: planting, growth stages, moisture
3. M3 Combinations: adjacency and stacking rules, pollen, new seeds
4. M4 Atmosphere: day/night, seasons, weather, generative audio
5. M5 Endless: chunked world expansion, biomes, fog
6. M6 Life & events: inhabitants, generative event engine, photo mode, offline growth
7. M7 Polish: saves, settings, i18n, mobile performance, Pages deploy
