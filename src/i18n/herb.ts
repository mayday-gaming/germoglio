import type { WonderId } from '../sim/wonders';
import { formTitleFor, seedName } from './content';
import { lang } from './index';

type Text = { it: string; en: string };
const tr = (x: Text) => (lang === 'it' ? x.it : x.en);

export const WONDER_TEXT: Record<WonderId, { name: Text; riddle: Text; effect: Text }> = {
  crystal: {
    name: { it: 'Il Giardino di cristallo', en: 'The Crystal Garden' },
    riddle: {
      it: 'Quattro lanterne di cristallo, strette in un quadrato, sognano un tetto.',
      en: 'Four crystal lanterns, close in a square, dream of a roof.',
    },
    effect: {
      it: 'Sotto la cupola e intorno, per tre caselle, tutto cresce più in fretta.',
      en: 'Under the dome and three tiles around it, everything grows faster.',
    },
  },
  ring: {
    name: { it: 'Il Cerchio degli alberi', en: 'The Ring of Trees' },
    riddle: {
      it: 'Otto grandi alberi fanno il girotondo attorno a un laghetto.',
      en: 'Eight great trees dance in a circle around a pond.',
    },
    effect: {
      it: 'Il terreno resta umido per quattro caselle intorno, anche d’estate.',
      en: 'The ground stays moist four tiles around, even in summer.',
    },
  },
  mill: {
    name: { it: 'Il Granaio del vento', en: 'The Wind Granary' },
    riddle: {
      it: 'Un mulino in fila tra due torri di pietra, come un pane tra due mani.',
      en: 'A mill in a row between two stone towers, like bread between two hands.',
    },
    effect: {
      it: 'Ogni giorno sull’isola regala tre semi.',
      en: 'Every island day it gives three seeds.',
    },
  },
  plaza: {
    name: { it: 'La Piazza in festa', en: 'The Festive Square' },
    riddle: {
      it: 'Quattro case si guardano negli angoli; in mezzo, un’aiuola in fiore.',
      en: 'Four houses face each other from the corners; in the middle, a flower bed in bloom.',
    },
    effect: {
      it: 'Il quartiere delle quattro case sale di un livello.',
      en: 'The district of the four houses rises one level.',
    },
  },
  belfry: {
    name: { it: 'Il Campanile d’oro', en: 'The Golden Belfry' },
    riddle: {
      it: 'Un campanile, e una torre di pietra per ogni lato del mondo.',
      en: 'A belfry, and a stone tower for every side of the world.',
    },
    effect: {
      it: 'Ogni giorno sull’isola suona una stella in più per il villaggio.',
      en: 'Every island day it rings one more star for the village.',
    },
  },
};

export const WONDER_ICON: Record<WonderId, string> = {
  crystal: `<svg viewBox="0 0 40 40"><path d="M6 30a14 14 0 0 1 28 0z" fill="hsla(190,70%,85%,.6)" stroke="hsl(190,45%,55%)" stroke-width="1.5"/><path d="M13 30c0-8 3-13 7-14M27 30c0-8-3-13-7-14" stroke="hsl(190,45%,65%)" fill="none"/><rect x="5" y="30" width="30" height="3" rx="1.5" fill="hsl(40,30%,70%)"/><path d="M30 9l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="hsl(50,90%,70%)"/></svg>`,
  ring: `<svg viewBox="0 0 40 40"><ellipse cx="20" cy="24" rx="8" ry="4" fill="hsl(200,65%,62%)"/>${[
    0, 1, 2, 3, 4, 5, 6, 7,
  ]
    .map((i) => {
      const a = (i / 8) * Math.PI * 2;
      return `<circle cx="${(20 + Math.cos(a) * 14).toFixed(1)}" cy="${(22 + Math.sin(a) * 9).toFixed(1)}" r="3.6" fill="hsl(110,40%,${42 + (i % 2) * 8}%)"/>`;
    })
    .join('')}</svg>`,
  mill: `<svg viewBox="0 0 40 40"><rect x="4" y="18" width="8" height="16" rx="1" fill="hsl(30,10%,62%)"/><rect x="28" y="18" width="8" height="16" rx="1" fill="hsl(30,10%,62%)"/><path d="M16 34l2-16h4l2 16z" fill="hsl(30,40%,82%)"/><g stroke="hsl(26,30%,38%)" stroke-width="2"><path d="M20 16l-8-8M20 16l8-8M20 16l-8 8M20 16l8 8"/></g><path d="M8 18V8l7 3-7 3" fill="hsl(44,85%,58%)"/></svg>`,
  plaza: `<svg viewBox="0 0 40 40"><path d="M6 12q14 8 28 0M6 28q14 8 28 0" stroke="hsl(26,30%,40%)" fill="none"/><g>${[
    350, 45, 200, 120, 280,
  ]
    .map(
      (h, i) =>
        `<path d="M${9 + i * 5.5} ${14 + Math.sin(i) * 1.5}l2 4 2-4z" fill="hsl(${h},70%,62%)"/>`,
    )
    .join(
      '',
    )}</g><circle cx="20" cy="22" r="4" fill="hsl(340,70%,72%)"/><circle cx="20" cy="22" r="1.6" fill="hsl(46,85%,60%)"/></svg>`,
  belfry: `<svg viewBox="0 0 40 40"><g fill="hsla(44,95%,65%,.45)">${[0, 1, 2, 3, 4, 5, 6, 7]
    .map(
      (i) =>
        `<path d="M20 18L${(20 + Math.cos((i / 8) * Math.PI * 2) * 18).toFixed(1)} ${(18 + Math.sin((i / 8) * Math.PI * 2) * 18).toFixed(1)}l2 2z"/>`,
    )
    .join(
      '',
    )}</g><path d="M14 22c0-6 2.6-9 6-9s6 3 6 9l2 3H12z" fill="hsl(44,80%,55%)"/><circle cx="20" cy="27" r="2" fill="hsl(36,60%,38%)"/></svg>`,
};

const HINTS: Record<string, Text> = {
  'form:arch': {
    it: 'Due torri di pietra vicine, a volte, si tendono la mano.',
    en: 'Two stone towers side by side sometimes reach for each other.',
  },
  'form:bridge': {
    it: 'Il legno sull’acqua bassa, tra due rive.',
    en: 'Wood on shallow water, between two shores.',
  },
  'form:pier': {
    it: 'Una casa sulla riva che guarda il mare.',
    en: 'A house on the shore looking at the sea.',
  },
  'form:flowery': {
    it: 'Il cristallo accanto al muschio fiorisce.',
    en: 'Crystal next to moss blossoms.',
  },
  'form:greenroof': { it: 'Muschio piantato su una casa.', en: 'Moss planted on a house.' },
  'form:stonehouse': { it: 'Legno su una torre di pietra.', en: 'Wood on a stone tower.' },
  'form:beacon': { it: 'Cristallo in cima a una torre.', en: 'Crystal on top of a tower.' },
  'form:treehouse': { it: 'Legno su un grande albero.', en: 'Wood on a great tree.' },
  'form:park': {
    it: 'Un’aiuola in fiore accanto all’acqua.',
    en: 'A flower bed in bloom next to water.',
  },
  'tree:spring': { it: 'Un grande albero in primavera.', en: 'A great tree in spring.' },
  'tree:summer': { it: 'Un grande albero d’estate.', en: 'A great tree in summer.' },
  'tree:autumn': { it: 'Un grande albero d’autunno.', en: 'A great tree in autumn.' },
  'tree:winter': { it: 'Un grande albero d’inverno.', en: 'A great tree in winter.' },
  'seed:bramble': {
    it: 'Cresce da solo, e non è sempre un bene.',
    en: 'It grows by itself, and that is not always good.',
  },
};

const SEASON_NAME: Record<string, Text> = {
  spring: { it: 'Albero in primavera', en: 'Tree in spring' },
  summer: { it: 'Albero d’estate', en: 'Tree in summer' },
  autumn: { it: 'Albero d’autunno', en: 'Tree in autumn' },
  winter: { it: 'Albero d’inverno', en: 'Tree in winter' },
};

export function pageName(id: string) {
  const [kind, what] = id.split(':') as [string, string];
  if (kind === 'seed') return seedName(what as never);
  if (kind === 'form') return formTitleFor(what as never);
  if (kind === 'tree') return tr(SEASON_NAME[what]!);
  if (kind === 'ancient')
    return lang === 'it'
      ? `${seedName(what as never)} secolare`
      : `Ancient ${seedName(what as never).toLowerCase()}`;
  return tr(WONDER_TEXT[what as WonderId].name);
}

export function pageHint(id: string) {
  const h = HINTS[id];
  if (h) return tr(h);
  const [kind, what] = id.split(':') as [string, string];
  if (kind === 'seed')
    return lang === 'it'
      ? `Fai maturare: ${seedName(what as never).toLowerCase()}.`
      : `Grow to full size: ${seedName(what as never).toLowerCase()}.`;
  if (kind === 'ancient')
    return lang === 'it'
      ? `Lascia crescere ${seedName(what as never).toLowerCase()} per tante stagioni.`
      : `Let a ${seedName(what as never).toLowerCase()} grow for many seasons.`;
  return '';
}

export const wonderName = (id: WonderId) => tr(WONDER_TEXT[id].name);
export const wonderRiddle = (id: WonderId) => tr(WONDER_TEXT[id].riddle);
export const wonderEffect = (id: WonderId) => tr(WONDER_TEXT[id].effect);
export const wonderFound = (id: WonderId) =>
  lang === 'it' ? `Una meraviglia: ${wonderName(id)}` : `A wonder: ${wonderName(id)}`;
