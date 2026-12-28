import type { FormId } from '../sim/data/combos';
import type { SeedKind } from '../sim/data/seeds';
import { ACHIEVEMENTS, LEVEL_TITLES, type Goal } from '../sim/village/data';
import type { Biome } from '../world/biomes';
import { lang } from './index';

/** Quest sentences, built from the goal in the chosen language. */

type Noun = { it: [string, string]; en: [string, string]; art?: string };

/** What a seed becomes at the stage a quest asks for. */
const GROWN: Partial<Record<SeedKind, Noun>> = {
  wood: { it: ['casa', 'case'], art: 'una', en: ['house', 'houses'] },
  moss: { it: ['giardino', 'giardini'], en: ['garden', 'gardens'] },
  glass: { it: ['lanterna', 'lanterne'], art: 'una', en: ['lantern', 'lanterns'] },
  stone: { it: ['torretta', 'torrette'], art: 'una', en: ['turret', 'turrets'] },
  water: { it: ['laghetto', 'laghetti'], en: ['pond', 'ponds'] },
  mill: { it: ['mulino a vento', 'mulini a vento'], en: ['windmill', 'windmills'] },
  bell: { it: ['campanile', 'campanili'], en: ['bell tower', 'bell towers'] },
  lighthouse: { it: ['faro', 'fari'], en: ['lighthouse', 'lighthouses'] },
  tree: { it: ['grande albero', 'grandi alberi'], en: ['great tree', 'great trees'] },
  flowers: { it: ['aiuola', 'aiuole'], art: 'un’', en: ['flower bed', 'flower beds'] },
  hive: { it: ['alveare', 'alveari'], en: ['beehive', 'beehives'] },
  wheat: { it: ['campo di grano', 'campi di grano'], en: ['wheat field', 'wheat fields'] },
  vine: { it: ['pergolato', 'pergolati'], en: ['arbour', 'arbours'] },
  pumpkin: { it: ['zucca', 'zucche'], art: 'una', en: ['pumpkin', 'pumpkins'] },
  reed: { it: ['canneto', 'canneti'], en: ['reed bed', 'reed beds'] },
  mushroom: { it: ['fungaia', 'fungaie'], art: 'una', en: ['mushroom patch', 'mushroom patches'] },
  shell: { it: ['nicchio', 'nicchi'], en: ['conch', 'conchs'] },
  pine: { it: ['abete', 'abeti'], art: 'un', en: ['fir', 'firs'] },
};

const FORMS: Record<FormId, Noun> = {
  arch: { it: ['arco', 'archi'], en: ['arch', 'arches'] },
  bridge: { it: ['pezzo di ponte', 'pezzi di ponte'], en: ['bridge section', 'bridge sections'] },
  greenroof: { it: ['tetto verde', 'tetti verdi'], en: ['green roof', 'green roofs'] },
  pier: {
    it: ['casa sul pontile', 'case sul pontile'],
    art: 'una',
    en: ['house on a pier', 'houses on piers'],
  },
  flowery: {
    it: ['serra fiorita', 'serre fiorite'],
    art: 'una',
    en: ['flowery greenhouse', 'flowery greenhouses'],
  },
  stonehouse: {
    it: ['casa con fondamenta', 'case con fondamenta'],
    art: 'una',
    en: ['house with foundations', 'houses with foundations'],
  },
  beacon: { it: ['torre-faro', 'torri-faro'], art: 'una', en: ['beacon tower', 'beacon towers'] },
  treehouse: {
    it: ['casa sull’albero', 'case sull’albero'],
    art: 'una',
    en: ['treehouse', 'treehouses'],
  },
  park: { it: ['parco', 'parchi'], en: ['park', 'parks'] },
  pergola: {
    it: ['casa col pergolato', 'case col pergolato'],
    art: 'una',
    en: ['house with an arbour', 'houses with arbours'],
  },
  grotto: {
    it: ['grotta marina', 'grotte marine'],
    art: 'una',
    en: ['sea grotto', 'sea grottoes'],
  },
  marsh: { it: ['stagno con le canne', 'stagni con le canne'], en: ['reed pond', 'reed ponds'] },
  chalet: { it: ['baita', 'baite'], art: 'una', en: ['mountain hut', 'mountain huts'] },
};

const IN_BIOME: Record<Biome, { it: string; en: string }> = {
  home: { it: 'sull’isola di casa', en: 'on the home island' },
  meadow: { it: 'nella Prateria', en: 'in the Meadow' },
  cliffs: { it: 'sulla Scogliera', en: 'on the Cliffs' },
  marsh: { it: 'nella Palude', en: 'in the Marsh' },
  birch: { it: 'nel Bosco di betulle', en: 'in the Birch wood' },
  snowy: { it: 'sull’Altopiano innevato', en: 'on the Snowy plateau' },
  volcano: { it: 'sul Vulcano tiepido', en: 'on the Warm volcano' },
  fireflies: { it: 'sull’Isola delle lucciole', en: 'on the Firefly isle' },
  mist: { it: 'sull’Isola nella nebbia', en: 'on the Misty isle' },
};

const noun = (n: Noun, count: number) => n[lang][count === 1 ? 0 : 1];
const article = (n: Noun) =>
  lang === 'it' && n.art
    ? n.art.endsWith('’')
      ? n.art
      : `${n.art} `
    : lang === 'it'
      ? /^[aeiou]/.test(n.it[0])
        ? 'un '
        : /a$|e$/.test(n.it[0]) && !/^(campanile|faro)/.test(n.it[0])
          ? 'una '
          : 'un '
      : /^[aeiou]/.test(n.en[0])
        ? 'an '
        : 'a ';
const amount = (n: Noun, count: number) =>
  count === 1 ? article(n) + noun(n, 1) : `${count} ${noun(n, count)}`;

export function questText(g: Goal): string {
  const it = lang === 'it';
  switch (g.type) {
    case 'grow': {
      const n = GROWN[g.seed]!;
      const where = g.biome ? ` ${IN_BIOME[g.biome][lang]}` : '';
      return (it ? 'Fai crescere ' : 'Grow ') + amount(n, g.count) + where;
    }
    case 'form': {
      const n = FORMS[g.form];
      if (g.form === 'bridge')
        return it ? `Completa ${amount(n, g.count)}` : `Finish ${amount(n, g.count)}`;
      return (it ? 'Costruisci ' : 'Build ') + amount(n, g.count);
    }
    case 'stat': {
      const c = g.count;
      if (g.stat === 'pollen') return it ? `Raccogli ${c} pollini` : `Collect ${c} pollen`;
      if (g.stat === 'watered') return it ? `Annaffia ${c} volte` : `Water ${c} times`;
      if (g.stat === 'planted') return it ? `Pianta ${c} semi` : `Plant ${c} seeds`;
      if (g.stat === 'brambles') return it ? `Togli ${c} rovi` : `Dig up ${c} brambles`;
      return it
        ? c === 1
          ? 'Esaudisci un desiderio'
          : `Esaudisci ${c} desideri`
        : c === 1
          ? 'Grant a wish'
          : `Grant ${c} wishes`;
    }
    case 'lands':
      return it ? 'Fai diradare la nebbia su una nuova terra' : 'Lift the fog over a new land';
    case 'events':
      return it ? `Assisti a ${g.count} eventi` : `Witness ${g.count} events`;
    case 'happy':
      return it
        ? g.count === 1
          ? 'Rendi felice una casa'
          : `Rendi felici ${g.count} case insieme`
        : g.count === 1
          ? 'Make a house happy'
          : `Keep ${g.count} houses happy at once`;
    case 'herb':
      return it
        ? g.count === 1
          ? 'Aggiungi una pagina all’erbario'
          : `Aggiungi ${g.count} pagine all’erbario`
        : g.count === 1
          ? 'Add a page to the herbarium'
          : `Add ${g.count} pages to the herbarium`;
    case 'district':
      return it
        ? `Porta un quartiere al livello ${g.level}`
        : `Bring a district to level ${g.level}`;
    case 'vitality':
      return it ? `Porta la vita del villaggio a ${g.target}` : `Bring village life to ${g.target}`;
  }
}

export const levelTitle = (level: number) => {
  const list = LEVEL_TITLES[lang];
  return level <= list.length
    ? list[level - 1]!
    : `${list[list.length - 1]} ${level - list.length + 1}`;
};

export const achievementText = (id: string) => {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  return a ? a[lang] : [id, ''];
};
