<div align="center">

<a href="https://mayday-gaming.github.io/germoglio/"><img src="docs/cover.jpg" alt="A small floating cube of land with a sprout on top, over a pink and purple sky. Title: Germoglio" width="860"></a>

# Germoglio

**Plant seeds, let things grow. A zen, endless building game in 2D isometric.**

[![Play in your browser](https://img.shields.io/badge/▶_play-in_your_browser-7aa35a?style=for-the-badge)](https://mayday-gaming.github.io/germoglio/)

![version: 0.1.0](https://img.shields.io/badge/version-0.1.0-3f8f88) ![platform: phone + desktop](https://img.shields.io/badge/platform-phone_+_desktop-555)

</div>

You never place buildings. You **plant seeds**, and wind, water, light and time grow them into walls, houses, bridges, towers and greenhouses. Growth slows down on dry soil but never stops, and the world saves itself in the browser.

## Features

- Seeds that grow in stages: stone into pillar, little wall and turret; wood into shed, house and tall house; moss into lawn, garden and grove; glass into crystal, lantern and greenhouse; water into puddle, fountain and pond
- Combinations: stones side by side join into walls and arches, water plants into canals, wood on shallow water into bridges, glass next to a garden into a flowery greenhouse
- Pollen bubbles that give seeds back, and rare seeds (bell tower, windmill, lighthouse) from special combinations
- Village life: fill the bar and the fog lifts to reveal a new islet with its own biome and a gift of seeds
- Seasons, wilting and winter frost, quests, achievements, wonders, a herbarium, trading boats and special islands
- Shops, village projects, paths, wild animals, named villagers and ancient plants
- A cinematic intro, music composed per season and a sound for every seed
- Photo mode, a diary, wishes and a summary of what happened while you were away

## Controls

Drag to pan (with inertia), pinch or mouse wheel to zoom. Pick a seed from the pouch and tap the land
(or a mature plant) to plant it; pick the watering can and tap to water; tap a plant to see how it is doing.
Keyboard: arrows or `WASD` to pan, `+` / `-` to zoom.

URL options: `?seed=XXXX-XXXX` opens a specific island, `?debug` (or `F`) shows the FPS counter,
`?speed=10` makes everything grow faster, `?day=13&hour=21` jumps to a moment.

## Run it locally

```bash
npm install
npm run dev          # local dev server
npm run build        # static build in dist/ (deployed to GitHub Pages by .github/workflows/deploy.yml)
npm run build:single # one self-contained HTML file in dist-single/
```

## Built with

- TypeScript and [Vite](https://vitejs.dev)
- Canvas 2D isometric renderer
- Vitest, ESLint and Prettier

## Changelog and authors

- What changed in each version: [CHANGELOG.md](CHANGELOG.md)
- Who made what, and the work by others it uses: [AUTHORS.md](AUTHORS.md)

---

<div align="center">

<sub>Part of <a href="https://mayday-gaming.github.io/"><b>Mayday Gaming</b></a>, hand-made games that run in the browser · made by <a href="https://github.com/its-me-mayday">Luca Maggio</a></sub>

</div>
