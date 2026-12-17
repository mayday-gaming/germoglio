const it = {
  title: 'Germoglio',
  subtitle: 'pianta semi, lascia crescere',
  newIsland: 'Nuova isola',
  seed: 'Seme del mondo',
  hint: 'Trascina per esplorare · pizzica per lo zoom',
};
const en: typeof it = {
  title: 'Germoglio',
  subtitle: 'plant seeds, let things grow',
  newIsland: 'New island',
  seed: 'World seed',
  hint: 'Drag to explore · pinch to zoom',
};

export const strings = { it, en };
/** Italian is the default language; the switch arrives with the settings menu (M7). */
export const t = strings.it;
