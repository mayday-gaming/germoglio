import type { Objective } from '../sim/journey';
import { SEEDS } from '../sim/data/seeds';
import type { FormId } from '../sim/data/combos';
import { formTitleFor, seedName } from './content';
import { lang } from './index';

/** How to build the newer combinations, in a few words. */
const FORM_HOW: Partial<Record<FormId, [string, string]>> = {
  marsh: ['canna su un laghetto', 'reed on a pond'],
  pergola: ['vite su una casa grande', 'vine on a big house'],
  grotto: ['conchiglia su una torre di pietra', 'shell on a stone tower'],
  chalet: ['legno su un abete grande', 'wood on a big fir'],
};

type Text = { it: string; en: string };
const tr = (x: Text) => (lang === 'it' ? x.it : x.en);

const NAMES: Record<string, [Text, Text]> = {
  seed: [
    { it: 'Il primo seme', en: 'The first seed' },
    {
      it: 'Pianta, annaffia, guarda crescere.',
      en: 'Plant, water, watch it grow.',
    },
  ],
  harvest: [
    { it: 'Il primo raccolto', en: 'The first harvest' },
    {
      it: 'Le piante mature danno polline: è così che arrivano i semi nuovi.',
      en: 'Grown plants give pollen: that is how new seeds come.',
    },
  ],
  bloom: [
    { it: 'Fiori e incontri', en: 'Flowers and meetings' },
    {
      it: 'I fiori chiamano polline. E un seme piantato sopra un altro fa nascere qualcosa di nuovo.',
      en: 'Flowers call pollen. And a seed planted on another makes something new.',
    },
  ],
  hamlet: [
    { it: 'Il primo borgo', en: 'The first hamlet' },
    {
      it: 'Case vicine fanno un quartiere; case contente lo fanno crescere.',
      en: 'Houses together make a district; happy houses help it grow.',
    },
  ],
  fog: [
    { it: 'Oltre la nebbia', en: 'Beyond the fog' },
    {
      it: 'Prepara le provviste e salpa verso la prima terra nuova.',
      en: 'Gather supplies and sail to the first new land.',
    },
  ],
  fields: [
    { it: 'Campi d’oro', en: 'Golden fields' },
    {
      it: 'Il grano cresce lento e d’estate si fa d’oro. Riempi l’erbario.',
      en: 'Wheat grows slowly and turns gold in summer. Fill the herbarium.',
    },
  ],
  honey: [
    { it: 'Il ronzio', en: 'The hum' },
    {
      it: 'Le api raddoppiano il polline vicino agli alveari.',
      en: 'Bees double the pollen near their hives.',
    },
  ],
  pier: [
    { it: 'Acqua e legno', en: 'Water and wood' },
    {
      it: 'Un molo per le barche, uno stagno con le canne per le rane.',
      en: 'A pier for the boats, a reed pond for the frogs.',
    },
  ],
  second: [
    { it: 'Due terre', en: 'Two lands' },
    {
      it: 'Più terre, più spazio, quartieri più belli.',
      en: 'More lands, more room, finer districts.',
    },
  ],
  pergola: [
    { it: 'Sotto il pergolato', en: 'Under the arbour' },
    {
      it: 'La vite si arrampica sulle case grandi. Fai crescere tanti semi diversi.',
      en: 'Vines climb the big houses. Grow many different seeds.',
    },
  ],
  wonder: [
    { it: 'La prima meraviglia', en: 'The first wonder' },
    {
      it: 'Gli indovinelli dell’erbario nascondono cinque meraviglie.',
      en: 'The herbarium riddles hide five wonders.',
    },
  ],
  autumn: [
    { it: 'Zucche d’autunno', en: 'Autumn pumpkins' },
    {
      it: 'Le zucche giganti fanno luce nelle notti d’autunno.',
      en: 'Giant pumpkins glow on autumn nights.',
    },
  ],
  special: [
    { it: 'L’isola speciale', en: 'The special island' },
    {
      it: 'La terza terra è sempre speciale, con un seme unico. I funghi amano l’ombra umida.',
      en: 'The third land is always special, with a unique seed. Mushrooms love damp shade.',
    },
  ],
  town: [
    { it: 'Un vero paese', en: 'A real town' },
    {
      it: 'Quartieri curati, case felici, un villaggio che cresce.',
      en: 'Well-kept districts, happy houses, a growing village.',
    },
  ],
  seashore: [
    { it: 'La riva', en: 'The seashore' },
    {
      it: 'Le conchiglie crescono sulla sabbia; sopra una torre diventano una grotta.',
      en: 'Shells grow on sand; on a tower they become a grotto.',
    },
  ],
  mountain: [
    { it: 'La montagna', en: 'The mountain' },
    {
      it: 'Gli abeti non temono il gelo. Sotto un abete grande nasce una baita.',
      en: 'Firs do not fear the frost. Under a big fir a hut is born.',
    },
  ],
  lights: [
    { it: 'Le luci della sera', en: 'Evening lights' },
    {
      it: 'Torri-faro e meraviglie: il paese si accende di notte.',
      en: 'Beacon towers and wonders: the town lights up at night.',
    },
  ],
  stars: [
    { it: 'Guardare le stelle', en: 'Watching the stars' },
    {
      it: 'Un osservatorio apre la cupola quando fa buio.',
      en: 'An observatory opens its dome when it gets dark.',
    },
  ],
  archipelago: [
    { it: 'Arcipelago', en: 'Archipelago' },
    {
      it: 'Cinque terre, tanti quartieri, quasi tutti i semi.',
      en: 'Five lands, many districts, nearly every seed.',
    },
  ],
  city: [
    { it: 'La città dei germogli', en: 'The city of sprouts' },
    {
      it: 'Quartieri al quarto livello e cinquecento piante cresciute.',
      en: 'Districts at level four and five hundred plants grown.',
    },
  ],
  riddles: [
    { it: 'Gli indovinelli', en: 'The riddles' },
    {
      it: 'Tre meraviglie, un erbario quasi pieno, scambi con le barche.',
      en: 'Three wonders, a nearly full herbarium, trades with the boats.',
    },
  ],
  far: [
    { it: 'Terre lontane', en: 'Far lands' },
    {
      it: 'Sette terre e un arcipelago di case felici.',
      en: 'Seven lands and an archipelago of happy houses.',
    },
  ],
  wonders: [
    { it: 'Le cinque meraviglie', en: 'The five wonders' },
    {
      it: 'Tutte le meraviglie e un quartiere al massimo.',
      en: 'Every wonder and a district at its best.',
    },
  ],
  dream: [
    { it: 'L’arcipelago dei sogni', en: 'The archipelago of dreams' },
    {
      it: 'L’ultima tappa: ogni pagina dell’erbario, nove terre, il villaggio al massimo. Poi l’isola è tutta tua.',
      en: 'The last stage: every herbarium page, nine lands, the village at its best. Then the island is all yours.',
    },
  ],
};

export const stageName = (id: string) => tr(NAMES[id]![0]);
export const stageLine = (id: string) => tr(NAMES[id]![1]);

export function objectiveText(o: Objective): string {
  const it = lang === 'it';
  const n = (c: number, one: string, many: string) =>
    c === 1 ? one : many.replace('#', String(c));
  switch (o.type) {
    case 'stat':
      switch (o.stat) {
        case 'planted':
          return it
            ? n(o.count, 'Pianta un seme', 'Pianta # semi')
            : n(o.count, 'Plant a seed', 'Plant # seeds');
        case 'watered':
          return it
            ? 'Annaffia una pianta (annaffiatoio in basso a destra)'
            : 'Water a plant (watering can, bottom right)';
        case 'matured':
          return it
            ? n(
                o.count,
                'Fai crescere una pianta fino in fondo',
                'Fai crescere # piante fino in fondo',
              )
            : n(o.count, 'Grow a plant all the way', 'Grow # plants all the way');
        case 'pollen':
          return it
            ? n(o.count, 'Raccogli un polline', 'Raccogli # pollini')
            : n(o.count, 'Gather a pollen', 'Gather # pollen');
        case 'brambles':
          return it ? `Togli ${o.count} rovi` : `Dig up ${o.count} brambles`;
        case 'trades':
          return it
            ? n(o.count, 'Fai uno scambio con una barca', 'Fai # scambi con le barche')
            : n(o.count, 'Trade with a boat', 'Make # trades with boats');
        case 'honey':
          return it
            ? `Raccogli ${o.count} pollini vicino agli alveari`
            : `Gather ${o.count} pollen near beehives`;
      }
      break;
    case 'houses':
      return it
        ? `Fai crescere ${o.count} case (semi di legno)`
        : `Grow ${o.count} houses (wood seeds)`;
    case 'forms':
      return it
        ? 'Crea una combinazione: per esempio legno su una torre di pietra'
        : 'Make a combination: for example wood on a stone tower';
    case 'seed': {
      const name = seedName(o.seed);
      const last = SEEDS[o.seed].stages[3];
      return it
        ? o.count === 1
          ? `${name}: portane una fino a «${last}»`
          : `${name}: porta ${o.count} piante fino a «${last}»`
        : `${name}: grow ${o.count} all the way`;
    }
    case 'kinds':
      return it
        ? `Fai crescere ${o.count} tipi di semi diversi`
        : `Grow ${o.count} different kinds of seed`;
    case 'form':
      if (FORM_HOW[o.form]) {
        const [i1, e1] = FORM_HOW[o.form]!;
        const what = formTitleFor(o.form);
        return it
          ? `${o.count > 1 ? `Costruisci ${o.count} volte: ` : ''}${what.toLowerCase()} — ${i1}`
          : `${o.count > 1 ? `Build ${o.count}: ` : ''}${what.toLowerCase()} — ${e1}`;
      }
      return o.form === 'pier'
        ? it
          ? 'Costruisci un molo: legno su una casella di riva'
          : 'Build a pier: wood on a shore tile'
        : o.form === 'beacon'
          ? it
            ? n(
                o.count,
                'Costruisci una torre-faro: cristallo su una torre di pietra',
                'Costruisci # torri-faro: cristallo su una torre di pietra',
              )
            : n(
                o.count,
                'Build a beacon tower: crystal on a stone tower',
                'Build # beacon towers: crystal on a stone tower',
              )
          : it
            ? 'Costruisci un ponte'
            : 'Build a bridge';
    case 'herb':
      return it ? `Arriva a ${o.count} pagine dell’erbario` : `Reach ${o.count} herbarium pages`;
    case 'districts':
      return it
        ? n(o.count, 'Fai nascere un quartiere: 3 case vicine', 'Fai nascere # quartieri')
        : n(o.count, 'Found a district: 3 houses close together', 'Found # districts');
    case 'districtLevel':
      return it
        ? `Porta un quartiere al livello ${o.level}`
        : `Bring a district to level ${o.level}`;
    case 'happy':
      return it
        ? n(o.count, 'Rendi felice una casa (acqua e verde vicini)', 'Tieni felici # case')
        : n(o.count, 'Make a house happy (water and greenery nearby)', 'Keep # houses happy');
    case 'lands':
      return it
        ? n(o.count, 'Salpa verso una terra nuova', 'Arriva a # terre scoperte')
        : n(o.count, 'Sail to a new land', 'Reach # lands found');
    case 'level':
      return it
        ? `Porta il villaggio al livello ${o.level}`
        : `Bring the village to level ${o.level}`;
    case 'wonders':
      return it
        ? n(
            o.count,
            'Scopri una meraviglia',
            o.count >= 5 ? 'Scopri tutte e # le meraviglie' : 'Scopri # meraviglie',
          )
        : n(
            o.count,
            'Discover a wonder',
            o.count >= 5 ? 'Discover all # wonders' : 'Discover # wonders',
          );
    case 'special':
      return it
        ? 'Fai crescere un seme dell’isola speciale'
        : 'Grow a seed from the special island';
  }
  return '';
}
