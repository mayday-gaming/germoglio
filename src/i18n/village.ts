import type { Species } from '../sim/animals';
import type { FolkId } from '../sim/folk';
import type { Good } from '../sim/items';
import type { ProjectId } from '../sim/projects';
import type { ShopId } from '../sim/shops';
import { lang } from './index';

type Two = { it: string; en: string };
const pick = (x: Two) => (lang === 'it' ? x.it : x.en);

const GOOD_NAMES: Record<Good, Two> = {
  bread: { it: 'Pane', en: 'Bread' },
  juice: { it: 'Succo d’uva', en: 'Grape juice' },
  honey: { it: 'Miele', en: 'Honey' },
  lantern: { it: 'Lanterna', en: 'Lantern' },
  tea: { it: 'Tisana', en: 'Herbal tea' },
};
export const goodName = (g: Good) => pick(GOOD_NAMES[g]);

const SHOP_TEXT: Record<ShopId, [Two, Two]> = {
  bakery: [
    { it: 'Forno', en: 'Bakery' },
    {
      it: 'Una casa grande con 2 campi di grano dorato vicini.',
      en: 'A big house with 2 golden wheat fields nearby.',
    },
  ],
  press: [
    { it: 'Torchio', en: 'Press' },
    {
      it: 'Una casa grande con una vite matura vicina.',
      en: 'A big house with a grown vine nearby.',
    },
  ],
  honey: [
    { it: 'Mieleria', en: 'Honey house' },
    { it: 'Una casa grande con un alveare vicino.', en: 'A big house with a beehive nearby.' },
  ],
  lanterns: [
    { it: 'Lanternaio', en: 'Lantern maker' },
    {
      it: 'Una casa grande con 2 zucche giganti vicine.',
      en: 'A big house with 2 giant pumpkins nearby.',
    },
  ],
  herbs: [
    { it: 'Erborista', en: 'Herbalist' },
    {
      it: 'Una casa grande con 2 aiuole in fiore vicine.',
      en: 'A big house with 2 flower beds nearby.',
    },
  ],
};
export const shopName = (s: ShopId) => pick(SHOP_TEXT[s][0]);
export const shopHow = (s: ShopId) => pick(SHOP_TEXT[s][1]);

const PROJECT_TEXT: Record<ProjectId, [Two, Two]> = {
  fountain: [
    { it: 'Fontana della piazza', en: 'Square fountain' },
    {
      it: 'Le case entro 4 caselle hanno acqua e quiete.',
      en: 'Houses within 4 tiles get water and calm.',
    },
  ],
  market: [
    { it: 'Mercato coperto', en: 'Covered market' },
    { it: 'Tutte le botteghe lavorano più in fretta.', en: 'Every shop works faster.' },
  ],
  belltower: [
    { it: 'Campanile', en: 'Bell tower' },
    {
      it: 'Un incarico in più, e quelli nuovi arrivano prima.',
      en: 'One more quest, and new ones come sooner.',
    },
  ],
  library: [
    { it: 'Biblioteca', en: 'Library' },
    {
      it: 'Ogni pagina nuova dell’erbario dà una stella.',
      en: 'Every new herbarium page gives a star.',
    },
  ],
  theatre: [
    { it: 'Teatro all’aperto', en: 'Open-air theatre' },
    {
      it: 'Le case entro 4 caselle sono sempre quiete.',
      en: 'Houses within 4 tiles are always calm.',
    },
  ],
  greatlight: [
    { it: 'Faro grande', en: 'Great lighthouse' },
    {
      it: 'Luce alle case vicine; le barche arrivano il doppio e offrono di più.',
      en: 'Light for nearby houses; boats come twice as often and offer more.',
    },
  ],
};
export const projectName = (p: ProjectId) => pick(PROJECT_TEXT[p][0]);
export const projectEffect = (p: ProjectId) => pick(PROJECT_TEXT[p][1]);

const FOLK_TEXT: Record<FolkId, { name: string; role: Two; arrive: Two; lines: Two[] }> = {
  nina: {
    name: 'Nina',
    role: { it: 'pittrice', en: 'painter' },
    arrive: {
      it: 'Arriva quando il villaggio è al livello 2.',
      en: 'Comes when the village reaches level 2.',
    },
    lines: [
      {
        it: '«Dipingo l’acqua. Mi serve un laghetto a due passi da casa.»',
        en: '“I paint water. I need a pond two steps from home.”',
      },
      {
        it: '«Ora mi mancano i colori: quattro aiuole in fiore intorno a me.»',
        en: '“Now I need colours: four flower beds around me.”',
      },
      {
        it: '«Vorrei dipingere le barche: costruisci un molo, ovunque.»',
        en: '“I would like to paint boats: build a pier, anywhere.”',
      },
    ],
  },
  bruno: {
    name: 'Bruno',
    role: { it: 'fornaio', en: 'baker' },
    arrive: { it: 'Arriva quando apre il primo forno.', en: 'Comes when the first bakery opens.' },
    lines: [
      {
        it: '«Più grano, più pane! Sei campi dorati vicino al mio forno.»',
        en: '“More wheat, more bread! Six golden fields near my oven.”',
      },
      {
        it: '«Portami cinque pagnotte per la festa del paese.»',
        en: '“Bring me five loaves for the village feast.”',
      },
      {
        it: '«Sogno un mercato coperto dove vendere il pane.»',
        en: '“I dream of a covered market to sell my bread.”',
      },
    ],
  },
  lia: {
    name: 'Nonna Lia',
    role: { it: 'nonna dell’orto', en: 'garden grandmother' },
    arrive: {
      it: 'Arriva al livello 3, quando conosci le zucche.',
      en: 'Comes at level 3, once you know pumpkins.',
    },
    lines: [
      {
        it: '«Un orto, caro: due zucche giganti accanto a casa.»',
        en: '“A garden, dear: two giant pumpkins by the house.”',
      },
      {
        it: '«E un albero proprio davanti alla porta, per l’ombra.»',
        en: '“And a tree right by the door, for the shade.”',
      },
      {
        it: '«Mi porti tre tisane? Le berremo insieme.»',
        en: '“Would you bring me three herbal teas? We will drink them together.”',
      },
    ],
  },
  teo: {
    name: 'Teo',
    role: { it: 'pescatore', en: 'fisherman' },
    arrive: {
      it: 'Arriva quando c’è un molo e conosci le canne.',
      en: 'Comes when there is a pier and you know reeds.',
    },
    lines: [
      {
        it: '«Le rane cantano negli stagni con le canne. Me ne fai uno?»',
        en: '“Frogs sing in reed ponds. Will you make me one?”',
      },
      {
        it: '«Due lanterne per pescare di notte, per favore.»',
        en: '“Two lanterns for night fishing, please.”',
      },
      {
        it: '«Un faro grande, perché le barche tornino sempre.»',
        en: '“A great lighthouse, so the boats always come home.”',
      },
    ],
  },
  elsa: {
    name: 'Elsa',
    role: { it: 'apicoltrice', en: 'beekeeper' },
    arrive: {
      it: 'Arriva al livello 3, quando conosci gli alveari.',
      en: 'Comes at level 3, once you know beehives.',
    },
    lines: [
      {
        it: '«Le mie api vogliono un alveare vicino a casa.»',
        en: '“My bees want a hive near home.”',
      },
      {
        it: '«Quattro vasetti di miele per l’inverno, se puoi.»',
        en: '“Four jars of honey for the winter, if you can.”',
      },
      {
        it: '«Ho sentito di un riccio tra fiori e muschio. Lo vorrei vedere.»',
        en: '“I heard of a hedgehog among flowers and moss. I would love to see it.”',
      },
    ],
  },
  martino: {
    name: 'Martino',
    role: { it: 'astronomo', en: 'astronomer' },
    arrive: {
      it: 'Arriva quando scopri l’osservatorio.',
      en: 'Comes when you find the observatory.',
    },
    lines: [
      {
        it: '«Un osservatorio a tre passi da casa, e le stelle sono mie.»',
        en: '“An observatory three steps from home, and the stars are mine.”',
      },
      {
        it: '«Di notte vorrei la compagnia di un gufo.»',
        en: '“At night I would like an owl for company.”',
      },
      {
        it: '«Una biblioteca per le mie mappe del cielo.»',
        en: '“A library for my maps of the sky.”',
      },
    ],
  },
};
export const folkName = (id: FolkId) => FOLK_TEXT[id].name;
export const folkRole = (id: FolkId) => pick(FOLK_TEXT[id].role);
export const folkArrive = (id: FolkId) => pick(FOLK_TEXT[id].arrive);
export const folkLine = (id: FolkId, chapter: number) =>
  FOLK_TEXT[id].lines[chapter] ? pick(FOLK_TEXT[id].lines[chapter]!) : '';

const ANIMAL_TEXT: Record<Species, [Two, Two]> = {
  frog: [
    { it: 'Rana', en: 'Frog' },
    { it: 'Uno stagno con le canne.', en: 'A reed pond.' },
  ],
  hedgehog: [
    { it: 'Riccio', en: 'Hedgehog' },
    { it: '3 aiuole e 3 muschi cresciuti.', en: '3 flower beds and 3 grown mosses.' },
  ],
  fox: [
    { it: 'Volpe', en: 'Fox' },
    { it: '4 campi di grano dorati.', en: '4 golden wheat fields.' },
  ],
  squirrel: [
    { it: 'Scoiattolo', en: 'Squirrel' },
    { it: '3 alberi e 2 abeti.', en: '3 trees and 2 firs.' },
  ],
  heron: [
    { it: 'Airone', en: 'Heron' },
    { it: '4 canneti in fiore.', en: '4 reed beds in bloom.' },
  ],
  owl: [
    { it: 'Gufo', en: 'Owl' },
    { it: '5 alberi grandi. Esce di notte.', en: '5 big trees. Comes out at night.' },
  ],
  fireflies: [
    { it: 'Lucciole', en: 'Fireflies' },
    { it: '3 cerchi di funghi. Di notte.', en: '3 fairy rings. At night.' },
  ],
  deer: [
    { it: 'Cervo', en: 'Deer' },
    { it: '4 abeti cresciuti.', en: '4 grown firs.' },
  ],
};
export const animalName = (s: Species) => pick(ANIMAL_TEXT[s][0]);
export const animalHow = (s: Species) => pick(ANIMAL_TEXT[s][1]);

/** Short UI words for the village sheet. */
export const vt = () =>
  lang === 'it'
    ? {
        village: 'Villaggio',
        projects: 'Progetti',
        shops: 'Botteghe',
        folk: 'Abitanti',
        animals: 'Animali',
        store: 'Dispensa',
        storeEmpty: 'Le botteghe non hanno ancora fatto niente.',
        shopsLead:
          'Una casa grande diventa bottega quando ha intorno il raccolto giusto. Ogni bottega fa una merce ogni poco: serve ai progetti, alle barche e agli abitanti.',
        open: (n: number) => (n === 1 ? '1 aperta' : `${n} aperte`),
        none: 'Nessuna ancora',
        projectsLead:
          'Grandi opere che il villaggio costruisce insieme. Scegli il posto, poi dona semi e merci: ogni fase alza l’edificio.',
        startAt: (lv: number) => `Dal livello ${lv} del villaggio`,
        choose: 'Scegli il posto',
        give: 'Dona',
        busy: 'Prima finisci il cantiere aperto',
        phase: (a: number, b: number) => `Fase ${a} di ${b}`,
        done: 'Costruito',
        folkLead:
          'Alcune persone vengono a vivere sull’isola. Ognuna ha una piccola storia in tre richieste.',
        resting: 'Sta pensando alla prossima richiesta…',
        storyDone: 'La sua storia è compiuta. Grazie!',
        deliver: 'Consegna',
        notYet: 'Non ancora arrivato',
        animalsLead:
          'Ogni animale arriva quando trova la sua casa. Una volta arrivato, ogni tanto lascia un dono.',
        here: 'È qui',
        coming: 'Sta arrivando…',
        away: 'Lontano: la sua casa non c’è più',
        paths: (u: number, b: number) => `Sentieri: ${u} di ${b} caselle`,
        pathsLead:
          'Traccia i sentieri con lo strumento sentiero. Le case lungo uno stesso sentiero condividono acqua, verde e luce che ci stanno accanto.',
        chooseSite: (name: string) => `Tocca un posto libero per «${name}»`,
        siteStarted: (name: string) => `Cantiere aperto: ${name}`,
        siteBad: 'Serve una casella di terra libera',
        gave: (n: number) => `Donati ${n}`,
        nothingToGive: 'Non hai ancora niente di quello che serve',
      }
    : {
        village: 'Village',
        projects: 'Projects',
        shops: 'Shops',
        folk: 'People',
        animals: 'Animals',
        store: 'Store',
        storeEmpty: 'The shops have not made anything yet.',
        shopsLead:
          'A big house becomes a shop when the right harvest grows around it. Each shop makes a good now and then: for projects, boats and people.',
        open: (n: number) => `${n} open`,
        none: 'None yet',
        projectsLead:
          'Great works the village builds together. Pick a spot, then give seeds and goods: each phase raises the building.',
        startAt: (lv: number) => `From village level ${lv}`,
        choose: 'Pick a spot',
        give: 'Give',
        busy: 'Finish the open building site first',
        phase: (a: number, b: number) => `Phase ${a} of ${b}`,
        done: 'Built',
        folkLead:
          'Some people come to live on the island. Each has a small story in three requests.',
        resting: 'Thinking about the next request…',
        storyDone: 'Their story is complete. Thank you!',
        deliver: 'Hand over',
        notYet: 'Not here yet',
        animalsLead:
          'Each animal comes when it finds its home. Once here, it now and then leaves a gift.',
        here: 'Here',
        coming: 'On its way…',
        away: 'Away: its home is gone',
        paths: (u: number, b: number) => `Paths: ${u} of ${b} tiles`,
        pathsLead:
          'Trace paths with the path tool. Houses along one path share the water, green and light beside it.',
        chooseSite: (name: string) => `Tap a free spot for “${name}”`,
        siteStarted: (name: string) => `Building site opened: ${name}`,
        siteBad: 'It needs a free land tile',
        gave: (n: number) => `Gave ${n}`,
        nothingToGive: 'You have nothing it needs yet',
      };
