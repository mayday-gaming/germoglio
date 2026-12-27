import type { ChallengeGoal } from '../sim/challenge';
import type { Seasonal, SeasonalKind } from '../sim/seasons';
import { seedName } from './content';
import { lang } from './index';

const it = () => lang === 'it';

export function seasonalChip(a: Seasonal, lights: number): string {
  if (a.kind === 'drought')
    return it() ? 'Siccità · annaffia le piante' : 'Drought · water the plants';
  if (a.kind === 'storm')
    return a.phase === 'warn'
      ? it()
        ? 'Mareggiata in arrivo · proteggi la costa'
        : 'Storm surge coming · shelter the coast'
      : it()
        ? 'Mareggiata!'
        : 'Storm surge!';
  return a.ok
    ? it()
      ? 'Festa d’inverno · che luci!'
      : 'Winter festival · what lights!'
    : it()
      ? `Festa d’inverno · luci ${Math.min(lights, a.target)}/${a.target}`
      : `Winter festival · lights ${Math.min(lights, a.target)}/${a.target}`;
}

export function seasonalNews(
  kind: SeasonalKind,
  phase: 'warn' | 'start' | 'end',
  ok: boolean,
  stars: number,
  target = 0,
): [string, string] {
  const st = stars ? ` +${stars} ★` : '';
  if (kind === 'drought') {
    if (phase !== 'end')
      return it()
        ? [
            'Arriva la siccità',
            'Una giornata torrida: le piante hanno più sete. Annaffia e guarda le gocce vuote.',
          ]
        : [
            'A drought arrives',
            'A scorching day: plants are thirstier. Water them and watch for empty drops.',
          ];
    return ok
      ? it()
        ? ['La siccità è passata', `Nessuna pianta ha sofferto.${st}`]
        : ['The drought is over', `No plant suffered.${st}`]
      : it()
        ? ['La siccità è passata', `Le piante appassite si riprendono con un po’ d’acqua.${st}`]
        : ['The drought is over', `Wilted plants recover with a little water.${st}`];
  }
  if (kind === 'storm') {
    if (phase === 'warn')
      return it()
        ? [
            'Mareggiata in arrivo',
            'Domani il mare si alza. Le piante sulla riva restano al riparo se hanno vicino una torre di pietra o un grande albero.',
          ]
        : [
            'Storm surge coming',
            'Tomorrow the sea rises. Plants on the shore stay safe with a stone tower or a great tree nearby.',
          ];
    if (phase === 'start')
      return it()
        ? ['La mareggiata è qui', 'Le piante sulla riva senza riparo si fermano finché non passa.']
        : ['The storm surge is here', 'Unsheltered plants on the shore pause until it passes.'];
    return ok
      ? it()
        ? ['La costa ha retto', `Il mare non ha toccato nessuna pianta.${st}`]
        : ['The coast held', `The sea touched no plant.${st}`]
      : it()
        ? ['La mareggiata è passata', `Le piante bagnate dal mare riprendono a crescere.${st}`]
        : ['The storm surge has passed', `Plants touched by the sea grow again.${st}`];
  }
  if (phase !== 'end')
    return it()
      ? [
          'Festa d’inverno',
          `Accendi ${target} luci vicino alle case: lanterne di cristallo, torri-faro, lucciolaie o braci.`,
        ]
      : [
          'Winter festival',
          `Light ${target} lights near the houses: crystal lanterns, beacon towers, glowblooms or embers.`,
        ];
  return ok
    ? it()
      ? ['Che festa!', `Le luci brillano su tutto il villaggio. +3 ★, 2 vetri e una campana.`]
      : ['What a festival!', `Lights shine over the whole village. +3 ★, 2 crystals and a bell.`]
    : it()
      ? ['La festa finisce', 'Il prossimo inverno ci riproviamo, con qualche lanterna in più.']
      : ['The festival ends', 'Next winter we try again, with a few more lanterns.'];
}

export function challengeText(g: ChallengeGoal): string {
  switch (g.type) {
    case 'happy':
      return it() ? `Rendi felici ${g.count} case` : `Make ${g.count} houses happy`;
    case 'district':
      return it()
        ? `Porta un quartiere al livello ${g.level}`
        : `Bring a district to level ${g.level}`;
    case 'forms':
      return it()
        ? `Crea ${g.count} combinazioni diverse`
        : `Make ${g.count} different combinations`;
    case 'wonder':
      return g.id === 'crystal'
        ? it()
          ? 'Fai nascere il Giardino di cristallo'
          : 'Raise the Crystal Garden'
        : it()
          ? 'Fai nascere la Piazza in festa'
          : 'Raise the Festive Square';
    case 'vitality':
      return it() ? `Porta la vita dell’isola a ${g.target}` : `Bring island life to ${g.target}`;
    case 'grown':
      return it()
        ? `Fai crescere ${g.count} piante di ${seedName(g.kind).toLowerCase()}`
        : `Grow ${g.count} ${seedName(g.kind).toLowerCase()} plants`;
  }
}
