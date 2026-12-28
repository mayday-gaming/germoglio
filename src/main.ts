import { isWater } from './world/island';
import { AudioEngine } from './audio/engine';
import { startLoop } from './core/loop';
import { randomSeedCode } from './core/rng';
import { lang, t } from './i18n';
import { attachInput } from './input/input';
import { Renderer, type Picked, type Tone } from './render/renderer';
import {
  pageHint,
  pageName,
  WONDER_ICON,
  wonderEffect,
  wonderFound,
  wonderName,
  wonderRiddle,
} from './i18n/herb';
import { districtName, hoodText } from './i18n/hood';
import { guideView } from './guide';
import { objectiveText, stageName } from './i18n/journey';
import { MOMENT_ICON } from './ui/moments';
import { SPECIES_ORDER } from './sim/animals';
import { FOLK, type FolkId } from './sim/folk';
import { bagEntries, countOf, GOODS, isGood, type Bag, type Item } from './sim/items';
import { PROJECTS, type ProjectId } from './sim/projects';
import { GOODS_CAP, SHOPS } from './sim/shops';
import {
  animalHow,
  animalName,
  folkArrive,
  folkLine,
  folkName,
  folkRole,
  goodName,
  projectEffect,
  projectName,
  shopHow,
  shopName,
  vt,
} from './i18n/village';
import { ANIMAL_ICON, GOOD_ICON } from './ui/icons';
import { portrait, type Need as TownNeed, type TownView } from './ui/villagesheet';
import { SEED_ICON } from './ui/icons';
import { herbThumb } from './render/thumbs';
import { challengeText, seasonalChip, seasonalNews } from './i18n/seasonal';
import { challengeProgress, startChallenge, todaysChallenge } from './sim/challenge';
import { HERB_PAGES, WONDER_ORDER } from './sim/wonders';
import { NEED_ORDER } from './sim/neighbourhood';
import { forgetWorld, lastSeed, loadFlag, loadWorld, saveFlag, saveWorld } from './save/storage';
import { loadSettings, saveSettings } from './settings';
import { offerFile } from './ui/files';
import type { SimSave } from './sim/sim';
import { tickFor } from './sim/clock';
import { MAX_STAGE, SEEDS, type SeedKind } from './sim/data/seeds';
import { KIND_BY_ID } from './sim/events/data';
import { Sim, type PlantResult } from './sim/sim';
import { biomeName, eventTitle, plantTitle, seedName, wishLine } from './i18n/content';
import { achievementText, levelTitle, questText } from './i18n/quests';
import { ACHIEVEMENTS, starsForLevel } from './sim/village/data';
import type { HerbView, TradeView, VillageView } from './ui/hud';
import { createHud, type Inspect } from './ui/hud';
import { CHUNK, createWorld, HOME } from './world/world';
import { isoX, isoY } from './render/iso';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new Renderer(canvas);
renderer.labelOf = (d) => districtName(d.name);

const params = new URLSearchParams(location.search);
let settings = loadSettings();
const applyMotion = () => {
  const reduced =
    settings.reducedMotion ??
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ??
    false;
  renderer.motion = reduced ? 0.35 : 1;
};
applyMotion();
renderer.setQuality(settings.quality);
document.body.classList.toggle('lite', settings.quality === 'light');
renderer.showFps = params.has('debug');
/** Debug only: `?speed=10` makes everything grow ten times faster. */
const speed = Math.max(0.1, Math.min(50, Number(params.get('speed')) || 1));

let sim!: Sim;
let inspected: Picked | null = null;

const audio = new AudioEngine();
// Browsers only allow sound after a gesture: unlock on the first touch or click.
const unlockAudio = () => {
  audio.unlock();
  if (audio.running) {
    window.removeEventListener('pointerdown', unlockAudio, true);
    window.removeEventListener('keydown', unlockAudio, true);
  }
};
window.addEventListener('pointerdown', unlockAudio, true);
window.addEventListener('keydown', unlockAudio, true);

let shootPending = false;
const hud = createHud(document.getElementById('hud')!, {
  settings,
  onSettings: (p) => {
    settings = { ...settings, ...p };
    saveSettings(settings);
    if (p.lang) {
      persist();
      location.reload();
      return;
    }
    if (p.quality) {
      renderer.setQuality(p.quality);
      document.body.classList.toggle('lite', p.quality === 'light');
    }
    if (p.reducedMotion !== undefined) applyMotion();
    if (p.autoCollect !== undefined) sim.autoCollect = p.autoCollect;
  },
  onExport: () => {
    const save = sim.save();
    void offerFile(`germoglio-${save.seedCode}.json`, JSON.stringify(save), 'application/json');
  },
  onImport: (file) => {
    void file.text().then((text) => {
      try {
        const save = JSON.parse(text) as SimSave;
        if (!save || typeof save.seedCode !== 'string' || ![1, 2, 3].includes(save.v))
          throw new Error('bad');
        // An imported world starts fresh from the moment it was exported.
        delete save.savedAt;
        persist();
        saveWorld(save);
        loadIsland(save.seedCode);
        hud.toast(t.imported(save.seedCode));
      } catch {
        hud.toast(t.badImport);
      }
    });
  },
  onRestart: () => {
    if (sim.challenge) {
      startDaily();
      return;
    }
    forgetWorld(sim.island.seedCode);
    loadIsland(sim.island.seedCode, true, true);
    hud.dismissHint();
    hud.playIntro(() => undefined);
  },
  onDaily: () => startDaily(),
  onLeaveDaily: () => leaveDaily(),
  audio: audio.settings,
  onWish: (w) => {
    renderer.glideTo(w.gx, w.gy);
    hud.toast(`«${wishLine(w.wish, w.line)}»`);
  },
  onVillageOpen: () => refreshTown(),
  onStartProject: (id) => hud.armSite(id, vt().chooseSite(projectName(id as ProjectId))),
  onDonate: () => {
    const n = sim.projects.donate();
    hud.toast(n ? vt().gave(n) : vt().nothingToGive);
    if (n) {
      audio.collected();
      hud.setPouch(sim.pouch);
    }
    refreshTown();
  },
  onDeliver: (id) => {
    if (sim.folk.give(id as FolkId)) {
      hud.setPouch(sim.pouch);
      refreshTown();
    }
  },
  onIntroOpen: () => undefined,
  onIntroEnter: () => {
    audio.unlock();
    audio.introSwell();
    // Start high above the island and fly down slowly.
    const cam = renderer.camera;
    cam.zoomEase = 0.9;
    cam.glideEase = 0.45;
    const c = HOME * CHUNK + CHUNK / 2;
    cam.jumpTo(isoX(c, c), isoY(c, c, 1));
    cam.setZoomAt(0.42, cam.viewW / 2, cam.viewH / 2);
    cam.jumpTo(isoX(c, c), isoY(c, c, 1));
  },
  onIntroBeat: (i) => {
    audio.introBeat(i);
    const shot = INTRO_FLIGHT[i] ?? INTRO_FLIGHT[0]!;
    const c = HOME * CHUNK + CHUNK / 2;
    renderer.camera.glideTo(isoX(c + shot[0], c + shot[1]), isoY(c + shot[0], c + shot[1], 1));
    renderer.camera.zoomFree(shot[2]);
  },
  onIntroEnd: () => {
    const cam = renderer.camera;
    const c = HOME * CHUNK + CHUNK / 2;
    cam.glideTo(isoX(c, c), isoY(c, c, 1));
    cam.zoomFree(1.1);
    // Back to the usual quick camera once it has landed.
    window.setTimeout(() => {
      cam.zoomEase = 10;
      cam.glideEase = 1.2;
    }, 2600);
  },
  onPlan: (on) => {
    renderer.plan = on;
  },
  onRotate: (dir) => renderer.rotate(dir),
  onPhotoMode: (on) => {
    renderer.photo = on;
    if (on) hud.hideInspect();
  },
  onHerbOpen: () => hud.setHerbarium(herbView()),
  onGuideOpen: () => hud.setGuide(guideView(sim)),
  onExplore: () => {
    if (sim.explore()) {
      hud.toast(t.sailed);
      hud.setPouch(sim.pouch);
    }
  },
  onLand: () => hud.openGuide('lands'),
  onBoat: () => {
    const v = tradeView();
    if (v) hud.showTrade(v);
  },
  onTrade: (i) => {
    if (sim.harbor.trade(i)) {
      hud.setPouch(sim.pouch);
      hud.updateTrade(tradeView());
      audio.discovered();
      navigator.vibrate?.(12);
    }
  },
  onReroll: (id) => {
    if (!sim.village.reroll(id)) hud.toast(t.rerollUsed);
    hud.setVillage(villageView());
  },
  onShoot: () => {
    shootPending = true;
  },
  onAudioChange: (s) => audio.setSettings(s),
  onNewIsland: () => {
    if (sim.challenge) {
      leaveDaily();
      return;
    }
    saveWorld(sim.save());
    loadIsland(randomSeedCode());
  },
  hasProgress: () => sim.plants.size > 0,
  onToolChange: (tool) => {
    audio.tick();
    renderer.showMoisture = tool?.type === 'water';
    renderer.hover(null);
  },
});

function loadIsland(code: string, instant = false, fresh = false) {
  const next = new Sim(createWorld(code));
  const saved = fresh ? null : loadWorld(code);
  let away: string[] | null = null;
  if (saved && next.load(saved)) away = growWhileAway(next, saved.savedAt);
  homeCode = code;
  showWorld(next, code, instant, away);
  try {
    const url = new URL(location.href);
    url.searchParams.set('seed', code);
    history.replaceState(null, '', url);
  } catch {
    // Some embedded contexts don't allow history changes; the seed is still shown.
  }
}

let homeCode = '';
const dailyBest = (date: string) => {
  try {
    const v = localStorage.getItem(`germoglio:daily:${date}`);
    return v === null ? null : Number(v);
  } catch {
    return null;
  }
};

/** Leave home for today's challenge island (home is saved first). */
function startDaily() {
  if (!sim.challenge) saveWorld(sim.save());
  const c = todaysChallenge();
  const next = new Sim(createWorld(c.code));
  startChallenge(next, c);
  showWorld(next, c.code, false, [t.dailyWelcome, challengeText(c.goal)], t.dailyTitle);
}

function leaveDaily() {
  loadIsland(homeCode || lastSeed() || randomSeedCode());
}

function showWorld(
  next: Sim,
  code: string,
  instant: boolean,
  away: string[] | null,
  title?: string,
) {
  renderer.setWorld(next, instant, () => {
    sim = next;
    sim.autoCollect = settings.autoCollect;
    hud.setPouch(sim.pouch);
    hud.setDiscovered(sim.discovered);
    hud.setWishes(sim.director.wishes);
    hud.hideInspect();
    if (away) hud.welcome(away, title);
    inspected = null;
  });
  next.autoCollect = settings.autoCollect;
  if (instant) sim = next;
  hud.setSeed(code);
}

const returning = !!lastSeed();
loadIsland(params.get('seed')?.toUpperCase() || lastSeed() || randomSeedCode(), true);
// Only a first visit gets the big title; returning players go straight to their island.
if (returning) hud.dismissHint();
// A brand-new player gets the short animated introduction first.
else
  window.setTimeout(() => {
    hud.dismissHint();
    hud.playIntro(() => undefined);
  }, 250);
// Debug only: `?day=13&hour=21` jumps the clock (day 1-4 spring, 5-8 summer, 9-12 autumn, 13-16 winter).
if (params.has('day') || params.has('hour')) {
  sim.tick = tickFor(Number(params.get('day')) || 1, (Number(params.get('hour')) || 9) / 24);
  sim.step(0.05);
}
// Debug only: `?event=whale` starts that event right away.
if (params.has('event') && sim.director.force(params.get('event')!)) {
  const ev = sim.director.active[sim.director.active.length - 1]!;
  renderer.glideTo(ev.gx, ev.gy);
}
renderer.showMoisture = hud.tool()?.type === 'water';

/**
 * The island keeps growing while you are away: an hour away is a few
 * minutes of island life, up to half an hour (8 hours away).
 */
function growWhileAway(s: Sim, savedAt: number | undefined): string[] | null {
  if (!savedAt) return null;
  const away = (Date.now() - savedAt) / 1000;
  if (away < 90) return null;
  const seconds = Math.min(1800, Math.min(away, 8 * 3600) / 16);
  const before = new Map([...s.plants].map(([k, p]) => [k, p.stage]));
  const day = s.clock.day;
  const lands = s.island.revealed.size;
  const pages = s.director.diary.length;
  s.fastForward(seconds);
  s.drainEvents();
  let grew = 0;
  let matured = 0;
  for (const [k, p] of s.plants) {
    const was = before.get(k);
    if (was === undefined || p.stage > was) grew++;
    if (p.stage === MAX_STAGE && (was ?? 0) < MAX_STAGE) matured++;
  }
  const lines: string[] = [];
  if (s.clock.day > day) lines.push(t.away.days(s.clock.day - day));
  if (grew) lines.push(t.away.grew(grew));
  if (matured) lines.push(t.away.matured(matured));
  if (s.island.revealed.size > lands) lines.push(t.away.lands(s.island.revealed.size - lands));
  if (s.pollen.size) lines.push(t.away.pollen(s.pollen.size));
  if (s.director.diary.length > pages) lines.push(t.away.pages(s.director.diary.length - pages));
  return lines.length ? lines : [t.away.quiet];
}

/** What the quests panel shows. */
const boatName = (n: number) => t.boatNames[n % t.boatNames.length]!;

/** Icon and name of a seed or a good. */
const itemIcon = (k: Item) => (isGood(k) ? GOOD_ICON[k] : SEED_ICON[k]);
const itemName = (k: Item) => (isGood(k) ? goodName(k) : seedName(k));

/** The intro's flight: grid offsets from the home island's centre and a zoom for each shot. */
const INTRO_FLIGHT: [number, number, number][] = [
  [0, 0, 0.62],
  [-5, 4, 1.05],
  [5, 3, 1.35],
  [4, -5, 1.15],
  [-4, -4, 1.45],
  [0, 1, 0.85],
];

function townView(): TownView {
  const s = sim;
  const building = s.projects.building();
  const needsOf = (bag: Bag, given: Bag): TownNeed[] =>
    bagEntries(bag).map(([k, n]) => ({
      icon: itemIcon(k),
      name: itemName(k),
      have: (given[k] ?? 0) + countOf(s.pouch, s.shops.goods, k),
      need: n,
    }));
  return {
    goods: GOODS.map((g) => ({
      icon: GOOD_ICON[g],
      name: goodName(g),
      n: s.shops.goods[g],
      cap: GOODS_CAP,
    })),
    projects: PROJECTS.map((d) => {
      const site = s.projects.siteOf(d.id);
      const phases = d.phases.length;
      const state = site
        ? site.phase >= phases
          ? 'done'
          : 'building'
        : s.village.level < d.level
          ? 'locked'
          : building
            ? 'busy'
            : 'open';
      const needs = site && state === 'building' ? needsOf(d.phases[site.phase]!, site.given) : [];
      return {
        id: d.id,
        name: projectName(d.id),
        effect: projectEffect(d.id),
        state,
        level: d.level,
        phase: site?.phase ?? 0,
        phases,
        needs,
        canGive:
          !!site &&
          state === 'building' &&
          bagEntries(s.projects.missing(site)).some(
            ([k]) => countOf(s.pouch, s.shops.goods, k) > 0,
          ),
        stars: d.stars,
      };
    }),
    shops: SHOPS.map((d) => ({
      name: shopName(d.id),
      icon: GOOD_ICON[d.good],
      good: goodName(d.good),
      how: shopHow(d.id),
      open: [...s.shops.shops.values()].filter((x) => x.id === d.id).length,
    })),
    folk: FOLK.map((f) => {
      const r = s.folk.residents.get(f.id);
      if (!r)
        return {
          id: f.id,
          name: folkName(f.id),
          role: folkRole(f.id),
          hue: f.hue,
          state: 'away' as const,
          arrive: folkArrive(f.id),
          line: '',
          chapter: 0,
          chapters: f.chapters.length,
          deliver: false,
          canDeliver: false,
        };
      const ch = s.folk.current(r);
      const done = s.folk.finished(r);
      const [have, need] = ch ? s.folk.progress(r, ch.ask) : [0, 0];
      const ask = ch?.ask;
      return {
        id: f.id,
        name: folkName(f.id),
        role: folkRole(f.id),
        hue: f.hue,
        state: done ? ('done' as const) : ch ? ('asking' as const) : ('resting' as const),
        arrive: '',
        line: ch ? folkLine(f.id, r.chapter) : '',
        chapter: r.chapter,
        chapters: f.chapters.length,
        need: ch
          ? {
              icon: ask?.type === 'give' ? itemIcon(ask.item) : '',
              name: '',
              have,
              need,
            }
          : undefined,
        deliver: ask?.type === 'give',
        canDeliver: ask?.type === 'give' && have >= need,
      };
    }),
    animals: SPECIES_ORDER.map((sp) => {
      const here = s.animals.animals.has(sp);
      const state = here
        ? s.animals.present(sp)
          ? ('here' as const)
          : ('away' as const)
        : s.animals.ready(sp)
          ? ('coming' as const)
          : ('unknown' as const);
      return { name: animalName(sp), icon: ANIMAL_ICON[sp], how: animalHow(sp), state };
    }),
    paths: { used: s.paths.tiles.size, budget: s.paths.budget() },
  };
}

/** "2 pietra, 1 vetro" for a bag of seeds and goods. */
function bagLine(b: Bag) {
  return bagEntries(b)
    .map(([k, n]) => `${n} ${itemName(k).toLowerCase()}`)
    .join(', ');
}

function refreshTown() {
  const v = townView();
  const badge =
    v.folk.filter((f) => f.state === 'asking').length +
    (v.projects.some((p) => p.state === 'building' && p.canGive) ? 1 : 0);
  hud.setTown(v, badge);
}

function tradeView(): TradeView | null {
  const v = sim.harbor.visit;
  if (!v || sim.tick >= v.leave) return null;
  const mins = Math.max(1, Math.ceil((v.leave - sim.tick) / 20 / 60));
  const list = (b: Partial<Record<SeedKind, number>>) => Object.entries(b) as [SeedKind, number][];
  return {
    name: boatName(v.boat),
    sub: v.traded ? t.boatDone : t.boatSub(mins),
    traded: v.traded,
    offers: v.offers.map((o) => ({
      give: list(o.give),
      get: list(o.get),
      can: sim.harbor.canAfford(o),
    })),
  };
}
let boatLabel: string | null = null;

function herbView(): HerbView {
  const w = sim.wonders;
  return {
    pages: HERB_PAGES.filter((id) => !id.startsWith('wonder:')).map((id) => {
      const seen = w.herb.has(id);
      return { id, name: pageName(id), hint: pageHint(id), seen, img: herbThumb(id, seen) };
    }),
    wonders: WONDER_ORDER.map((id) => ({
      id,
      name: wonderName(id),
      riddle: wonderRiddle(id),
      effect: wonderEffect(id),
      icon: WONDER_ICON[id],
      seen: w.found.has(id),
      active: w.list.some((x) => x.id === id),
    })),
  };
}
let herbStamp = '';

function villageView(): VillageView {
  const v = sim.village;
  return {
    level: v.level,
    title: levelTitle(v.level),
    stars: v.stars,
    need: starsForLevel(v.level),
    canReroll: v.canReroll(),
    quests: v.quests.map((q) => {
      const [done, need] = v.progress(q);
      return {
        id: q.id,
        text: questText(q.goal),
        done,
        need,
        stars: q.stars,
        reward: Object.entries(q.reward) as [keyof typeof SEEDS, number][],
        minsLeft:
          q.deadline !== undefined
            ? Math.max(0, Math.floor((q.deadline - sim.tick) / 20 / 60))
            : undefined,
      };
    }),
    achievements: ACHIEVEMENTS.map((a) => {
      const [name, desc] = achievementText(a.id);
      return { id: a.id, name: name!, desc: desc!, stars: a.stars, done: v.achieved.has(a.id) };
    }),
  };
}

let lastWiltHint = -1e9;
let frostHintYear = -1;

function inspectInfo(p: Picked): Inspect | null {
  const plant = sim.plants.get(sim.idx(p.gx, p.gy));
  if (!plant) return null;
  const def = SEEDS[plant.kind];
  const factor = sim.thirstFactor(plant);
  const status =
    plant.stage >= MAX_STAGE
      ? t.mature
      : factor < 0.55
        ? t.thirsty
        : factor > 0.9
          ? t.thriving
          : t.growing;
  const sub = [seedName(plant.kind)];
  if (plant.base) sub.push(t.on(seedName(plant.base)));
  if (plant.gen > 0 && plant.kind !== 'bramble') sub.push(t.selfSown);
  const pollen = sim.pollen.has(sim.idx(p.gx, p.gy));
  const house = sim.hood.houses.get(sim.idx(p.gx, p.gy));
  const district =
    house?.district !== undefined
      ? sim.hood.districts.find((d) => d.id === house.district)
      : undefined;
  if (district) sub.push(hoodText.district(districtName(district.name), district.level));
  return {
    title: plantTitle(plant),
    subtitle: sub.join(' · '),
    stage: plant.stage,
    moisture: sim.moisture[sim.idx(p.gx, p.gy)]!,
    status: plant.wilted
      ? t.wiltedStatus
      : plant.frozen
        ? t.frozenStatus
        : house && !pollen
          ? house.happy
            ? hoodText.happy()
            : hoodText.wants(NEED_ORDER.filter((n) => house.missing.includes(n)))
          : pollen
            ? t.hasPollen
            : status,
    hue: def.hue,
  };
}

const anchorOf = (p: Picked) => {
  const c = renderer.tileCenter(p);
  return renderer.worldToScreen(c.x, c.y);
};

const plantMessage = (r: PlantResult, seedName: string) =>
  r === 'empty'
    ? t.pouchEmpty
    : r === 'soil'
      ? t.wrongSoil(seedName)
      : r === 'water'
        ? t.onWater
        : '';

/** Collect a pollen bubble near the touch, if any: the seed flies into the pouch. */
function tryCollect(sx: number, sy: number) {
  const hit = renderer.pickPollen(sx, sy);
  if (!hit) return false;
  const from = renderer.pollenScreen(hit) ?? { x: sx, y: sy };
  const honey = sim.nearHive(hit.gx, hit.gy);
  const kind = sim.collect(hit.gx, hit.gy);
  if (!kind) return false;
  hud.setDiscovered(sim.discovered, true);
  requestAnimationFrame(() => hud.flyReward(from, kind, honey ? 2 : 1, { ...sim.pouch }));
  navigator.vibrate?.(12);
  return true;
}

function toneFor(p: Picked): Tone {
  const tool = hud.tool();
  if (!tool) return 'neutral';
  if (tool.type === 'water') return 'ok';
  if (tool.type === 'dig')
    return sim.plants.has(sim.idx(p.gx, p.gy)) || sim.paths.has(p.gx, p.gy) ? 'ok' : 'neutral';
  if (tool.type === 'path') {
    const r = sim.paths.canLay(p.gx, p.gy);
    return r === 'ok' ? 'ok' : r === 'already' ? 'neutral' : 'bad';
  }
  if (tool.type === 'site') {
    const free =
      !isWater(sim.tileKind(p.gx, p.gy)) &&
      !sim.plantAt(p.gx, p.gy) &&
      !sim.paths.has(p.gx, p.gy) &&
      !sim.projects.siteAt(p.gx, p.gy);
    return free ? 'ok' : 'bad';
  }
  const r = sim.canPlant(p.gx, p.gy, tool.kind);
  if (r === 'ok' || r === 'stack') return 'ok';
  if (r === 'occupied') return 'neutral';
  return 'bad';
}

function showInspectAt(p: Picked) {
  const info = inspectInfo(p);
  if (info) {
    inspected = p;
    hud.showInspect(info, anchorOf(p));
  } else hud.hideInspect();
}

/**
 * Use the current tool on a tile. In a painted stroke the feedback is
 * lighter: no inspect cards, and each message at most once per stroke.
 */
function act(p: Picked, stroke: Set<string> | null) {
  const tool = hud.tool();
  const occupied = sim.plants.has(sim.idx(p.gx, p.gy));
  const say = (msg: string) => {
    if (!msg) return;
    if (stroke) {
      if (stroke.has(msg)) return;
      stroke.add(msg);
    }
    hud.toast(msg);
  };

  if (tool?.type === 'water') {
    sim.water(p.gx, p.gy);
    renderer.tap(p, 'ok', 200);
    navigator.vibrate?.(6);
    return;
  }
  if (tool?.type === 'path') {
    const r = sim.paths.canLay(p.gx, p.gy);
    if (r === 'already' && !stroke) {
      sim.paths.lift(p.gx, p.gy);
      renderer.tap(p, 'neutral');
      return;
    }
    if (r === 'ok') {
      sim.paths.lay(p.gx, p.gy);
      renderer.tap(p, 'ok', 36);
      navigator.vibrate?.(4);
    } else if (r !== 'already') {
      renderer.tap(p, 'bad');
      say(r === 'full' ? t.pathFull : r === 'water' ? t.pathWater : t.pathOccupied);
    }
    return;
  }
  if (tool?.type === 'site') {
    const id = tool.id as ProjectId;
    const r = sim.projects.start(id, p.gx, p.gy);
    if (r === 'ok') {
      renderer.tap(p, 'ok', 44);
      audio.fanfare();
      hud.selectTool('none');
      hud.toast(vt().siteStarted(projectName(id)));
      refreshTown();
      setTimeout(() => hud.openTown('projects'), 900);
    } else {
      renderer.tap(p, 'bad');
      say(vt().siteBad);
    }
    return;
  }
  if (tool?.type === 'dig') {
    const plant = sim.plantAt(p.gx, p.gy);
    if (!plant && sim.paths.has(p.gx, p.gy)) {
      sim.paths.lift(p.gx, p.gy);
      renderer.tap(p, 'ok', 28);
      audio.dug();
      return;
    }
    if (!plant) {
      if (!stroke) {
        renderer.tap(p, 'neutral');
        say(t.nothingToDig);
      }
      return;
    }
    hud.hideInspect();
    const { refund, kind } = sim.dig(p.gx, p.gy)!;
    renderer.tap(p, 'ok', 28);
    audio.dug();
    navigator.vibrate?.(10);
    if (refund) {
      const at = anchorOf(p);
      requestAnimationFrame(() =>
        hud.flyReward({ x: at.x, y: at.y - 20 }, kind, refund, { ...sim.pouch }),
      );
    } else if (plant.kind !== 'bramble') say(t.dugNothing);
    return;
  }
  const result = tool?.type === 'seed' ? sim.canPlant(p.gx, p.gy, tool.kind) : 'occupied';
  if (occupied && result === 'notReady') {
    const base = sim.plantAt(p.gx, p.gy)!;
    say(t.notReady(seedName(base.kind)));
  }
  if (!tool || tool.type !== 'seed' || (occupied && result !== 'stack')) {
    if (stroke) return;
    renderer.tap(p, 'neutral');
    renderer.poke(p);
    showInspectAt(p);
    return;
  }
  hud.hideInspect();
  const r = sim.plant(p.gx, p.gy, tool.kind);
  if (r === 'ok') {
    renderer.tap(p, 'ok', SEEDS[tool.kind].hue);
    hud.setPouch(sim.pouch);
    navigator.vibrate?.(10);
  } else {
    renderer.tap(p, 'bad');
    if (!stroke || !stroke.has(r)) audio.denied();
    stroke?.add(r);
    say(plantMessage(r, seedName(tool.kind)));
    if (!stroke) navigator.vibrate?.([8, 40, 8]);
  }
}

// A painted stroke: every tile the finger crosses gets the tool once.
let stroke: { done: Set<number>; said: Set<string>; last: { x: number; y: number } } | null = null;
let paintHinted = loadFlag('paintHint');

function paintAt(sx: number, sy: number) {
  if (!stroke) return;
  // Sample along the drag so fast strokes don't skip tiles.
  const { x, y } = stroke.last;
  const steps = Math.max(1, Math.ceil(Math.hypot(sx - x, sy - y) / 8));
  for (let i = 1; i <= steps; i++) {
    const p = renderer.pick(x + ((sx - x) * i) / steps, y + ((sy - y) * i) / steps);
    if (!p) continue;
    const k = sim.idx(p.gx, p.gy);
    if (stroke.done.has(k)) continue;
    stroke.done.add(k);
    act(p, stroke.said);
  }
  stroke.last = { x: sx, y: sy };
  const p = renderer.pick(sx, sy);
  renderer.hover(p, p ? toneFor(p) : 'neutral');
}

attachInput(canvas, renderer.camera, {
  onTap: (sx, sy) => {
    if (renderer.tapMarker(sx, sy)) return;
    if (renderer.pickBoat(sx, sy)) {
      const v = tradeView();
      if (v) {
        hud.showTrade(v);
        return;
      }
    }
    const wisher = renderer.pickWisher(sx, sy);
    if (wisher) {
      hud.toast(`«${wishLine(wisher.wish, wisher.line)}»`);
      return;
    }
    if (tryCollect(sx, sy)) return;
    const p = renderer.pick(sx, sy);
    if (!p) {
      hud.hideInspect();
      return;
    }
    act(p, null);
    if (!paintHinted && hud.tool() && sim.stats.planted >= 6) {
      paintHinted = true;
      saveFlag('paintHint');
      setTimeout(() => hud.caption(t.paintHint), 600);
    }
  },
  onHoldStart: (sx, sy) => {
    if (!hud.tool()) return false;
    stroke = { done: new Set(), said: new Set(), last: { x: sx, y: sy } };
    hud.hideInspect();
    renderer.setPainting(true);
    navigator.vibrate?.(15);
    paintAt(sx, sy);
    paintHinted = true;
    saveFlag('paintHint');
    return true;
  },
  onPaint: (sx, sy) => paintAt(sx, sy),
  onPaintEnd: () => {
    stroke = null;
    renderer.setPainting(false);
  },
  onHover: (sx, sy) => {
    const p = renderer.pick(sx, sy);
    const tool = hud.tool();
    const fresh =
      p && tool?.type === 'seed' && !sim.plants.has(sim.idx(p.gx, p.gy)) ? tool.kind : null;
    renderer.hover(p, p ? toneFor(p) : 'neutral', fresh);
  },
  onLeave: () => renderer.hover(null),
  onFirstInteraction: () => hud.dismissHint(),
  onKey: (k) => {
    if ((document.activeElement as HTMLElement | null)?.tagName === 'INPUT') return;
    if (k === 'f') renderer.showFps = !renderer.showFps;
    else if (k >= '1' && k <= '9') hud.selectTool(Number(k) - 1);
    else if (k === 'q') hud.selectTool('water');
    else if (k === 'e') hud.selectTool('dig');
    else if (k === 'v') {
      renderer.plan = !renderer.plan;
      hud.setPlan(renderer.plan);
    } else if (k === 'r') renderer.rotate(1);
    else if (k === 'escape') {
      hud.selectTool('none');
      hud.hideInspect();
    }
  },
});

window.addEventListener('resize', () => renderer.resize());

// Autosave: every few seconds and whenever the page is hidden.
function persist() {
  if (sim && !sim.challenge) saveWorld(sim.save());
}
setInterval(persist, 5000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) persist();
  audio.setHidden(document.hidden);
});
window.addEventListener('pagehide', persist);

let skyTimer = 0;
startLoop({
  update: (tickDt) => sim.step(tickDt * speed),
  render: (_alpha, frameDt, time) => {
    const events = sim.drainEvents();
    if (events.length) {
      // Bubbles that collected themselves fly to the pouch from where they floated.
      for (const e of events)
        if (e.type === 'collected' && e.auto) {
          const from =
            renderer.pollenScreen({ gx: e.gx, gy: e.gy }) ??
            (() => {
              const a = anchorOf({ gx: e.gx, gy: e.gy });
              return { x: a.x, y: a.y - 40 };
            })();
          const kind = e.kind;
          const amount = e.amount;
          const pouch = { ...sim.pouch };
          requestAnimationFrame(() => hud.flyReward(from, kind, amount, pouch));
        }
      renderer.handleEvents(events);
      for (const e of events) {
        if (e.type === 'planted' || e.type === 'stacked') audio.planted(e.kind);
        else if (e.type === 'grew') {
          audio.grew(e.stage, e.kind);
          if (e.kind === 'bell' && e.stage === MAX_STAGE) audio.ringBell();
        } else if (e.type === 'watered') audio.watered();
        else if (e.type === 'collected') audio.collected();
        else if (e.type === 'transformed' && e.form) audio.transformed();
        else if (e.type === 'discovered') audio.discovered();
        else if (e.type === 'questDone') {
          hud.announce(t.questDone, questText(e.quest.goal));
          hud.setPouch(sim.pouch);
          audio.fanfare();
        } else if (e.type === 'questExpired') hud.toast(t.questExpired);
        else if (e.type === 'questNew') {
          if (sim.tick > 600) hud.caption(`${t.questNew}: ${questText(e.quest.goal)}`);
        } else if (e.type === 'levelUp') {
          const gifts = Object.entries(e.gift)
            .map(([k, n]) => `${n} ${seedName(k as keyof typeof SEEDS).toLowerCase()}`)
            .join(', ');
          hud.celebrate({
            title: t.levelMoment(e.level),
            sub: t.levelUp(levelTitle(e.level)),
            icon: MOMENT_ICON.level,
            prize: t.gifts(gifts),
          });
          hud.setPouch(sim.pouch);
          audio.happening('legendary');
        } else if (e.type === 'seasonal') {
          const [title, text] = seasonalNews(
            e.kind,
            e.phase,
            e.ok,
            e.stars,
            sim.seasons.active?.target,
          );
          hud.announce(title, text);
          audio.happening(e.phase === 'end' && e.ok ? 'legendary' : 'rare');
          hud.setPouch(sim.pouch);
        } else if (e.type === 'challengeDone') {
          const today = todaysChallenge();
          const best = Math.max(e.left, dailyBest(today.date) ?? 0);
          try {
            localStorage.setItem(`germoglio:daily:${today.date}`, String(best));
          } catch {
            /* ignore */
          }
          hud.announce(t.dailyDone, t.dailyScore(e.left, best));
          audio.happening('legendary');
          sim.director.force('fireworks');
        } else if (e.type === 'shopOpened') {
          hud.toast(t.shopOpened(shopName(e.shop)));
          refreshTown();
        } else if (e.type === 'produced') {
          audio.tick();
        } else if (e.type === 'animalArrived') {
          hud.celebrate({
            title: t.animalArrived(animalName(e.species)),
            sub: animalHow(e.species),
            icon: ANIMAL_ICON[e.species],
          });
          audio.happening('rare');
          refreshTown();
        } else if (e.type === 'animalGift') {
          const at = anchorOf(e);
          const pouch = { ...sim.pouch };
          hud.toast(t.animalGift(animalName(e.species)));
          requestAnimationFrame(() =>
            hud.flyReward({ x: at.x, y: at.y - 20 }, e.kind, e.amount, pouch),
          );
        } else if (e.type === 'folkArrived') {
          hud.celebrate({
            title: t.folkArrived(folkName(e.id)),
            sub: folkLine(e.id, 0),
            icon: portrait(FOLK.find((f) => f.id === e.id)!.hue, false),
          });
          refreshTown();
        } else if (e.type === 'folkChapter') {
          const more = folkLine(e.id, e.chapter + 1);
          hud.celebrate({
            title: t.folkThanks(folkName(e.id)),
            sub: more ? t.folkMore : t.folkStoryDone,
            icon: portrait(FOLK.find((f) => f.id === e.id)!.hue, false),
            prize: `+${e.stars} ★ · ${bagLine(e.gift)}`,
          });
          hud.setPouch(sim.pouch);
          refreshTown();
        } else if (e.type === 'projectPhase') {
          if (e.finished) {
            const d = PROJECTS.find((x) => x.id === e.id)!;
            hud.celebrate({
              title: projectName(e.id),
              sub: projectEffect(e.id),
              icon: MOMENT_ICON.land,
              prize: `+${d.stars} ★`,
            });
            audio.happening('legendary');
          } else hud.toast(t.phaseDone(projectName(e.id)));
          refreshTown();
        } else if (e.type === 'ancient') {
          hud.celebrate({
            title: t.ancientTitle(seedName(e.kind)),
            sub: t.ancientSub,
            icon: SEED_ICON[e.kind],
          });
          audio.happening('legendary');
        } else if (e.type === 'stageDone') {
          const next = sim.journey.current;
          hud.celebrate({
            title: stageName(e.stage.id),
            sub: `${t.stageDone} ${next ? t.nextStage(stageName(next.id)) : t.journeyEnd}`,
            icon: MOMENT_ICON.stage,
            prize: `+${e.stage.stars} ★ · ${Object.entries(e.stage.gift)
              .map(([k, n]) => `${n} ${seedName(k as SeedKind).toLowerCase()}`)
              .join(', ')}`,
          });
          // A new seed gets its own moment right after.
          if (e.stage.unlock)
            hud.celebrate({
              title: t.newSeed(seedName(e.stage.unlock)),
              sub: (t.unlock[e.stage.unlock] ?? '').replace(/^[^:]+:\s*[^.]+\.\s*/, ''),
              icon: SEED_ICON[e.stage.unlock],
              prize: t.gifts(
                `${e.stage.gift[e.stage.unlock] ?? 1} ${seedName(e.stage.unlock).toLowerCase()}`,
              ),
            });
          audio.happening('legendary');
          hud.setPouch(sim.pouch);
        } else if (e.type === 'expeditionReady') {
          audio.happening('rare');
        } else if (e.type === 'boatArrived') {
          hud.caption(t.boatArrived(boatName(e.visit.boat)));
          audio.happening('rare');
          if (!loadFlag('boatHint')) {
            saveFlag('boatHint');
            setTimeout(() => hud.caption(t.boatHint), 5000);
          }
        } else if (e.type === 'traded') {
          hud.toast(t.traded);
        } else if (e.type === 'wonder') {
          if (e.first) {
            hud.celebrate({
              title: t.wonderMoment,
              sub: wonderName(e.wonder.id),
              icon: WONDER_ICON[e.wonder.id],
              prize: wonderEffect(e.wonder.id),
            });
            audio.happening('legendary');
          } else hud.caption(wonderFound(e.wonder.id));
        } else if (e.type === 'wonderGift') {
          if (e.stars) hud.caption(`${wonderName(e.wonder.id)}: +${e.stars} ★`);
          else {
            const gifts = Object.entries(e.gift)
              .map(([k, n]) => `${n} ${seedName(k as keyof typeof SEEDS).toLowerCase()}`)
              .join(', ');
            hud.caption(`${wonderName(e.wonder.id)}: ${gifts}`);
            hud.setPouch(sim.pouch);
          }
        } else if (e.type === 'herb') {
          if (!e.id.startsWith('wonder:') && sim.tick > 200) hud.toast(t.newPage(pageName(e.id)));
        } else if (e.type === 'district') {
          const name = districtName(e.name);
          if (e.first) hud.announce(hoodText.founded(name), hoodText.districtSub());
          else hud.caption(hoodText.grown(name, e.level));
          audio.happening(e.first ? 'rare' : 'common');
        } else if (e.type === 'happy') {
          if (!loadFlag('firstHappy')) {
            saveFlag('firstHappy');
            hud.caption(hoodText.firstHappy());
          }
        } else if (e.type === 'bramble') {
          if (e.first && !loadFlag('firstBramble')) {
            saveFlag('firstBramble');
            hud.caption(hoodText.firstBramble());
          }
        } else if (e.type === 'achievement') {
          hud.caption(t.achievement(achievementText(e.id)[0]!));
          audio.collected();
        } else if (e.type === 'wilted') {
          if (time - lastWiltHint > 90) {
            lastWiltHint = time;
            hud.toast(t.wiltHint);
          }
        } else if (e.type === 'happening') {
          audio.happening(e.ev.rarity);
          if (e.ev.rarity !== 'common') {
            const def = KIND_BY_ID.get(e.ev.kind);
            hud.caption(
              lang === 'it' && def ? `${def.title} · ${e.ev.subject}` : eventTitle(e.ev.kind),
            );
          }
        } else if (e.type === 'wish') {
          hud.setWishes(sim.director.wishes);
          hud.toast(t.wishNew);
          audio.collected();
        } else if (e.type === 'wishGranted') {
          hud.setWishes(sim.director.wishes);
          hud.announce(t.wishGranted, e.text);
          audio.discovered();
        } else if (e.type === 'chain') {
          hud.announce(t.travelerGift, e.text);
          audio.discovered();
        } else if (e.type === 'revealed') {
          audio.discovered();
          const gifts = Object.entries(e.gift)
            .map(([k, n]) => `${n} ${seedName(k as keyof typeof SEEDS).toLowerCase()}`)
            .join(', ');
          hud.celebrate({
            title: t.landMoment,
            sub: t.newLand(biomeName(e.biome)),
            icon: MOMENT_ICON.land,
            prize: t.gifts(gifts),
          });
          hud.setPouch(sim.pouch);
        }
      }
      for (const e of events)
        if (e.type === 'discovered') {
          hud.setDiscovered(sim.discovered, true);
          hud.setPouch(sim.pouch);
        } else if (e.type === 'reward') {
          const c = renderer.tileCenter(e);
          const at = renderer.worldToScreen(c.x, c.y - 30);
          hud.flyReward(at, e.kind, e.amount, { ...sim.pouch });
        }
    }
    renderer.render(frameDt, time);
    if (shootPending) {
      shootPending = false;
      try {
        hud.showPhoto(canvas.toDataURL('image/jpeg', 0.92));
      } catch {
        // Some browsers refuse; nothing breaks.
      }
    }
    // The sky pill and the soundscape follow the world a few times per second.
    skyTimer -= frameDt;
    if (skyTimer <= 0 && renderer.atmos) {
      skyTimer = 0.25;
      hud.setSky(sim.clock);
      hud.setVitality(sim.progress(), sim.island.revealed.size);
      hud.setDiary(sim.director.diary, sim.director.seen);
      hud.setVillage(villageView());
      const v = sim.harbor.visit;
      const label = v && sim.tick < v.leave && !v.traded ? t.boatAt(boatName(v.boat)) : null;
      if (label !== boatLabel) {
        boatLabel = label;
        hud.setBoat(label);
      }
      hud.updateTrade(tradeView());
      hud.setLandChip(!sim.challenge && sim.expeditionReady ? t.expeditionReady : null);
      const js = sim.journey.current;
      if (js && !sim.challenge) {
        const prog = sim.journey.progress();
        const nextObj = js.objectives.findIndex((_, k) => prog[k]![0] < prog[k]![1]);
        refreshTown();
        hud.setJourney({
          step: sim.journey.stage + 1,
          name: stageName(js.id),
          next: nextObj >= 0 ? objectiveText(js.objectives[nextObj]!) : t.stageDone,
          dots: prog.map(([a, b]) => a >= b),
        });
      } else hud.setJourney(null);
      hud.setGuide(guideView(sim));
      const sa = sim.seasons.active;
      hud.setSeasonal(
        sa ? seasonalChip(sa, sa.kind === 'festival' ? sim.seasons.lights() : 0) : null,
        sa?.kind ?? '',
      );
      const today = todaysChallenge();
      if (sim.challenge) {
        const [done, need] = challengeProgress(sim, sim.challenge);
        const left = Object.values(sim.pouch).reduce((a, b) => a + b, 0);
        hud.setPlaying(t.dailyChip(challengeText(sim.challenge), done, need, left));
      } else hud.setPlaying(null);
      hud.setDaily({
        date: today.date,
        goal: challengeText(today.goal),
        seeds: t.dailySeeds(Object.values(today.pouch).reduce((a, b) => a + (b ?? 0), 0)),
        best: dailyBest(today.date),
        playing: !!sim.challenge,
      });
      const stamp = `${sim.wonders.herb.size}|${sim.wonders.list.map((x) => x.id).join()}`;
      if (stamp !== herbStamp) {
        herbStamp = stamp;
        hud.setHerbarium(herbView());
      }
      const year = Math.floor((sim.clock.day - 1) / 16);
      if (
        sim.clock.season === 'winter' &&
        frostHintYear !== year &&
        [...sim.plants.values()].some((p) => p.frozen)
      ) {
        frostHintYear = year;
        hud.toast(t.frostHint);
      }
      let bells = 0;
      for (const p of sim.plants.values()) if (p.kind === 'bell' && p.stage === MAX_STAGE) bells++;
      const a = renderer.atmos;
      const tod = sim.clock.timeOfDay;
      audio.update({
        night: a.night,
        rain: a.rain,
        gust: a.gust,
        season: a.season,
        bells,
        life: Math.min(1, sim.plants.size / 60),
        morning: Math.max(0, 1 - Math.abs(tod - 0.32) / 0.1),
        storm: sim.seasons.isOn('storm'),
      });
    }
    if (inspected && hud.inspecting()) hud.moveInspect(inspectInfo(inspected), anchorOf(inspected));
  },
});

// Debug hook for automated checks: ?debug exposes the simulation.
if (params.has('debug'))
  Object.defineProperty(window, '__sim', { get: () => sim, configurable: true });
if (params.has('debug'))
  Object.defineProperty(window, '__glide', {
    value: (gx: number, gy: number) => renderer.glideTo(gx, gy),
    configurable: true,
  });
if (params.has('debug'))
  Object.defineProperty(window, '__zoom', {
    value: (z: number) => renderer.camera.zoomTo(z),
    configurable: true,
  });
if (params.has('debug'))
  Object.defineProperty(window, '__sprites', {
    get: () => renderer.plants.sprites,
    configurable: true,
  });

// Panels rustle like paper when they open.
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('.open-quests, .open-diary, .open-herb, .open-vol'))
    audio.page();
});
if (params.has('debug'))
  Object.defineProperty(window, '__audio', { get: () => audio, configurable: true });
