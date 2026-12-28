import { lang } from '../i18n';

/**
 * The legend of house wishes, drawn exactly like the bubbles on the map:
 * white speech bubble, one symbol inside.
 */

const bubble = (inner: string) =>
  `<svg viewBox="0 0 40 36" aria-hidden="true"><path d="M8 3h24a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H18l-8 6 1-6H8a6 6 0 0 1-6-6V9a6 6 0 0 1 6-6z" fill="#fff" stroke="rgba(60,80,90,.25)"/>${inner}</svg>`;

const DROP = bubble(
  '<path d="M20 7c4 5 6 8 6 10.5a6 6 0 0 1-12 0C14 15 16 12 20 7z" fill="hsl(200,70%,55%)"/>',
);
const LEAF = bubble(
  '<ellipse cx="20" cy="15" rx="8" ry="4.2" transform="rotate(-35 20 15)" fill="hsl(110,50%,45%)"/><path d="M14 20l11-9" stroke="hsl(110,40%,30%)" stroke-width="1.3"/>',
);
const SUN = bubble(
  `<circle cx="20" cy="15" r="4.4" fill="hsl(44,95%,58%)"/>${[0, 1, 2, 3, 4, 5]
    .map((i) => {
      const a = (i / 6) * Math.PI * 2;
      return `<path d="M${(20 + Math.cos(a) * 6.5).toFixed(1)} ${(15 + Math.sin(a) * 6.5).toFixed(1)}L${(20 + Math.cos(a) * 8.6).toFixed(1)} ${(15 + Math.sin(a) * 8.6).toFixed(1)}" stroke="hsl(44,90%,50%)" stroke-width="1.6" stroke-linecap="round"/>`;
    })
    .join('')}`,
);
const THORNS = bubble(
  '<path d="M12 19q5-11 8-4t8-6" stroke="hsl(300,25%,34%)" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M15 14l-2-3M24 17l2 2" stroke="hsl(300,25%,34%)" stroke-width="1.6" stroke-linecap="round"/>',
);
const HEART = `<svg viewBox="0 0 40 36" aria-hidden="true"><path d="M20 30C8 22 5 16 8 11c2.6-4 8-4 12 1 4-5 9.4-5 12-1 3 5 0 11-12 19z" fill="hsl(350,75%,68%)"/></svg>`;
const DOTS = `<svg viewBox="0 0 40 36" aria-hidden="true">${[
  [9, 200],
  [17, 110],
  [25, 44],
  [33, 300],
]
  .map(
    ([x, h]) =>
      `<circle cx="${x}" cy="18" r="3.4" fill="hsl(${h},70%,55%)" stroke="#fff" stroke-width="1.4"/>`,
  )
  .join('')}</svg>`;
const DISTRICT = `<svg viewBox="0 0 40 36" aria-hidden="true"><rect x="3" y="10" width="34" height="16" rx="8" fill="#fffdf6" stroke="rgba(60,80,90,.2)"/><rect x="9" y="16" width="16" height="3" rx="1.5" fill="hsl(200,25%,30%)"/><text x="31" y="21.5" font-size="8" text-anchor="middle" fill="hsl(42,90%,45%)" font-weight="700">★3</text></svg>`;

type Text = { it: string; en: string };
const pick = (x: Text) => (lang === 'it' ? x.it : x.en);

const row = (icon: string, title: Text, text: Text) => ({
  icon,
  title: () => pick(title),
  text: () => pick(text),
});

export const NEED_LEGEND = [
  row(
    DROP,
    { it: 'Acqua vicina', en: 'Water nearby' },
    {
      it: 'Una fontana, un laghetto o un canale entro 3 caselle dalla casa. Si fanno con il seme d’acqua.',
      en: 'A fountain, pond or canal within 3 tiles of the house. Grow them from water seeds.',
    },
  ),
  row(
    LEAF,
    { it: 'Un po’ di verde', en: 'Some greenery' },
    {
      it: 'Muschio, un albero o un’aiuola cresciuti entro 2 caselle. Vale anche un tetto di muschio o una casa sull’albero.',
      en: 'Moss, a tree or a flower bed grown within 2 tiles. A moss roof or a treehouse also counts.',
    },
  ),
  row(
    SUN,
    { it: 'Una luce per la sera', en: 'A light for the evening' },
    {
      it: 'Solo le case grandi la chiedono, e solo di sera: una lanterna di cristallo, una torre-faro, un faro, una brace o una lucciolaia entro 3 caselle.',
      en: 'Only big houses ask, and only in the evening: a crystal lantern, beacon tower, lighthouse, ember or glowbloom within 3 tiles.',
    },
  ),
  row(
    THORNS,
    { it: 'Via i rovi', en: 'The brambles gone' },
    {
      it: 'Un rovo accanto alla casa la disturba. Toglilo con la pala.',
      en: 'A bramble next to the house bothers it. Dig it up with the shovel.',
    },
  ),
  row(
    HEART,
    { it: 'Casa felice', en: 'Happy house' },
    {
      it: 'Ha tutto quello che vuole: ogni tanto le esce un cuore, fa polline più spesso e aiuta il quartiere a salire di livello.',
      en: 'It has all it wants: now and then a heart floats up, it makes pollen more often and helps its district level up.',
    },
  ),
  row(
    DOTS,
    { it: 'Pallini da lontano', en: 'Dots from afar' },
    {
      it: 'Quando la vista è larga i fumetti diventano pallini dello stesso colore: blu acqua, verde, giallo luce, viola rovi. Avvicinati per vederli bene.',
      en: 'From a wide view the bubbles become dots of the same colour: blue water, green, yellow light, purple brambles. Zoom in to see them.',
    },
  ),
  row(
    DISTRICT,
    { it: 'Quartiere', en: 'District' },
    {
      it: 'Tre o più case vicine formano un quartiere con un nome. Il livello (fino a ★5) sale con la varietà di piante intorno e con le case felici. Ogni livello vale stelle.',
      en: 'Three or more houses close together form a named district. Its level (up to ★5) grows with the variety of plants around and with happy houses. Each level is worth stars.',
    },
  ),
];
