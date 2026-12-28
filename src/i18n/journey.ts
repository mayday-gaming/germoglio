import type { Objective } from '../sim/journey';
import { lang } from './index';

type Text = { it: string; en: string };
const tr = (x: Text) => (lang === 'it' ? x.it : x.en);

const NAMES: Record<string, [Text, Text]> = {
  seed: [
    { it: 'Il primo seme', en: 'The first seed' },
    { it: 'Pianta, annaffia, guarda crescere.', en: 'Plant, water, watch it grow.' },
  ],
  harvest: [
    { it: 'Il primo raccolto', en: 'The first harvest' },
    {
      it: 'Le piante mature danno polline: nuovi semi.',
      en: 'Grown plants give pollen: new seeds.',
    },
  ],
  combine: [
    { it: 'Semi che si incontrano', en: 'Seeds that meet' },
    {
      it: 'Pianta un seme sopra o accanto a un altro e guarda cosa nasce.',
      en: 'Plant one seed on or beside another and see what grows.',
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
  pier: [
    { it: 'Il molo', en: 'The pier' },
    {
      it: 'Dal molo partono le spedizioni e arrivano le barche.',
      en: 'Expeditions leave from the pier and boats arrive there.',
    },
  ],
  second: [
    { it: 'Due terre', en: 'Two lands' },
    {
      it: 'Più terre, più spazio, più case felici.',
      en: 'More lands, more room, more happy houses.',
    },
  ],
  wonder: [
    { it: 'La prima meraviglia', en: 'The first wonder' },
    {
      it: 'Gli indovinelli dell’erbario nascondono cinque meraviglie.',
      en: 'The herbarium riddles hide five wonders.',
    },
  ],
  special: [
    { it: 'L’isola speciale', en: 'The special island' },
    {
      it: 'La terza terra è sempre speciale, con un seme unico.',
      en: 'The third land is always special, with a unique seed.',
    },
  ],
  town: [
    { it: 'Un vero paese', en: 'A real town' },
    {
      it: 'Quartieri curati, case felici, un villaggio che cresce.',
      en: 'Well-kept districts, happy houses, a growing village.',
    },
  ],
  archipelago: [
    { it: 'Arcipelago', en: 'Archipelago' },
    {
      it: 'Una torre-faro guida le spedizioni più lontane.',
      en: 'A beacon tower guides the farthest expeditions.',
    },
  ],
  wonders: [
    { it: 'Le cinque meraviglie', en: 'The five wonders' },
    {
      it: 'L’ultima tappa: tutte le meraviglie e un quartiere al massimo.',
      en: 'The last stage: every wonder and a district at its best.',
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
          return it ? `Fai ${o.count} scambi` : `Make ${o.count} trades`;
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
    case 'form':
      return o.form === 'pier'
        ? it
          ? 'Costruisci un molo: legno su una casella di riva'
          : 'Build a pier: wood on a shore tile'
        : o.form === 'beacon'
          ? it
            ? 'Costruisci una torre-faro: cristallo su una torre di pietra'
            : 'Build a beacon tower: crystal on a stone tower'
          : it
            ? 'Costruisci un ponte'
            : 'Build a bridge';
    case 'herb':
      return it ? `Arriva a ${o.count} pagine dell’erbario` : `Reach ${o.count} herbarium pages`;
    case 'districts':
      return it
        ? 'Fai nascere un quartiere: 3 case vicine'
        : 'Found a district: 3 houses close together';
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
        ? n(o.count, 'Scopri una meraviglia', 'Scopri tutte e # le meraviglie')
        : n(o.count, 'Discover a wonder', 'Discover all # wonders');
    case 'special':
      return it
        ? 'Fai crescere un seme dell’isola speciale'
        : 'Grow a seed from the special island';
  }
  return '';
}
