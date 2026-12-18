# Germoglio

_Plant seeds, let things grow._

Germoglio is a zen, endless building game for the browser, drawn in 2D isometric.
You never place buildings: you **plant seeds**, and wind, water, light and time
grow them into walls, houses, bridges, towers and greenhouses.

> Status: **M5 – Endless** (village life lifts the fog: new islets with their own biomes).
> Inhabitants, events and photo mode arrive in M6.

## Play

```bash
npm install
npm run dev          # local dev server
npm run build        # static build in dist/ (GitHub Pages ready)
npm run build:single # one self-contained HTML file in dist-single/
```

Add `?seed=XXXX-XXXX` to the URL to open a specific island, `?debug` (or press `F`) for the FPS counter `?speed=10` to make everything grow faster and `?day=13&hour=21` to jump to a moment (days 1–4 spring, 5–8 summer, 9–12 autumn, 13–16 winter) while testing.

**Controls:** drag to pan (with inertia), pinch or mouse wheel to zoom. Pick a seed from the pouch and tap the land (or a mature plant) to plant it, pick the watering can and tap to water, tap a plant to see how it is doing, tap a pollen bubble to collect it.
Keyboard: arrows/WASD to pan, `+`/`-` to zoom.

## Seeds

| Seed  | Grows into                                     | Likes                               |
| ----- | ---------------------------------------------- | ----------------------------------- |
| Stone | pillar → little wall → turret                  | anywhere, slow and patient          |
| Wood  | shed → house → tall house                      | some moisture                       |
| Moss  | lawn → garden → grove, then sows itself nearby | damp soil, grass and meadows        |
| Glass | crystal → lantern → greenhouse                 | a little moisture                   |
| Water | puddle → fountain → pond                       | nothing: it wets the land around it |

Growth slows down on dry soil but never stops. The world saves itself in the browser.

## Combinations

| What you do                             | What happens                                                              |
| --------------------------------------- | ------------------------------------------------------------------------- |
| Stones side by side                     | walls join them; a stone between two others in a line becomes an **arch** |
| Water plants side by side               | a **canal** joins them; a grown one by the shore opens a canal to the sea |
| Wood on shallow water between two banks | a **bridge**, segment by segment                                          |
| A house on the shore                    | a **house on a pier**, with a little boat                                 |
| Glass next to a garden                  | a **flowery greenhouse**                                                  |
| Wood planted on a mature stone          | a **house with foundations** that grows again                             |
| Glass planted on a mature stone         | a **tower with a beacon**                                                 |
| Moss planted on a mature house          | a **green roof**                                                          |

Mature plants release **pollen** bubbles: tap them to collect seeds. Pollen sometimes carries a neighbour's kind,
and special combinations carry **rare seeds**:

| Rare seed  | Comes from               | Grows into                               |
| ---------- | ------------------------ | ---------------------------------------- |
| Bell       | an arch                  | a bell tower with a swinging bell        |
| Windmill   | a house next to a garden | a windmill whose sails follow the wind   |
| Lighthouse | a tower with a beacon    | a striped lighthouse with a turning beam |

## The goal: new lands

The **village life** bar fills as plants grow, combine and mature (rare plants count extra). When it is full,
the fog on the horizon lifts and a **new islet** appears, with its own biome and a gift of seeds.
A ribbon of shallow water joins it to the island it grew from, so you can build a bridge across.
Each new land asks for a slightly livelier village. The fog over the next land thins as you get close.

| Biome         | Looks like                                 | Gift                        |
| ------------- | ------------------------------------------ | --------------------------- |
| Meadow        | gentle green land                          | moss and wood               |
| Cliffs        | high rocky land                            | stone and a lighthouse seed |
| Marsh         | low land full of pools                     | water and glass             |
| Birch wood    | white birches that change with the seasons | wood and a windmill seed    |
| Snowy plateau | snow and rock all year                     | glass and a bell seed       |

The world holds 121 lands in an 11×11 grid around the home island.

## Time, weather and sound

- A day lasts **6 minutes**; each season lasts 4 days, so a whole year is about an hour and a half of play.
- Spring grows fastest, winter slowest. Glass grows mostly in daylight.
- Weather changes every couple of minutes, depending on the season: clear skies, clouds, rain (which waters
  the whole island), snow in winter, windy days with leaves in autumn.
- The land, the trees and the roofs change colour with the seasons; snow settles in winter.
- At night windows, lanterns, beacons and lighthouses light up, and fireflies come out in spring and summer.
- **Generative ambient music** made with Web Audio, no sound files: slow pads and sparse pentatonic notes,
  brighter by day and softer at night. Every growing plant plays a note in tune with the current chord.
  Sea, wind, rain, summer crickets and bell towers are synthesised too.
- Big mute button, separate volumes for music and effects, all remembered.

## Tech

- TypeScript (strict) + Vite + Canvas 2D, no game engine
- Fixed-timestep simulation with interpolated rendering
- Deterministic, seeded world generation (mulberry32 + value-noise fBm with domain warping)
- Terrain rasterised once to an offscreen canvas and re-rasterised when zoom settles, so it stays crisp
- Everything drawn procedurally: no image or audio assets

```
src/
  core/    loop, seeded RNG, noise
  world/   home island, chunked world, biomes, islets and shallow ribbons
  sim/     deterministic simulation (clock, weather, moisture, growth, combinations, pollen) and data tables
  audio/   generative music, effects and ambience (Web Audio)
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
3. **M3 Combinations** ✅
4. **M4 Atmosphere** ✅
5. **M5 Endless** ✅
6. M6 Life & events: inhabitants, generative event engine, photo mode, offline growth
7. M7 Polish: saves, settings, i18n, mobile performance, Pages deploy
