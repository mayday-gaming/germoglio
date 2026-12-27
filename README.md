# Germoglio

_Plant seeds, let things grow._

Germoglio is a zen, endless building game for the browser, drawn in 2D isometric.
You never place buildings: you **plant seeds**, and wind, water, light and time
grow them into walls, houses, bridges, towers and greenhouses.

> Status: **M7 – Polish** — all seven milestones done.

**Play it:** https://mayday-gaming.github.io/germoglio/

## Play

```bash
npm install
npm run dev          # local dev server
npm run build        # static build in dist/ (deployed to GitHub Pages by .github/workflows/deploy.yml)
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

## Life and events

- **Inhabitants** move into houses (and keep the lighthouses, mills and bell towers). They stroll,
  sit on bridges, go home at night and some carry a lantern.
- **Events never repeat.** Each one is put together from parts (what, who, how, where, when, which weather)
  and its combination is remembered so the exact same event never comes back. A director paces them:
  something small every minute or two, something unusual every ten minutes, rare and legendary moments now and then.
  About twenty kinds so far: flocks, butterflies, leaping fish, passing boats, hot-air balloons, rainbows,
  lantern processions on long bridges, dolphins, petal showers, shooting stars, auroras, a whale in the clouds,
  seeds carried by the wind, a tree of light, first snow, spring bloom, the solstice, a harvest festival,
  and fireworks in the real last days of the year.
- **Wishes**: inhabitants sometimes wish for something (a tower by the sea, a fountain, a green roof…).
  Build it and they thank you with seeds. A wandering traveller who finds a home comes back with a rare seed.
- **Diary**: every event and granted wish gets a line in the island diary, written from combinable phrases
  that are never reused. The collection shows what you have seen; rare things stay as silhouettes.
- **Photo mode** hides the interface and takes a picture of the island.
- **Growth while away**: when you come back, the island has lived a little (up to half an hour of island time
  for eight hours away) and greets you with a short summary.

Debug helpers: `?event=whale` (or any event id) starts an event at once.

## Things to do (and a little challenge)

- **Quests**: three village quests at a time (more at higher levels), drawn for your level: grow houses on the
  Marsh, finish a bridge, collect pollen, bring village life to a target… Some have a deadline and pay more;
  if one fades away nothing is lost and another comes. One quest a day can be swapped.
- **Stars and levels**: quests, wishes and achievements give stars; stars raise the village level
  (Clearing → Hamlet → Village → Small town → …), with gifts of seeds and harder quests.
- **Achievements**: 24 one-off goals, from your first seed to a lighthouse on the Cliffs or a legendary event.
- **Wilting**: a thirsty plant left too dry stops growing and fades. Water it (or wait for rain) and it recovers.
- **Winter frost**: young sprouts of tender seeds wait out the winter unless something warm is near
  (a lantern, a greenhouse, a house with a chimney, a lighthouse). Nothing ever dies.

## Settings

Sound (mute, music and effects volume), graphics quality (automatic, high, light: automatic lowers the
resolution by itself on slow devices), reduced motion, language (Italian or English; the diary prose stays
in Italian), export and import of a world as a `.json` file, and starting an island over.

On a phone the game can be added to the home screen and opens full screen.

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
  sim/     deterministic simulation (clock, weather, moisture, growth, combinations, pollen),
           event director with wishes and diary, and data tables
  audio/   generative music, effects and ambience (Web Audio)
  save/    browser autosave
  settings.ts  player settings (quality, motion, language)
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
6. **M6 Life and events** ✅
7. **M7 Polish** ✅
