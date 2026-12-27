import type { SeedKind } from '../sim/data/seeds';
import type { DistrictName, Need } from '../sim/neighbourhood';
import { lang } from './index';

const PREFIX_IT: [string, 'm' | 'f'][] = [
  ['Borgo', 'm'],
  ['Rione', 'm'],
  ['Contrada', 'f'],
  ['Quartiere', 'm'],
  ['Corte', 'f'],
];
const PREFIX_EN = ['Hamlet', 'Ward', 'Quarter', 'District', 'Court'];

const FEATURE_IT: Partial<Record<SeedKind, string>> = {
  lighthouse: 'del Faro',
  bell: 'del Campanile',
  mill: 'dei Mulini',
  hive: 'delle Api',
  water: 'delle Fontane',
  glass: 'delle Lanterne',
  flowers: 'dei Fiori',
  tree: 'degli Alberi',
  moss: 'dei Giardini',
  stone: 'delle Torri',
};
const FEATURE_EN: Partial<Record<SeedKind, string>> = {
  lighthouse: 'Lighthouse',
  bell: 'Belfry',
  mill: 'Millers’',
  hive: 'Beekeepers’',
  water: 'Fountain',
  glass: 'Lantern',
  flowers: 'Flower',
  tree: 'Orchard',
  moss: 'Garden',
  stone: 'Tower',
};

export function districtName(n: DistrictName) {
  if (lang === 'it') {
    const [p, g] = PREFIX_IT[n.prefix % PREFIX_IT.length]!;
    const f = n.feature === 'none' ? undefined : FEATURE_IT[n.feature];
    return f ? `${p} ${f}` : `${p} ${g === 'f' ? 'Nuova' : 'Nuovo'}`;
  }
  const p = PREFIX_EN[n.prefix % PREFIX_EN.length]!;
  const f = n.feature === 'none' ? 'New' : (FEATURE_EN[n.feature] ?? 'New');
  return `${f} ${p}`;
}

const NEED_IT: Record<Need, string> = {
  water: 'acqua vicina',
  green: 'un po’ di verde',
  light: 'una luce per la sera',
  calm: 'via i rovi',
};
const NEED_EN: Record<Need, string> = {
  water: 'water nearby',
  green: 'some greenery',
  light: 'a light for the evening',
  calm: 'the brambles gone',
};

export const needText = (n: Need) => (lang === 'it' ? NEED_IT : NEED_EN)[n];

export const hoodText = {
  happy: () =>
    lang === 'it' ? 'Felice: ha tutto quello che desidera' : 'Happy: it has all it wants',
  wants: (list: Need[]) =>
    (lang === 'it' ? 'Vorrebbe: ' : 'Would like: ') + list.map(needText).join(' · '),
  district: (name: string, level: number) =>
    lang === 'it' ? `${name}, livello ${level}` : `${name}, level ${level}`,
  founded: (name: string) =>
    lang === 'it' ? `Nasce il quartiere: ${name}` : `A district is born: ${name}`,
  grown: (name: string, level: number) =>
    lang === 'it' ? `${name} sale al livello ${level}` : `${name} reaches level ${level}`,
  districtSub: () =>
    lang === 'it'
      ? 'Più varietà intorno alle case e più case felici fanno crescere il quartiere.'
      : 'More variety around the houses, and more happy houses, help the district grow.',
  firstHappy: () =>
    lang === 'it'
      ? 'Una casa è felice: ha acqua, verde e, se è grande, una luce vicina. Fa polline più spesso.'
      : 'A house is happy: it has water, greenery and, if it is big, a light nearby. It makes pollen more often.',
  firstWish: () =>
    lang === 'it'
      ? 'Le case ora esprimono desideri: guarda i fumetti sopra i tetti.'
      : 'Houses now share their wishes: look at the bubbles above the roofs.',
  firstBramble: () =>
    lang === 'it'
      ? 'Sono spuntati dei rovi: rallentano le piante vicine e disturbano le case. Toglili con la pala, a volte nascondono un seme.'
      : 'Brambles have sprouted: they slow nearby plants and bother houses. Dig them up with the shovel; sometimes they hide a seed.',
};
