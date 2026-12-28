import { t, lang } from './i18n';
import { biomeName, formTitleFor, seedName } from './i18n/content';
import { WONDER_ICON } from './i18n/herb';
import { planExpedition } from './sim/expedition';
import { STAGES, UNLOCKS, type Stage } from './sim/journey';
import { objectiveText, stageLine, stageName } from './i18n/journey';
import { STACKS } from './sim/data/combos';
import { type SeedKind } from './sim/data/seeds';

import type { Sim } from './sim/sim';
import { HERB_PAGES } from './sim/wonders';
import type { GuideView } from './ui/hud';
import { FLAG, HERB, SEED_ICON, STAR, WISH } from './ui/icons';
import { BIOMES, SPECIAL_AT } from './world/biomes';

/** Builds the guide's data: the next expedition and everything that unlocks. */

const it = () => lang === 'it';
const BOAT = `<svg viewBox="0 0 32 32"><path d="M5 22h22l-3.5 5h-15z" fill="hsl(20,40%,42%)"/><path d="M15 4v17H7z" fill="hsl(200,60%,60%)"/><path d="M17 7v14h8z" fill="#fff" stroke="hsl(200,30%,60%)"/></svg>`;
const HOUSES = `<svg viewBox="0 0 32 32"><path d="M3 16l6-6 6 6v11H3z" fill="hsl(30,40%,78%)"/><path d="M2 16l7-7 7 7" fill="hsl(8,50%,52%)"/><path d="M15 18l7-7 7 7v9H15z" fill="hsl(30,40%,82%)"/><path d="M14 18l8-8 8 8" fill="hsl(210,25%,45%)"/></svg>`;
const SEASONS = `<svg viewBox="0 0 32 32"><circle cx="11" cy="12" r="5" fill="hsl(44,95%,60%)"/><path d="M14 20a6 6 0 0 1 11-3 4 4 0 0 1 1 8H15a4 4 0 0 1-1-5z" fill="hsl(210,20%,80%)"/><path d="M17 27l-1 3M21 27l-1 3M25 27l-1 3" stroke="hsl(200,60%,55%)" stroke-width="1.4" stroke-linecap="round"/></svg>`;

const list = (b: Partial<Record<SeedKind, number>>) =>
  Object.entries(b)
    .map(([k, n]) => `${n} ${seedName(k as SeedKind).toLowerCase()}`)
    .join(', ');

export function guideView(sim: Sim): GuideView {
  const plan = planExpedition(sim);
  const special = SPECIAL_AT.includes(plan.index);
  const reqs = plan.reqs.map((r) => {
    switch (r.id) {
      case 'life':
        return {
          label: t.reqLife,
          detail: `${r.have}/${r.need} · ${t.reqLifeHow}`,
          have: r.have,
          need: r.need,
          done: r.done,
        };
      case 'supplies':
        return {
          label: t.reqSupplies,
          detail: t.reqSuppliesHow(list(plan.supplies)),
          have: r.have,
          need: r.need,
          done: r.done,
        };
      case 'pier':
        return { label: t.reqPier, detail: t.reqPierHow, have: r.have, need: 1, done: r.done };
      case 'beacon':
        return { label: t.reqBeacon, detail: t.reqBeaconHow, have: r.have, need: 1, done: r.done };
      case 'stage':
        return {
          label: it() ? 'Il Cammino' : 'The journey',
          detail: it()
            ? `Arriva alla tappa ${r.need}: ${stageName(STAGES[r.need - 1]!.id)}`
            : `Reach stage ${r.need}: ${stageName(STAGES[r.need - 1]!.id)}`,
          have: r.have,
          need: r.need,
          done: r.done,
        };
    }
  });
  const found = [{ name: it() ? 'Isola di casa' : 'Home island', special: false }].concat(
    sim.reveals.map((r) => ({ name: biomeName(r.biome), special: !!BIOMES[r.biome].special })),
  );

  const lvl = sim.village.level;
  const has = (k: SeedKind) => sim.discovered.has(k);
  const seedRow = (k: SeedKind, how: string, done = has(k), progress?: string) => ({
    icon: SEED_ICON[k],
    name: seedName(k),
    how,
    done,
    progress,
  });
  const stTxt = (i: number) =>
    it()
      ? `Tappa ${i + 1} del Cammino: ${stageName(STAGES[i]!.id)}`
      : `Journey stage ${i + 1}: ${stageName(STAGES[i]!.id)}`;
  const stNow = () =>
    it()
      ? `ora sei alla tappa ${sim.journey.stage + 1}`
      : `you are at stage ${sim.journey.stage + 1}`;
  const now = (n: number) =>
    (it() ? `ora sei al livello ${lvl}` : `you are at level ${lvl}`) + (lvl >= n ? '' : ` / ${n}`);
  const piers = [...sim.plants.values()].some((p) => p.form === 'pier' && p.stage === 3);

  const j = sim.journey;
  const giftList = (st: Stage) => t.reward(`${st.stars} ★, ${list(st.gift)}`);
  const journey = {
    finished: j.finished,
    stages: STAGES.map((st, i) => {
      const state: 'done' | 'current' | 'locked' =
        i < j.stage ? 'done' : i === j.stage ? 'current' : 'locked';
      const prog = state === 'current' ? j.progress() : [];
      return {
        act: st.act,
        unlock: st.unlock ? seedName(st.unlock) : undefined,
        name: stageName(st.id),
        line: stageLine(st.id),
        state,
        reward: giftList(st),
        objectives:
          state === 'current'
            ? st.objectives.map((o, k) => ({
                text: objectiveText(o),
                have: prog[k]![0],
                need: prog[k]![1],
                done: prog[k]![0] >= prog[k]![1],
              }))
            : undefined,
      };
    }),
  };

  return {
    journey,
    lands: {
      title: t.gNext(plan.index + 1),
      lead: special ? `${t.gLead} ${t.gLeadSpecial}` : t.gLead,
      foot: t.gFoot,
      reqs,
      ready: plan.ready,
      none: plan.none,
      found,
    },
    unlocks: [
      {
        group: it() ? 'Semi' : 'Seeds',
        items: [
          ...(['stone', 'wood', 'moss', 'glass', 'water'] as SeedKind[]).map((k) =>
            seedRow(
              k,
              it() ? 'Nella bisaccia fin dall’inizio.' : 'In the pouch from the start.',
              true,
            ),
          ),
          ...UNLOCKS.filter((u) => u.kind !== 'observatory').map((u) =>
            seedRow(
              u.kind,
              stTxt(u.stage),
              sim.journey.stage > u.stage || has(u.kind),
              sim.journey.stage > u.stage || has(u.kind) ? undefined : stNow(),
            ),
          ),
          seedRow(
            'observatory',
            it()
              ? `${stTxt(UNLOCKS.find((u) => u.kind === 'observatory')!.stage)}. Poi, di rado, nel polline di una torre-faro di notte.`
              : `${stTxt(UNLOCKS.find((u) => u.kind === 'observatory')!.stage)}. Then, rarely, in the pollen of a beacon tower at night.`,
          ),
          seedRow(
            'bell',
            it()
              ? 'A volte nel polline di un arco: due torri di pietra vicine.'
              : 'Sometimes in the pollen of an arch: two stone towers side by side.',
          ),
          seedRow(
            'mill',
            it()
              ? 'A volte nel polline di una casa grande accanto a un giardino di muschio.'
              : 'Sometimes in the pollen of a big house next to a moss garden.',
          ),
          seedRow(
            'lighthouse',
            it()
              ? 'In dono dalla Scogliera, o nel polline di una torre-faro.'
              : 'A gift from the Cliffs, or in the pollen of a beacon tower.',
          ),
          seedRow(
            'ember',
            it()
              ? 'Isola speciale: il Vulcano tiepido. Anche dalle barche.'
              : 'Special island: the Warm volcano. Boats sometimes bring it too.',
          ),
          seedRow(
            'lumen',
            it()
              ? 'Isola speciale: l’Isola delle lucciole. Anche dalle barche.'
              : 'Special island: the Firefly isle. Boats sometimes bring it too.',
          ),
          seedRow(
            'mistbell',
            it()
              ? 'Isola speciale: l’Isola nella nebbia. Anche dalle barche.'
              : 'Special island: the Misty isle. Boats sometimes bring it too.',
          ),
        ],
      },
      {
        group: it() ? 'Combinazioni' : 'Combinations',
        items: STACKS.map((r) => ({
          icon: SEED_ICON[r.top],
          name: formTitleFor(r.form),
          how: it()
            ? `${seedName(r.top)} sopra ${seedName(r.base).toLowerCase()} adulto.`
            : `${seedName(r.top)} on a grown ${seedName(r.base).toLowerCase()}.`,
          done: sim.wonders.herb.has(`form:${r.form}`),
          progress:
            has(r.top) && has(r.base)
              ? undefined
              : it()
                ? 'Semi non ancora trovati'
                : 'Seeds not found yet',
        })),
      },
      {
        group: it() ? 'Cose da fare' : 'Things to do',
        items: [
          {
            icon: FLAG,
            name: it() ? 'Incarichi e stelle' : 'Quests and stars',
            how: it()
              ? 'Dalla bandierina: le stelle fanno salire di livello il villaggio.'
              : 'From the flag: stars level up the village.',
            done: true,
          },
          {
            icon: STAR,
            name: it() ? 'Sfida del giorno' : 'Daily challenge',
            how: it()
              ? 'Nel pannello degli incarichi: un’isoletta uguale per tutti.'
              : 'In the quests panel: a little island, the same for everyone.',
            done: true,
          },
          {
            icon: HOUSES,
            name: it() ? 'Quartieri' : 'Districts',
            how: it()
              ? 'Tre case vicine fanno un quartiere. Guarda la scheda Case.'
              : 'Three houses close together make a district. See the Houses tab.',
            done: sim.hood.districts.length > 0,
          },
          {
            icon: SEASONS,
            name: it() ? 'Eventi di stagione' : 'Seasonal events',
            how: it()
              ? 'Dal livello 2: siccità d’estate, mareggiata d’autunno, festa d’inverno.'
              : 'From level 2: summer drought, autumn storm surge, winter festival.',
            done: lvl >= 2,
            progress: lvl >= 2 ? undefined : now(2),
          },
          {
            icon: SEED_ICON.bramble,
            name: it() ? 'Rovi' : 'Brambles',
            how: it()
              ? 'Dal livello 3 spuntano ogni tanto: toglili con la pala.'
              : 'From level 3 they sprout now and then: dig them up.',
            done: lvl >= 3,
            progress: lvl >= 3 ? undefined : now(3),
          },
          {
            icon: BOAT,
            name: it() ? 'Barche e scambi' : 'Boats and trades',
            how: it()
              ? 'Costruisci un molo: legno su una casella di riva.'
              : 'Build a pier: wood on a shore tile.',
            done: piers,
          },
          {
            icon: WONDER_ICON.crystal,
            name: it() ? 'Meraviglie' : 'Wonders',
            how: it()
              ? 'Componi gli schemi descritti dagli indovinelli dell’erbario.'
              : 'Arrange the patterns from the herbarium riddles.',
            done: sim.wonders.found.size > 0,
            progress: `${sim.wonders.found.size}/5`,
          },
          {
            icon: HERB,
            name: it() ? 'Erbario' : 'Herbarium',
            how: it()
              ? 'Ogni pianta, forma e stagione nuova aggiunge una pagina.'
              : 'Every new plant, form and season adds a page.',
            done: sim.wonders.herb.size >= HERB_PAGES.length,
            progress: `${sim.wonders.herb.size}/${HERB_PAGES.length}`,
          },
          {
            icon: WISH,
            name: it() ? 'Terre nuove' : 'New lands',
            how: it() ? 'Spedizioni: guarda la scheda Terre.' : 'Expeditions: see the Lands tab.',
            done: false,
            progress: it()
              ? `${sim.reveals.length} terre scoperte`
              : `${sim.reveals.length} lands found`,
          },
        ],
      },
    ],
  };
}
