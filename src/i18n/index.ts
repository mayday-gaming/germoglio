const it = {
  title: 'Germoglio',
  subtitle: 'pianta semi, lascia crescere',
  newIsland: 'Nuova isola',
  confirmNew: 'Sicuro? Tocca ancora',
  seed: 'Seme del mondo',
  hint: 'Scegli un seme e tocca la terra · trascina per esplorare',
  water: 'Annaffiatoio',
  explore: 'Esplora',
  pouchEmpty: 'Hai finito questi semi: aspetta che qualcosa maturi',
  wrongSoil: (seed: string) => `Il seme di ${seed.toLowerCase()} qui non attecchisce`,
  onWater: 'Sull’acqua non si pianta (per ora)',
  moisture: 'Umidità',
  growing: 'Sta crescendo',
  thirsty: 'Ha sete: cresce piano',
  thriving: 'Cresce felice',
  mature: 'Matura',
  selfSown: 'nato da solo',
  gained: (n: number) => `+${n}`,
};

export type Strings = typeof it;

const en: Strings = {
  title: 'Germoglio',
  subtitle: 'plant seeds, let things grow',
  newIsland: 'New island',
  confirmNew: 'Sure? Tap again',
  seed: 'World seed',
  hint: 'Pick a seed and touch the land · drag to explore',
  water: 'Watering can',
  explore: 'Explore',
  pouchEmpty: 'Out of these seeds: wait for something to mature',
  wrongSoil: (seed: string) => `${seed} seeds won't take root here`,
  onWater: 'Nothing grows on water (yet)',
  moisture: 'Moisture',
  growing: 'Growing',
  thirsty: 'Thirsty: growing slowly',
  thriving: 'Thriving',
  mature: 'Mature',
  selfSown: 'self-sown',
  gained: (n: number) => `+${n}`,
};

export const strings = { it, en };
/** Italian is the default language; the switch arrives with the settings menu (M7). */
export const t = strings.it;
