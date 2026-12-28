import { lang } from '../i18n';

/**
 * The introduction: six small animated scenes, drawn as SVG and moved by
 * CSS keyframes (see style.css, "Intro film"). Each explains one idea.
 */

type Text = { it: string; en: string };
const tr = (x: Text) => (lang === 'it' ? x.it : x.en);

const sea = `<rect width="320" height="200" fill="url(#i-sea)"/>
<defs>
  <linearGradient id="i-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe6ee"/><stop offset="1" stop-color="#7fb2c8"/></linearGradient>
  <radialGradient id="i-glow"><stop offset="0" stop-color="#fff6c8"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></radialGradient>
</defs>`;

/** An isometric tile at (x, y), w wide. */
const tile = (x: number, y: number, w: number, top: string, side = '#b9a47a', h = 10) =>
  `<path d="M${x} ${y - w / 4}L${x + w / 2} ${y}L${x} ${y + w / 4}L${x - w / 2} ${y}Z" fill="${top}"/>
   <path d="M${x - w / 2} ${y}L${x} ${y + w / 4}L${x} ${y + w / 4 + h}L${x - w / 2} ${y + h}Z" fill="${side}" opacity=".85"/>
   <path d="M${x + w / 2} ${y}L${x} ${y + w / 4}L${x} ${y + w / 4 + h}L${x + w / 2} ${y + h}Z" fill="${side}" opacity=".65"/>`;

const island = (x: number, y: number) =>
  `<g class="a-rise">${tile(x, y, 200, '#a9cf8f', '#d8c497', 16)}${tile(x - 30, y - 8, 60, '#b8da9e', '#c9b27f', 6)}${tile(x + 40, y + 4, 50, '#e8d9b0', '#c9b27f', 4)}</g>`;

const house = (x: number, y: number, roof = '#c4554f', cls = '') =>
  `<g class="${cls}" style="transform-origin:${x}px ${y}px">
    <path d="M${x - 14} ${y - 4}L${x} ${y + 3}L${x} ${y - 19}L${x - 14} ${y - 26}Z" fill="#efe3cc"/>
    <path d="M${x} ${y + 3}L${x + 14} ${y - 4}L${x + 14} ${y - 26}L${x} ${y - 19}Z" fill="#dccdb1"/>
    <path d="M${x - 16} ${y - 25}L${x} ${y - 44}L${x + 16} ${y - 25}L${x} ${y - 18}Z" fill="${roof}"/>
    <rect x="${x + 4}" y="${y - 16}" width="4" height="6" fill="#55708a"/>
  </g>`;

const tower = (x: number, y: number, cls = '') =>
  `<g class="${cls}" style="transform-origin:${x}px ${y}px">
    <path d="M${x - 12} ${y - 3}L${x} ${y + 3}L${x} ${y - 30}L${x - 12} ${y - 36}Z" fill="#b8b2aa"/>
    <path d="M${x} ${y + 3}L${x + 12} ${y - 3}L${x + 12} ${y - 36}L${x} ${y - 30}Z" fill="#a19a91"/>
    <path d="M${x - 12} ${y - 36}L${x} ${y - 42}L${x + 12} ${y - 36}L${x} ${y - 30}Z" fill="#cbc5bc"/>
  </g>`;

const svg = (body: string) =>
  `<svg viewBox="20 18 280 170" class="i-art" role="img" aria-hidden="true">${sea}${body}</svg>`;

export const INTRO_SCENES: { art: string; text: () => string }[] = [
  {
    art: svg(`<circle cx="250" cy="44" r="40" fill="url(#i-glow)"/><circle cx="250" cy="44" r="14" fill="#ffe08a" class="a-pulse"/>
      ${island(160, 120)}
      <g class="a-fog"><ellipse cx="40" cy="70" rx="70" ry="16" fill="#fff" opacity=".7"/><ellipse cx="290" cy="150" rx="70" ry="16" fill="#fff" opacity=".7"/></g>
      <text x="160" y="40" text-anchor="middle" class="i-title">Germoglio</text>`),
    text: () =>
      tr({
        it: 'Un’isola nel mare, avvolta nella nebbia. Qui non si costruisce con i mattoni: si piantano semi, e si lascia crescere.',
        en: 'An island in the sea, wrapped in fog. Here you don’t build with bricks: you plant seeds, and let them grow.',
      }),
  },
  {
    art: svg(`${tile(160, 140, 120, '#a9cf8f', '#c9b27f', 10)}
      <g class="a-fall"><ellipse cx="160" cy="60" rx="6" ry="8" fill="#9b6a3c"/></g>
      <g class="a-sprout"><path d="M160 140q-2-14 0-22" stroke="#4e8a3a" stroke-width="3" fill="none"/><ellipse cx="153" cy="118" rx="7" ry="4" fill="#79b85a" transform="rotate(-30 153 118)"/><ellipse cx="167" cy="116" rx="7" ry="4" fill="#79b85a" transform="rotate(30 167 116)"/></g>
      ${house(160, 142, '#c4554f', 'a-grow')}
      <g class="a-hand"><circle cx="210" cy="160" r="9" fill="#fff" opacity=".9"/><circle cx="210" cy="160" r="16" fill="none" stroke="#fff" stroke-width="2" class="a-ring"/></g>`),
    text: () =>
      tr({
        it: 'Scegli un seme dalla bisaccia in basso e tocca una casella. Ogni seme diventa qualcosa: il legno una casa, la pietra una torre, l’acqua una fontana.',
        en: 'Pick a seed from the pouch at the bottom and tap a tile. Each seed becomes something: wood a house, stone a tower, water a fountain.',
      }),
  },
  {
    art: svg(`${tile(130, 140, 120, '#a9cf8f', '#c9b27f', 10)}${house(130, 142, '#4f6f8f')}
      <g class="a-can"><path d="M190 70h26l6 18h-30z" fill="#7aa6c2"/><path d="M216 74l18-10" stroke="#7aa6c2" stroke-width="5" stroke-linecap="round"/></g>
      <g class="a-drops"><circle cx="150" cy="90" r="3" fill="#6fb3e0"/><circle cx="140" cy="98" r="3" fill="#6fb3e0"/><circle cx="160" cy="100" r="3" fill="#6fb3e0"/></g>
      <g class="a-bubble"><circle cx="130" cy="80" r="11" fill="#fff" opacity=".85"/><ellipse cx="130" cy="80" rx="4" ry="5.5" fill="#9b6a3c"/></g>
      <g class="a-pouch"><rect x="230" y="160" width="70" height="28" rx="14" fill="#fff" opacity=".9"/><text x="265" y="179" text-anchor="middle" class="i-plus">+1</text></g>`),
    text: () =>
      tr({
        it: 'Le piante hanno sete: annaffiale. Quando sono mature fanno polline, una bolla che vola nella bisaccia e diventa un seme nuovo.',
        en: 'Plants get thirsty: water them. When grown they make pollen, a bubble that flies into your pouch and becomes a new seed.',
      }),
  },
  {
    art: svg(`${tile(160, 145, 120, '#a9cf8f', '#c9b27f', 10)}
      ${tower(160, 147, 'a-base')}
      <g class="a-fall2"><ellipse cx="160" cy="40" rx="6" ry="8" fill="#9b6a3c"/></g>
      <g class="a-combine">${house(160, 112, '#c4554f')}</g>
      <g class="a-spark"><path d="M200 70l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffd86b"/><path d="M118 90l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffd86b"/></g>`),
    text: () =>
      tr({
        it: 'Pianta un seme sopra o accanto a un altro: nascono combinazioni. Legno su pietra fa una casa sulla torre; da lì vengono archi, ponti, moli e meraviglie.',
        en: 'Plant a seed on or beside another: combinations appear. Wood on stone makes a house on a tower; from there come arches, bridges, piers and wonders.',
      }),
  },
  {
    art: svg(`${tile(160, 145, 200, '#a9cf8f', '#c9b27f', 12)}
      ${house(120, 140, '#c4554f')}${house(200, 140, '#4f6f8f')}
      <g class="a-wish"><rect x="130" y="70" width="30" height="24" rx="10" fill="#fff"/><path d="M145 75c4 5 5 7 5 9a5 5 0 0 1-10 0c0-2 1-4 5-9z" fill="#5fa6d6"/></g>
      <g class="a-wish2"><rect x="210" y="70" width="30" height="24" rx="10" fill="#fff"/><ellipse cx="225" cy="82" rx="8" ry="4" fill="#5fae4a" transform="rotate(-30 225 82)"/></g>
      <g class="a-fountain"><ellipse cx="160" cy="160" rx="16" ry="7" fill="#8fc6e2"/><circle cx="160" cy="150" r="2" fill="#fff"/></g>
      <g class="a-heart"><path d="M120 60c-10-7-12-12-9-16 2-3 6-3 9 1 3-4 7-4 9-1 3 4 1 9-9 16z" fill="#ef7f93"/><path d="M200 60c-10-7-12-12-9-16 2-3 6-3 9 1 3-4 7-4 9-1 3 4 1 9-9 16z" fill="#ef7f93"/></g>`),
    text: () =>
      tr({
        it: 'Le case esprimono desideri nei fumetti: acqua vicina, un po’ di verde, una luce per la sera. Accontentale e diventano felici; tre case vicine fanno un quartiere.',
        en: 'Houses share wishes in bubbles: water nearby, some greenery, a light for the evening. Grant them and they get happy; three houses together make a district.',
      }),
  },
  {
    art: svg(`<g class="a-fog2"><ellipse cx="250" cy="90" rx="90" ry="40" fill="#fff" opacity=".8"/></g>
      <g class="a-far">${tile(260, 100, 90, '#b8da9e', '#c9b27f', 6)}</g>
      ${tile(60, 150, 110, '#a9cf8f', '#c9b27f', 10)}${house(55, 150, '#c4554f')}
      <g class="a-sail"><path d="M100 150h34l-6 8h-22z" fill="#9a5f3c"/><path d="M116 108v40h-18z" fill="#fff"/><path d="M119 114v34h14z" fill="#f6efe2"/></g>
      <g class="a-flag"><rect x="18" y="20" width="120" height="30" rx="15" fill="#fff" opacity=".92"/><text x="78" y="40" text-anchor="middle" class="i-small">${lang === 'it' ? 'Tappa 1 di 12' : 'Stage 1 of 12'}</text></g>`),
    text: () =>
      tr({
        it: 'Segui il Cammino a tappe in alto a sinistra: ogni tappa ha i suoi obiettivi e i suoi doni. Quando sei pronto, salpa verso nuove terre nella nebbia.',
        en: 'Follow the Journey at the top left: each stage has its goals and its gifts. When you are ready, sail to new lands in the fog.',
      }),
  },
];

/**
 * The opening shot: a seed of light falls from the night onto a small floating
 * island, a sprout unfolds and the dawn breaks. Moved by CSS (style.css, "Film").
 */
export const INTRO_OPENING = `<svg class="f-scene" viewBox="0 0 400 300" aria-hidden="true">
  <defs>
    <radialGradient id="f-glow"><stop offset="0" stop-color="#fff7d6"/><stop offset=".35" stop-color="#ffe9a8" stop-opacity=".7"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
    <linearGradient id="f-earth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6a4a"/><stop offset="1" stop-color="#4e3a2c"/></linearGradient>
    <linearGradient id="f-earth2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#735638"/><stop offset="1" stop-color="#3c2c22"/></linearGradient>
  </defs>
  <g class="f-isle">
    <ellipse cx="200" cy="262" rx="70" ry="10" fill="#000" opacity=".18"/>
    <path d="M120 200 L200 240 L200 258 Q186 292 166 270 Q150 262 140 244 L120 214Z" fill="url(#f-earth)"/>
    <path d="M200 240 L280 200 L280 214 Q262 250 236 262 Q218 280 200 258Z" fill="url(#f-earth2)"/>
    <path d="M120 200 L200 160 L280 200 L200 240Z" fill="#8fc46e"/>
    <path d="M120 200 L200 160 L280 200 L200 240Z" fill="url(#f-glow)" class="f-lit" opacity="0"/>
    <path d="M124 201 L200 163 L276 201" fill="none" stroke="#b7e09a" stroke-width="2" stroke-linecap="round"/>
    <path d="M120 200 L200 240 L280 200" fill="none" stroke="#6f9f55" stroke-width="1.5"/>
    <g fill="#5e8f45" opacity=".8"><rect x="150" y="196" width="1.6" height="5"/><rect x="236" y="204" width="1.6" height="5"/><rect x="176" y="214" width="1.6" height="5"/><rect x="222" y="184" width="1.6" height="5"/></g>
    <g class="f-flowers"><circle cx="160" cy="206" r="2.4" fill="#f6c6d8"/><circle cx="242" cy="196" r="2.4" fill="#fff1a8"/><circle cx="214" cy="222" r="2.2" fill="#c9d8ff"/></g>
  </g>
  <g class="f-sprout">
    <path class="f-stem" d="M200 200 C200 186 196 176 200 160 C203 150 202 142 204 134" fill="none" stroke="#4f8a3a" stroke-width="4" stroke-linecap="round"/>
    <path class="f-leaf l" d="M200 166 C186 160 176 150 172 138 C186 138 198 148 200 166Z" fill="#7cc35c"/>
    <path class="f-leaf r" d="M202 152 C214 142 228 140 238 132 C234 148 220 156 202 152Z" fill="#8fd26a"/>
    <circle class="f-bud" cx="204" cy="132" r="5" fill="#ffd9e6"/>
  </g>
  <g class="f-seed"><circle cx="200" cy="0" r="22" fill="url(#f-glow)"/><circle cx="200" cy="0" r="5" fill="#fff8de"/></g>
  <circle class="f-burst" cx="200" cy="198" r="10" fill="none" stroke="#fff3c4" stroke-width="3"/>
  <circle class="f-burst b2" cx="200" cy="198" r="10" fill="none" stroke="#fff3c4" stroke-width="2"/>
</svg>`;
