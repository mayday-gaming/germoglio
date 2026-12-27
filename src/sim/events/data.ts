import type { Season, WeatherKind } from '../clock';

/**
 * Event building blocks. An event is never a fixed script: it is a kind ×
 * subject × variant × place × moment × outcome, and every combination is
 * seen at most once. All of it is plain data, so it is easy to grow.
 */

export type Rarity = 'common' | 'unusual' | 'rare' | 'legendary';
export type Moment = 'dawn' | 'day' | 'dusk' | 'night';
/** Where an event happens; the director finds a real spot of this sort. */
export type Anchor = 'sky' | 'coast' | 'garden' | 'houses' | 'bridge' | 'tower' | 'meadow';
export type Outcome = 'none' | 'pollen' | 'seed' | 'seeds';

export interface EventKindDef {
  id: string;
  /** Title in the diary. */
  title: string;
  rarity: Rarity;
  anchor: Anchor;
  /** Seconds the event lasts on screen. */
  duration: [number, number];
  moments: Moment[];
  seasons?: Season[];
  /** Weather it needs (any if omitted). */
  weather?: WeatherKind[];
  /** Weather that rules it out. */
  notWeather?: WeatherKind[];
  subjects: string[];
  variants: string[];
  /** What it leaves behind, with weights. */
  outcomes: [Outcome, number][];
  /** Ways to tell it; {s} subject, {v} variant. */
  phrases: string[];
  /** Triggered by the season or the calendar instead of the random director. */
  special?: 'firstSnow' | 'bloom' | 'solstice' | 'harvest' | 'yearEnd';
}

const ALL: Moment[] = ['dawn', 'day', 'dusk', 'night'];
const LIGHT: Moment[] = ['dawn', 'day', 'dusk'];

export const EVENT_KINDS: EventKindDef[] = [
  // ---------- common ----------
  {
    id: 'birds',
    title: 'Stormo',
    rarity: 'common',
    anchor: 'sky',
    duration: [16, 22],
    moments: LIGHT,
    notWeather: ['rain', 'snow'],
    subjects: ['rondini', 'gabbiani', 'gru', 'storni', 'aironi'],
    variants: [
      'in volo a V',
      'in un grande cerchio',
      'in fila indiana',
      'come coriandoli nel vento',
    ],
    outcomes: [
      ['none', 8],
      ['pollen', 2],
    ],
    phrases: [
      'passò uno stormo di {s} {v}',
      'arrivarono {s} {v}',
      'il cielo si riempì di {s}, {v}',
    ],
  },
  {
    id: 'butterflies',
    title: 'Farfalle',
    rarity: 'common',
    anchor: 'garden',
    duration: [26, 40],
    moments: ['day', 'dusk'],
    seasons: ['spring', 'summer'],
    notWeather: ['rain'],
    subjects: ['farfalle cedrine', 'farfalle azzurre', 'cavolaie bianche', 'macaoni', 'vanesse'],
    variants: ['in coppia', 'a nuvole', 'una per fiore', 'senza fretta'],
    outcomes: [
      ['none', 6],
      ['pollen', 4],
    ],
    phrases: ['danzarono {s}, {v},', 'si posarono {s} {v}', 'giocarono {s}, {v},'],
  },
  {
    id: 'fish',
    title: 'Pesci che saltano',
    rarity: 'common',
    anchor: 'coast',
    duration: [8, 12],
    moments: ALL,
    subjects: ['pesci argentati', 'sardine', 'pesci volanti', 'cefali', 'piccole orate'],
    variants: ['uno dopo l’altro', 'tutti insieme', 'come scintille', 'in un lampo'],
    outcomes: [['none', 10]],
    phrases: ['saltarono {s} {v}', 'brillarono {s}, {v},', 'affiorarono {s} {v}'],
  },
  {
    id: 'boat',
    title: 'Barca di passaggio',
    rarity: 'common',
    anchor: 'coast',
    duration: [40, 60],
    moments: LIGHT,
    notWeather: ['snow'],
    subjects: [
      'una barca a vela bianca',
      'una barca dalla vela rossa',
      'un veliero a due alberi',
      'una barca da pesca',
      'una piccola chiatta',
    ],
    variants: [
      'lentamente',
      'spinta dal vento',
      'senza nessuno al timone',
      'con una lanterna accesa',
    ],
    outcomes: [
      ['none', 8],
      ['seed', 2],
    ],
    phrases: ['passò {s}, {v},', 'scivolò {s} {v}', 'si vide {s} navigare {v}'],
  },
  // ---------- unusual ----------
  {
    id: 'balloon',
    title: 'Mongolfiera',
    rarity: 'unusual',
    anchor: 'sky',
    duration: [55, 80],
    moments: ['dawn', 'day'],
    notWeather: ['rain', 'snow'],
    subjects: [
      'una mongolfiera a righe',
      'una mongolfiera a scacchi',
      'una mongolfiera color pesca',
      'una mongolfiera azzurra',
    ],
    variants: [
      'altissima',
      'così bassa da sfiorare i tetti',
      'seguita da una seconda',
      'che salutava',
    ],
    outcomes: [
      ['none', 6],
      ['seed', 4],
    ],
    phrases: ['attraversò il cielo {s}, {v},', 'comparve {s} {v}', 'galleggiò {s}, {v},'],
  },
  {
    id: 'rainbow',
    title: 'Arcobaleno',
    rarity: 'unusual',
    anchor: 'sky',
    duration: [30, 45],
    moments: ['day', 'dusk'],
    weather: ['rain', 'cloudy'],
    subjects: ['un arcobaleno', 'un arcobaleno doppio', 'un arco pallido di luce'],
    variants: [
      'tra due nuvole',
      'proprio sopra le case',
      'che toccava il mare',
      'appena accennato',
    ],
    outcomes: [
      ['none', 7],
      ['pollen', 3],
    ],
    phrases: ['si accese {s} {v}', 'apparve {s}, {v},', 'si aprì {s} {v}'],
  },
  {
    id: 'lanterns',
    title: 'Processione di lanterne',
    rarity: 'unusual',
    anchor: 'bridge',
    duration: [40, 60],
    moments: ['dusk', 'night'],
    notWeather: ['rain'],
    subjects: [
      'lanterne di carta',
      'lanterne azzurre',
      'piccole luci dorate',
      'lanterne a forma di pesce',
    ],
    variants: ['in silenzio', 'tra canti sommessi', 'una alla volta', 'in una lunga fila'],
    outcomes: [
      ['none', 6],
      ['pollen', 4],
    ],
    phrases: [
      'attraversarono il ponte {s} {v}',
      'sfilarono {s}, {v},',
      'passarono sul ponte {s}, {v},',
    ],
  },
  {
    id: 'dolphins',
    title: 'Delfini',
    rarity: 'unusual',
    anchor: 'coast',
    duration: [18, 26],
    moments: ['dawn', 'day'],
    seasons: ['spring', 'summer'],
    subjects: ['dei delfini', 'delfini giocherelloni', 'tre delfini', 'piccoli delfini'],
    variants: [
      'giocando con le onde',
      'lontano, all’orizzonte',
      'vicinissimi alla riva',
      'in salti perfetti',
    ],
    outcomes: [
      ['none', 7],
      ['seed', 3],
    ],
    phrases: ['passarono {s} {v}', 'si videro {s} {v}', 'arrivarono {s}, {v},'],
  },
  {
    id: 'petals',
    title: 'Pioggia di petali',
    rarity: 'unusual',
    anchor: 'sky',
    duration: [26, 36],
    moments: LIGHT,
    seasons: ['spring'],
    subjects: ['petali di ciliegio', 'petali di pesco', 'petali bianchi', 'petali di glicine'],
    variants: ['portati dal vento', 'lentissimi', 'a mulinelli', 'come neve tiepida'],
    outcomes: [
      ['none', 6],
      ['pollen', 4],
    ],
    phrases: ['caddero {s} {v}', 'volarono {s}, {v},', 'piovvero {s} {v}'],
  },
  {
    id: 'stars',
    title: 'Stelle cadenti',
    rarity: 'unusual',
    anchor: 'sky',
    duration: [22, 32],
    moments: ['night'],
    weather: ['clear', 'breeze'],
    subjects: [
      'stelle cadenti',
      'mille stelle cadenti',
      'stelle cadenti dorate',
      'stelle cadenti azzurre',
    ],
    variants: ['velocissime', 'lunghe e lente', 'una dopo l’altra', 'tutte verso il mare'],
    outcomes: [
      ['none', 6],
      ['seed', 4],
    ],
    phrases: ['solcarono il cielo {s} {v}', 'caddero {s}, {v},', 'si accesero {s} {v}'],
  },
  // ---------- rare ----------
  {
    id: 'aurora',
    title: 'Aurora',
    rarity: 'rare',
    anchor: 'sky',
    duration: [60, 90],
    moments: ['night'],
    seasons: ['autumn', 'winter'],
    notWeather: ['rain', 'cloudy'],
    subjects: ['un’aurora verde', 'un’aurora viola', 'un’aurora rosata'],
    variants: ['che danzava', 'immobile come un velo', 'a onde lente', 'riflessa nel mare'],
    outcomes: [
      ['seed', 5],
      ['pollen', 5],
    ],
    phrases: ['si accese {s}, {v},', 'apparve {s} {v}', 'brillò {s}, {v},'],
  },
  {
    id: 'whale',
    title: 'Balena tra le nuvole',
    rarity: 'rare',
    anchor: 'sky',
    duration: [45, 60],
    moments: ['day', 'dusk'],
    notWeather: ['rain', 'snow'],
    subjects: [
      'una balena di nuvole',
      'una balena con il suo piccolo',
      'una vecchia balena bianca',
    ],
    variants: [
      'lenta e immensa',
      'che cantava piano',
      'che sembrava sorridere',
      'diretta verso l’orizzonte',
    ],
    outcomes: [
      ['seed', 6],
      ['pollen', 4],
    ],
    phrases: ['nuotò tra le nuvole {s}, {v},', 'passò in cielo {s} {v}', 'si vide {s}, {v},'],
  },
  {
    id: 'seeds',
    title: 'Semi portati dal vento',
    rarity: 'rare',
    anchor: 'sky',
    duration: [22, 30],
    moments: LIGHT,
    subjects: ['semi stranieri', 'semi dorati', 'semi che brillavano', 'semi leggeri come piume'],
    variants: ['da terre lontane', 'su una folata tiepida', 'a spirale', 'come un dono'],
    outcomes: [['seeds', 10]],
    phrases: ['arrivarono {s} {v}', 'il vento portò {s} {v}', 'si posarono {s}, {v},'],
  },
  // ---------- legendary ----------
  {
    id: 'tree',
    title: 'Albero di luce',
    rarity: 'legendary',
    anchor: 'meadow',
    duration: [80, 100],
    moments: ['dusk', 'night'],
    subjects: ['un albero di luce', 'un albero d’oro', 'un albero d’argento'],
    variants: ['nato dal nulla', 'alto come una torre', 'che cantava', 'pieno di lucciole'],
    outcomes: [['seeds', 10]],
    phrases: ['crebbe {s}, {v},', 'spuntò {s} {v}', 'apparve {s}, {v},'],
  },
  // ---------- seasons and calendar ----------
  {
    id: 'firstSnow',
    title: 'Prima neve',
    rarity: 'unusual',
    anchor: 'sky',
    duration: [24, 30],
    moments: ALL,
    seasons: ['winter'],
    weather: ['snow'],
    subjects: ['la prima neve'],
    variants: ['leggerissima', 'a fiocchi grandi', 'silenziosa'],
    outcomes: [['pollen', 10]],
    phrases: ['cadde {s}, {v},', 'arrivò {s} {v}'],
    special: 'firstSnow',
  },
  {
    id: 'bloom',
    title: 'Fioritura',
    rarity: 'unusual',
    anchor: 'garden',
    duration: [30, 40],
    moments: LIGHT,
    seasons: ['spring'],
    subjects: ['i primi fiori', 'mille boccioli', 'cento fiori'],
    variants: ['tutti insieme', 'uno dopo l’altro', 'di ogni colore'],
    outcomes: [['pollen', 10]],
    phrases: ['si aprirono {s}, {v},', 'sbocciarono {s} {v}'],
    special: 'bloom',
  },
  {
    id: 'solstice',
    title: 'Solstizio',
    rarity: 'unusual',
    anchor: 'sky',
    duration: [30, 40],
    moments: ['day', 'dusk'],
    seasons: ['summer'],
    subjects: ['il giorno più lungo', 'una luce d’oro'],
    variants: ['senza fine', 'calda e lenta'],
    outcomes: [['seed', 10]],
    phrases: ['venne {s}, {v},', 'arrivò {s} {v}'],
    special: 'solstice',
  },
  {
    id: 'harvest',
    title: 'Festa del raccolto',
    rarity: 'unusual',
    anchor: 'houses',
    duration: [50, 70],
    moments: ['dusk', 'night'],
    seasons: ['autumn'],
    subjects: ['la festa del raccolto', 'una festa con ghirlande', 'una cena all’aperto'],
    variants: ['con musica e lanterne', 'fino a tardi', 'con tutto il villaggio'],
    outcomes: [['seeds', 10]],
    phrases: ['si fece {s}, {v},', 'si tenne {s} {v}'],
    special: 'harvest',
  },
  {
    id: 'fireworks',
    title: 'Fuochi di fine anno',
    rarity: 'unusual',
    anchor: 'houses',
    duration: [30, 45],
    moments: ['night'],
    subjects: ['i fuochi di fine anno', 'piccoli fuochi d’artificio', 'girandole di luce'],
    variants: ['dorati e rossi', 'riflessi nel mare', 'tra gli applausi'],
    outcomes: [['seeds', 10]],
    phrases: ['si accesero {s}, {v},', 'esplosero {s} {v}'],
    special: 'yearEnd',
  },
];

export const KIND_BY_ID = new Map(EVENT_KINDS.map((k) => [k.id, k]));

// ---------- Diary sentences ----------

export const MOMENT_WORDS: Record<Moment, string[]> = {
  dawn: [
    'All’alba',
    'Alle prime luci',
    'Quando il cielo si tinse di rosa',
    'Mentre il villaggio si svegliava',
  ],
  day: [
    'A metà mattina',
    'Nel pieno del giorno',
    'In un pomeriggio quieto',
    'Sotto un sole gentile',
  ],
  dusk: [
    'Al tramonto',
    'Sul far della sera',
    'Quando le ombre si allungarono',
    'All’ora delle lanterne',
  ],
  night: [
    'Nel cuore della notte',
    'Sotto la luna',
    'Quando tutti dormivano',
    'Nel buio più tenero',
  ],
};

export const CLOSINGS = [
  'e per un attimo tutto fu silenzio.',
  'e il villaggio trattenne il respiro.',
  'e il vento ne portò il ricordo lontano.',
  'e qualcuno sorrise senza sapere perché.',
  'e il mare rispose piano.',
  'e nessuno volle tornare a casa.',
  'e sembrò che l’isola sognasse.',
  'e le campane, da sole, suonarono una nota.',
  'e un bambino promise di non dimenticarlo.',
  'e poi, come era venuto, se ne andò.',
  'e da allora qualcosa è un po’ diverso.',
  'e i semi nella bisaccia tremarono di gioia.',
];

/** Phrases for where it happened, by anchor. {d} is "of <place>", e.g. "della Palude". */
export const PLACE_WORDS: Record<Anchor, string[]> = {
  sky: [
    'nel cielo {d}',
    'in alto, sopra le terre {d}',
    'tra le nuvole {d}',
    'nell’aria limpida {d}',
  ],
  coast: ['lungo la costa {d}', 'davanti alla riva {d}', 'vicino agli scogli {d}', 'nel mare {d}'],
  garden: ['nei giardini {d}', 'tra i fiori {d}', 'nei prati {d}'],
  houses: ['tra le case {d}', 'nella piazza {d}', 'per le vie {d}'],
  bridge: ['sul ponte {d}', 'da una riva all’altra {d}'],
  tower: ['attorno alla torre {d}', 'ai piedi della torre {d}'],
  meadow: ['in un prato {d}', 'nel cuore {d}', 'in una radura {d}'],
};

// ---------- Wishes ----------

export type WishId =
  | 'seaTower'
  | 'bridge'
  | 'garden'
  | 'lantern'
  | 'fountain'
  | 'greenRoof'
  | 'mill'
  | 'bell'
  | 'traveler';

export interface WishDef {
  id: WishId;
  /** Ways an inhabitant may say it. */
  lines: string[];
  /** Diary line when granted. */
  granted: string;
  /** Seeds that must be known for the wish to make sense. */
  needs?: string[];
}

export const WISHES: WishDef[] = [
  {
    id: 'seaTower',
    lines: [
      'Vorrei vedere il mare da una torre',
      'Chissà come si vede l’orizzonte da una torre sul mare',
    ],
    granted: 'Una torre ora guarda il mare, e qualcuno ci sale ogni sera.',
  },
  {
    id: 'bridge',
    lines: [
      'Mi piacerebbe un ponte per attraversare l’acqua',
      'Un ponte! Così andrei dall’altra parte',
    ],
    granted: 'Il ponte è finito: il primo a passarci ha fatto una piccola danza.',
  },
  {
    id: 'garden',
    lines: ['Vorrei un giardino vicino a casa', 'Mi mancano i fiori sotto la finestra'],
    granted: 'Sotto una finestra ora ci sono i fiori, e il profumo arriva fino in piazza.',
  },
  {
    id: 'lantern',
    lines: [
      'Una lanterna per le sere lunghe, per favore',
      'La sera torno al buio: servirebbe una lanterna',
    ],
    granted: 'Una lanterna accesa accompagna ora chi torna tardi.',
  },
  {
    id: 'fountain',
    lines: [
      'Una fontana in piazza sarebbe un sogno',
      'Vorrei sentire l’acqua che scorre tra le case',
    ],
    granted: 'La fontana canta tra le case, e i bambini ci giocano tutto il giorno.',
  },
  {
    id: 'greenRoof',
    lines: ['Sogno un tetto coperto d’erba', 'Un tetto verde, dove i passeri possano fare il nido'],
    granted: 'Su un tetto è cresciuto un prato, e i passeri hanno già traslocato.',
  },
  {
    id: 'mill',
    lines: [
      'Con un mulino potremmo fare il pane',
      'Mi piacerebbe vedere le pale di un mulino girare',
    ],
    granted: 'Il mulino gira, e il villaggio profuma di pane.',
    needs: ['mill'],
  },
  {
    id: 'bell',
    lines: [
      'Vorrei sentire una campana la domenica',
      'Una campana che segni le ore, che bello sarebbe',
    ],
    granted: 'La campana suona le ore, e nessuno arriva più in ritardo.',
    needs: ['bell'],
  },
  {
    id: 'traveler',
    lines: [
      'Un viandante cerca un posto dove dormire',
      'È arrivato un viandante: avrebbe bisogno di una casa',
    ],
    granted: 'Il viandante ha trovato casa e ha deciso di restare.',
  },
];
