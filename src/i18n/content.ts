import { FORM_NAMES, type FormId } from '../sim/data/combos';
import { MAX_STAGE, SEEDS, type SeedKind } from '../sim/data/seeds';
import { KIND_BY_ID, WISHES } from '../sim/events/data';
import type { Plant } from '../sim/sim';
import { BIOMES, type Biome } from '../world/biomes';
import { lang } from './index';

/**
 * Names of game content in the chosen language. The data tables are in
 * Italian; English lives here, keyed by id.
 */

const EN_SEEDS: Record<SeedKind, { name: string; stages: [string, string, string, string] }> = {
  stone: { name: 'Stone', stages: ['Stone sprout', 'Pillar', 'Little wall', 'Turret'] },
  wood: { name: 'Wood', stages: ['Wood sprout', 'Shed', 'House', 'Tall house'] },
  moss: { name: 'Moss', stages: ['Moss sprout', 'Lawn', 'Garden', 'Grove'] },
  glass: { name: 'Glass', stages: ['Glass sprout', 'Crystal', 'Lantern', 'Greenhouse'] },
  water: { name: 'Water', stages: ['Water sprout', 'Puddle', 'Fountain', 'Pond'] },
  bell: {
    name: 'Bell',
    stages: ['Bell sprout', 'Tower base', 'Bell tower', 'Bell tower with bell'],
  },
  mill: { name: 'Windmill', stages: ['Windmill sprout', 'Wooden tower', 'Mill', 'Windmill'] },
  lighthouse: {
    name: 'Lighthouse',
    stages: ['Lighthouse sprout', 'Plinth', 'Striped tower', 'Lighthouse'],
  },
  tree: { name: 'Tree', stages: ['Tree sprout', 'Sapling', 'Tree', 'Great tree'] },
  flowers: {
    name: 'Flowers',
    stages: ['Flower sprout', 'Buds', 'Flower bed', 'Flower bed in bloom'],
  },
  hive: { name: 'Beehive', stages: ['Beehive sprout', 'Little box', 'Beehive', 'Buzzing beehive'] },
  ember: { name: 'Ember', stages: ['Spark', 'Ember stone', 'Live ember', 'Lava flower'] },
  lumen: {
    name: 'Glowbloom',
    stages: ['Glowing sprout', 'Shining buds', 'Glowbloom', 'Glowbloom in full glow'],
  },
  mistbell: {
    name: 'Mistbell',
    stages: ['Misty sprout', 'Bellflower', 'Bellflowers', 'Tuft of mist'],
  },
  wheat: { name: 'Wheat', stages: ['Wheat sprout', 'Green ears', 'Wheat field', 'Golden field'] },
  vine: { name: 'Vine', stages: ['Vine sprout', 'Tendril', 'Arbour', 'Arbour with grapes'] },
  pumpkin: {
    name: 'Pumpkin',
    stages: ['Pumpkin sprout', 'Pumpkin flower', 'Little pumpkins', 'Giant pumpkin'],
  },
  reed: { name: 'Reed', stages: ['Reed sprout', 'Reeds', 'Reed bed', 'Reed bed in bloom'] },
  mushroom: {
    name: 'Mushroom',
    stages: ['Spore', 'Little mushroom', 'Mushroom patch', 'Fairy ring'],
  },
  shell: { name: 'Shell', stages: ['Pearly grain', 'Shell', 'Conch', 'Shell grotto'] },
  pine: { name: 'Fir', stages: ['Fir sprout', 'Little fir', 'Fir', 'Ancient fir'] },
  observatory: {
    name: 'Observatory',
    stages: ['Star sprout', 'Plinth', 'Dome', 'Starry observatory'],
  },
  bramble: {
    name: 'Bramble',
    stages: ['Bramble shoot', 'Bramble', 'Tangle of brambles', 'Bramble patch with berries'],
  },
};

const EN_FORMS: Record<FormId, string | [string, string, string, string]> = {
  arch: 'Arch',
  bridge: ['Sprout on the water', 'Posts in the water', 'Walkway', 'Bridge'],
  pier: 'House on a pier',
  flowery: 'Flowery greenhouse',
  greenroof: 'House with a green roof',
  stonehouse: [
    'Sprout on stone',
    'Shed on stone',
    'House with foundations',
    'Tall house with foundations',
  ],
  beacon: ['Sprout on the tower', 'Tower with a crystal', 'Tower with a lantern', 'Beacon tower'],
  treehouse: ['Sprout in the tree', 'Platform in the tree', 'Hut in the tree', 'Treehouse'],
  park: 'Park',
  pergola: 'House with an arbour',
  grotto: 'Sea grotto',
  marsh: 'Pond with reeds',
  chalet: ['Sprout under the fir', 'Woodshed', 'Mountain hut', 'Smoking mountain hut'],
};

const EN_BIOMES: Record<Biome, string> = {
  home: 'Home island',
  meadow: 'Meadow',
  cliffs: 'Cliffs',
  marsh: 'Marsh',
  birch: 'Birch wood',
  snowy: 'Snowy plateau',
  volcano: 'Warm volcano',
  fireflies: 'Firefly isle',
  mist: 'Misty isle',
};

const EN_EVENTS: Record<string, string> = {
  birds: 'Flock',
  butterflies: 'Butterflies',
  fish: 'Leaping fish',
  boat: 'Passing boat',
  balloon: 'Hot-air balloon',
  rainbow: 'Rainbow',
  lanterns: 'Lantern procession',
  dolphins: 'Dolphins',
  petals: 'Petal shower',
  stars: 'Shooting stars',
  aurora: 'Aurora',
  whale: 'Whale in the clouds',
  seeds: 'Seeds on the wind',
  tree: 'Tree of light',
  firstSnow: 'First snow',
  bloom: 'Blossoming',
  solstice: 'Solstice',
  harvest: 'Harvest festival',
  fireworks: 'Year-end fireworks',
  travelerGift: 'The traveller’s gift',
};

const EN_WISHES: Record<string, string[]> = {
  seaTower: [
    'I’d love to see the sea from a tower',
    'I wonder how the horizon looks from a tower by the sea',
  ],
  bridge: [
    'A bridge to cross the water would be lovely',
    'A bridge! Then I could go to the other side',
  ],
  garden: ['I’d like a garden near home', 'I miss flowers under my window'],
  lantern: [
    'A lantern for the long evenings, please',
    'I walk home in the dark: a lantern would help',
  ],
  fountain: [
    'A fountain in the square would be a dream',
    'I’d love to hear water running between the houses',
  ],
  greenRoof: ['I dream of a roof covered in grass', 'A green roof, where sparrows can nest'],
  mill: ['With a windmill we could bake bread', 'I’d love to watch windmill sails turning'],
  bell: ['I’d love to hear a bell on Sundays', 'A bell to mark the hours, how lovely'],
  traveler: [
    'A traveller is looking for a place to sleep',
    'A traveller has arrived: they need a house',
  ],
};

const en = lang === 'en';

export const seedName = (k: SeedKind) => (en ? EN_SEEDS[k].name : SEEDS[k].name);

export function plantTitle(p: Plant) {
  if (!en) {
    if (p.form) {
      const n = FORM_NAMES[p.form];
      if (typeof n !== 'string') return n[p.stage]!;
      if (p.stage === MAX_STAGE) return n;
    }
    return SEEDS[p.kind].stages[p.stage]!;
  }
  if (p.form) {
    const n = EN_FORMS[p.form];
    if (typeof n !== 'string') return n[p.stage]!;
    if (p.stage === MAX_STAGE) return n;
  }
  return EN_SEEDS[p.kind].stages[p.stage]!;
}

export const biomeName = (b: Biome) => (en ? EN_BIOMES[b] : BIOMES[b].name);
export const eventTitle = (id: string) =>
  en
    ? (EN_EVENTS[id] ?? id)
    : (KIND_BY_ID.get(id)?.title ?? (id === 'travelerGift' ? 'Il dono del viandante' : id));

/** A wish line in the chosen language (wishes are stored with their Italian line). */
export function wishLine(id: string, italian: string) {
  if (!en) return italian;
  const def = WISHES.find((w) => w.id === id);
  const i = def ? Math.max(0, def.lines.indexOf(italian)) : 0;
  return EN_WISHES[id]?.[i] ?? italian;
}

/** Name of a form at its grown look, for the herbarium. */
export function formTitleFor(form: FormId) {
  const n = (en ? EN_FORMS : FORM_NAMES)[form];
  return typeof n === 'string' ? n : n[MAX_STAGE]!;
}
