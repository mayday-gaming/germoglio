import { lang, t } from '../i18n';
import { BASE_SEEDS, SEED_ORDER, type SeedKind } from '../sim/data/seeds';
import type { AudioSettings } from '../audio/engine';
import type { Settings } from '../settings';
import type { Clock } from '../sim/clock';
import type { DiaryEntry, Wish } from '../sim/events/director';
import { EVENT_KINDS } from '../sim/events/data';
import { eventTitle, seedName, wishLine } from '../i18n/content';
import { dataUrlToBlob, offerFile } from './files';
import {
  CLOCK,
  FLAG,
  HERB,
  MENU,
  PATH_TOOL,
  PLAN,
  RESTART,
  ROTATE,
  SHOVEL,
  STAR,
  VILLAGE,
} from './icons';
import { paintTown, type TownTab, type TownView } from './villagesheet';
import { vt } from '../i18n/village';
import { NEED_LEGEND } from './legend';
import { INTRO_OPENING, INTRO_SCENES } from './intro';
import { BOOK, CAMERA, CLOSE, SEED_ICON, SKY_ICON, SPEAKER, WATERING_CAN, WISH } from './icons';

export type Tool =
  | { type: 'seed'; kind: SeedKind }
  | { type: 'water' }
  | { type: 'dig' }
  | { type: 'path' }
  | { type: 'site'; id: string }
  | null;

export interface Inspect {
  title: string;
  subtitle: string;
  stage: number;
  moisture: number;
  status: string;
  hue: number;
}

export interface HerbView {
  pages: { id: string; name: string; hint: string; seen: boolean; img: string }[];
  wonders: {
    id: string;
    name: string;
    riddle: string;
    effect: string;
    icon: string;
    seen: boolean;
    active: boolean;
  }[];
}

export interface TradeView {
  name: string;
  sub: string;
  traded: boolean;
  offers: { give: [SeedKind, number][]; get: [SeedKind, number][]; can: boolean }[];
}

export interface DailyView {
  date: string;
  goal: string;
  seeds: string;
  best: number | null;
  playing: boolean;
}

export interface Moment {
  title: string;
  sub: string;
  icon: string;
  /** Stars or seeds earned, shown as a small line under the title. */
  prize?: string;
}

export type GuideTab = 'journey' | 'lands' | 'houses' | 'unlocks';

export interface GuideView {
  journey: {
    finished: boolean;
    stages: {
      act: number;
      unlock?: string;
      name: string;
      line: string;
      state: 'done' | 'current' | 'locked';
      reward: string;
      objectives?: { text: string; have: number; need: number; done: boolean }[];
    }[];
  };
  lands: {
    title: string;
    lead: string;
    foot: string;
    reqs: { label: string; detail: string; have: number; need: number; done: boolean }[];
    ready: boolean;
    none: boolean;
    found: { name: string; special: boolean }[];
  };
  unlocks: {
    group: string;
    items: { icon: string; name: string; how: string; done: boolean; progress?: string }[];
  }[];
}

export interface Hud {
  setPlan: (on: boolean) => void;
  setTown: (v: TownView, badge: number) => void;
  openTown: (tab?: TownTab) => void;
  /** Arm the building-site tool for a project (tap a tile to place it). */
  armSite: (id: string, label: string) => void;
  setGuide: (v: GuideView) => void;
  setLandChip: (label: string | null) => void;
  setJourney: (v: { step: number; name: string; next: string; dots: boolean[] } | null) => void;
  celebrate: (m: Moment) => void;
  playIntro: (done: () => void) => void;
  openGuide: (tab?: GuideTab) => void;
  setSeasonal: (label: string | null, tone: string) => void;
  setPlaying: (label: string | null) => void;
  setDaily: (v: DailyView | null) => void;
  setBoat: (label: string | null) => void;
  showTrade: (v: TradeView) => void;
  updateTrade: (v: TradeView | null) => void;
  setHerbarium: (v: HerbView) => void;
  setSeed: (code: string) => void;
  dismissHint: () => void;
  setPouch: (pouch: Record<SeedKind, number>) => void;
  tool: () => Tool;
  /** Pick a tool from the keyboard: a seed by its place in the pouch, water, shovel or none. */
  selectTool: (key: 'none' | 'water' | 'dig' | number) => void;
  toast: (msg: string) => void;
  flyReward: (
    from: { x: number; y: number },
    kind: SeedKind,
    amount: number,
    pouch: Record<SeedKind, number>,
  ) => void;
  showInspect: (info: Inspect, at: { x: number; y: number }) => void;
  moveInspect: (info: Inspect | null, at: { x: number; y: number }) => void;
  hideInspect: () => void;
  inspecting: () => boolean;
  /** Show the buttons of seeds found so far; `announce` celebrates new ones. */
  setDiscovered: (found: Set<SeedKind>, announce?: boolean) => void;
  /** Day, season and weather in the little sky pill. */
  setSky: (clock: Clock) => void;
  /** How close the village is to lifting the next fog bank, and lands found. */
  setVitality: (progress: number, lands: number) => void;
  /** A new land appeared: a longer, happier message. */
  announce: (title: string, detail: string) => void;
  /** Quiet caption at the top for notable events. */
  caption: (text: string) => void;
  setWishes: (wishes: Wish[]) => void;
  /** Refresh the diary if it is open (cheap otherwise). */
  setDiary: (entries: DiaryEntry[], seen: Set<string>) => void;
  welcome: (lines: string[], title?: string) => void;
  showPhoto: (dataUrl: string) => void;
  /** Quests, level and achievements (repaints only when open or changed). */
  setVillage: (v: VillageView) => void;
}

export interface VillageView {
  level: number;
  title: string;
  stars: number;
  need: number;
  canReroll: boolean;
  quests: {
    id: number;
    text: string;
    done: number;
    need: number;
    stars: number;
    reward: [SeedKind, number][];
    minsLeft?: number;
  }[];
  achievements: { id: string; name: string; desc: string; stars: number; done: boolean }[];
}

interface HudOptions {
  onNewIsland: () => void;
  hasProgress: () => boolean;
  onToolChange: (tool: Tool) => void;
  audio: AudioSettings;
  onAudioChange: (s: Partial<AudioSettings>) => void;
  onWish: (wish: Wish) => void;
  onPhotoMode: (on: boolean) => void;
  onPlan: (on: boolean) => void;
  /** The intro: title shown, entered (tap), each captioned beat, and the end. */
  onIntroOpen: () => void;
  onIntroEnter: () => void;
  onIntroBeat: (i: number) => void;
  onIntroEnd: () => void;
  onVillageOpen: () => void;
  onStartProject: (id: string) => void;
  onDonate: () => void;
  onDeliver: (id: string) => void;
  onRotate: (dir: 1 | -1) => void;
  onShoot: () => void;
  onReroll: (id: number) => void;
  /** The herbarium is about to open: refresh its pages. */
  onHerbOpen: () => void;
  onGuideOpen: () => void;
  onExplore: () => void;
  onLand: () => void;
  onBoat: () => void;
  onDaily: () => void;
  onLeaveDaily: () => void;
  onTrade: (i: number) => void;
  settings: Settings;
  onSettings: (s: Partial<Settings>) => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onRestart: () => void;
}

/** Quiet overlay: title, world seed, the seed pouch, toasts and the inspect card. */
export function createHud(root: HTMLElement, opts: HudOptions): Hud {
  root.innerHTML = `
    <header class="brand">
      <h1>${t.title}</h1>
      <p>${t.subtitle}</p>
    </header>
    <div class="status">
    <div class="sky" aria-live="polite">
      <span class="sky-icon sun">${SKY_ICON.sun}</span><span class="sky-icon moon">${SKY_ICON.moon}</span>
      <span class="sky-text"></span>
      <span class="sky-weather"></span>
    </div>
    <button class="vital" aria-label="${t.vitality}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21c-5-3-8-7-8-11a8 8 0 0 1 16 0c0 4-3 8-8 11z" fill="hsl(104,40%,52%)"/><path d="M12 20V9M12 13l-3-3M12 15l3-3" stroke="hsl(104,40%,92%)" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>
      <span class="vital-bar"><b></b></span>
      <span class="vital-text"></span>
    </button>
    </div>
    <div class="wishes" aria-live="polite"><div class="journey-slot"></div><div class="play-slot"></div><div class="land-slot"></div><div class="season-slot"></div><div class="boat-slot"></div><div class="wish-list"></div></div>
    <div class="banner" role="status" aria-live="polite"><strong></strong><span></span></div>
    <div class="notes" aria-live="polite"></div>
    <section class="diary" aria-label="${t.diary}" aria-hidden="true">
      <header><h2>${t.diary}</h2><button class="icon-btn close-diary" aria-label="${t.close}">${CLOSE}</button></header>
      <nav class="tabs" role="tablist">
        <button role="tab" class="tab on" data-tab="pages" aria-selected="true">${t.pages}</button>
        <button role="tab" class="tab" data-tab="collection" aria-selected="false">${t.collection}</button>
      </nav>
      <div class="pages"></div>
      <div class="collection" hidden></div>
    </section>
    <section class="diary questsheet" aria-label="${t.quests}" aria-hidden="true">
      <header><h2 class="q-title"></h2><button class="icon-btn close-quests" aria-label="${t.close}">${CLOSE}</button></header>
      <div class="q-level"><span class="q-lvl"></span><span class="q-bar"><b></b></span><small class="q-stars"></small></div>
      <div class="daily"></div>
      <nav class="tabs" role="tablist">
        <button role="tab" class="tab qtab on" data-qtab="quests" aria-selected="true">${t.quests}</button>
        <button role="tab" class="tab qtab" data-qtab="ach" aria-selected="false">${t.achievements}</button>
      </nav>
      <div class="q-list pages"></div>
      <div class="q-ach collection" hidden></div>
    </section>
    <section class="diary villagesheet" aria-label="${vt().village}" aria-hidden="true">
      <header><h2>${vt().village}</h2><button class="icon-btn close-village" aria-label="${t.close}">${CLOSE}</button></header>
      <nav class="tabs" role="tablist">
        <button class="tab vtab on" data-vtab="projects" role="tab">${vt().projects}</button>
        <button class="tab vtab" data-vtab="shops" role="tab">${vt().shops}</button>
        <button class="tab vtab" data-vtab="folk" role="tab">${vt().folk}</button>
        <button class="tab vtab" data-vtab="animals" role="tab">${vt().animals}</button>
      </nav>
      <div class="village-body pages"></div>
    </section>
    <section class="diary guidesheet" aria-label="${t.guide}" aria-hidden="true">
      <header><h2>${t.guide}</h2><button class="icon-btn close-guide" aria-label="${t.close}">${CLOSE}</button></header>
      <nav class="tabs" role="tablist">
        <button class="tab gtab on" data-gtab="journey" role="tab">${t.guideJourney}</button>
        <button class="tab gtab" data-gtab="lands" role="tab">${t.guideLands}</button>
        <button class="tab gtab" data-gtab="houses" role="tab">${t.guideHouses}</button>
        <button class="tab gtab" data-gtab="unlocks" role="tab">${t.guideUnlocks}</button>
      </nav>
      <div class="guide-body pages"></div>
    </section>
    <section class="diary herbsheet" aria-label="${t.herb}" aria-hidden="true">
      <header><h2>${t.herb}</h2><button class="icon-btn close-herb" aria-label="${t.close}">${CLOSE}</button></header>
      <div class="herb-body pages"></div>
    </section>
    <div class="photo-bar">
      <button class="shutter" aria-label="${t.shoot}"><span></span></button>
      <button class="icon-btn close-photo" aria-label="${t.close}">${CLOSE}</button>
    </div>
    <div class="photo-preview" aria-hidden="true">
      <img alt="" />
      <p>${t.savePhoto}</p>
      <div><button class="pill download">${t.download}</button><button class="pill close-preview">${t.close}</button></div>
    </div>
    <div class="welcome" role="dialog" aria-label="${t.welcome}" aria-hidden="true">
      <h2>${t.welcome}</h2>
      <ul></ul>
      <button class="pill close-welcome">${t.close}</button>
    </div>
    <div class="welcome trade" role="dialog" aria-label="${t.boat}" aria-hidden="true">
      <h2 class="trade-title"></h2>
      <p class="trade-sub"></p>
      <div class="trade-offers"></div>
      <button class="pill close-trade">${t.notNow}</button>
    </div>
    <div class="moment" aria-live="assertive" aria-hidden="true">
      <div class="m-rays"></div>
      <div class="m-card">
        <div class="m-icon"></div>
        <h2 class="m-title"></h2>
        <p class="m-sub"></p>
        <p class="m-prize"></p>
      </div>
      <div class="m-confetti"></div>
    </div>
    <div class="film" aria-hidden="true">
      <div class="f-open">
        <div class="f-sky"></div>
        <div class="f-stars">${Array.from({ length: 28 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--y:${(i * 53) % 62}%;--d:${(i % 7) * 0.4}s"></i>`).join('')}</div>
        <div class="f-pollen">${Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 29 + 7) % 100}%;--d:${(i % 9) * 0.7}s;--s:${0.6 + (i % 4) * 0.25}"></i>`).join('')}</div>
        ${INTRO_OPENING}
        <h1 class="f-name">${[...'Germoglio'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</h1>
        <p class="f-tag">${t.tagline}</p>
        <button class="f-enter">${t.enter}</button>
      </div>
      <i class="f-bar top"></i><i class="f-bar bottom"></i>
      <div class="f-caption"><div class="f-art"></div><p class="f-text"></p></div>
      <div class="f-progress"><b></b></div>
      <button class="f-skip">${t.skip}</button>
    </div>
    <div class="flash"></div>
    <div class="view-btns">
      <button class="icon-btn view-rotate" aria-label="${t.rotate}" title="${t.rotate}">${ROTATE}</button>
      <button class="icon-btn view-plan" aria-label="${t.planView}" title="${t.planView}" aria-pressed="false">${PLAN}</button>
    </div>
    <div class="sound">
      <button class="icon-btn open-quests" aria-label="${t.quests}" title="${t.quests}">${FLAG}<span class="lvl"></span></button>
      <button class="icon-btn open-diary" aria-label="${t.diary}" title="${t.diary}">${BOOK}</button>
      <button class="icon-btn open-herb" aria-label="${t.herb}" title="${t.herb}">${HERB}<span class="lvl"></span></button>
      <button class="icon-btn open-village" aria-label="${vt().village}" title="${vt().village}">${VILLAGE}<span class="lvl"></span></button>
      <button class="icon-btn open-vol" aria-label="${t.settings}" title="${t.settings}" aria-expanded="false">${MENU}</button>
      <div class="vol" role="group" aria-label="${t.settings}">
        <div class="quick">
          <button class="row-btn open-guide">${BOOK}<span>${t.guide}</span></button>
          <button class="row-btn open-photo">${CAMERA}<span>${t.photo}</span></button>
          <button class="row-btn mute" aria-label="${t.mute}"></button>
        </div>
        <div class="quick two">
          <button class="row-btn replay-intro">${STAR}<span>${t.replayIntro}</span></button>
          <button class="row-btn restart-world">${RESTART}<span>${t.restartWorld}</span></button>
        </div>
        <div class="seed-chip" title="${t.seed}">
          <span class="seed-label">${t.seed}</span>
          <span class="seed-code"></span>
          <button class="icon-btn new-island" aria-label="${t.newIsland}" title="${t.newIsland}">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <span class="confirm">${t.confirmNew}</span>
        </div>

        <h3>${t.sound2}</h3>
        <label for="vol-music">${t.music}</label>
        <input id="vol-music" type="range" min="0" max="100" step="1" />
        <label for="vol-sfx">${t.effects}</label>
        <input id="vol-sfx" type="range" min="0" max="100" step="1" />
        <h3>${t.graphics}</h3>
        <div class="seg" role="radiogroup" aria-label="${t.graphics}">
          ${(['auto', 'high', 'light'] as const).map((q) => `<button role="radio" data-quality="${q}">${t.quality[q]}</button>`).join('')}
        </div>
        <label class="check"><input id="set-motion" type="checkbox" /> ${t.reducedMotion}</label>
        <h3>${t.playing}</h3>
        <label class="check"><input id="set-auto" type="checkbox" /> ${t.autoCollect}</label>
        <h3>${t.language}</h3>
        <div class="seg" role="radiogroup" aria-label="${t.language}">
          <button role="radio" data-lang="it">Italiano</button><button role="radio" data-lang="en">English</button>
        </div>
        <h3>${t.world}</h3>
        <button class="row-btn export">${t.exportWorld}</button>
        <label class="row-btn import">${t.importWorld}<input type="file" accept=".json,application/json" hidden /></label>
      </div>
    </div>

    <div class="inspect" aria-live="polite">
      <strong class="i-title"></strong>
      <span class="i-sub"></span>
      <span class="i-stages"><i></i><i></i><i></i><i></i></span>
      <span class="i-row"><span>${t.moisture}</span><span class="i-bar"><b></b></span></span>
      <em class="i-status"></em>
    </div>
    <nav class="toolbar" aria-label="Bisaccia">
      ${SEED_ORDER.map(
        (
          k,
        ) => `<button class="tool" data-seed="${k}" aria-label="${seedName(k)}" title="${seedName(k)}">
          ${SEED_ICON[k]}<span class="count">0</span></button>`,
      ).join('')}
      <span class="sep"></span>
      <button class="tool" data-water aria-label="${t.water}" title="${t.water}">${WATERING_CAN}</button>
      <button class="tool" data-dig aria-label="${t.shovel}" title="${t.shovel}">${SHOVEL}</button>
      <button class="tool" data-path aria-label="${t.pathTool}" title="${t.pathTool}">${PATH_TOOL}</button>
      <span class="tool-ind" aria-hidden="true"></span>
    </nav>
  `;
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const code = $('.seed-code');
  const newBtn = $<HTMLButtonElement>('.new-island');
  const chip = $('.seed-chip');
  // ---- Notes: one quiet stack above the pouch for every short message ----
  const notesEl = $('.notes');
  const brand = $('.brand');
  const note = (text: string, kind: 'soft' | 'info' = 'info') => {
    if (!text) return;
    for (const n of notesEl.children)
      if (n.textContent === text && !n.classList.contains('out')) return;
    const el = document.createElement('p');
    el.className = `note ${kind}`;
    el.textContent = text;
    notesEl.appendChild(el);
    const live = [...notesEl.querySelectorAll('.note:not(.out)')];
    // Two at a time: the oldest makes room.
    if (live.length > 2) dropNote(live[0] as HTMLElement);
    const ms = Math.min(6500, 2400 + text.length * 45);
    window.setTimeout(() => dropNote(el), ms);
  };
  const dropNote = (el: HTMLElement) => {
    if (el.classList.contains('out')) return;
    el.classList.add('out');
    window.setTimeout(() => el.remove(), 450);
  };
  // The title greets you, then steps aside.
  const brandTimer = window.setTimeout(() => brand.classList.add('gone'), 5000);
  window.setTimeout(() => note(t.hint), 1200);
  const inspectEl = $('.inspect');
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('.tool')];
  requestAnimationFrame(() => root.classList.add('ready'));

  // ---- Sound controls: a big mute button and a small volume panel ----
  const muteBtn = $<HTMLButtonElement>('.mute');
  const volBtn = $<HTMLButtonElement>('.open-vol');
  const volPanel = $('.vol');
  const musicIn = $<HTMLInputElement>('#vol-music');
  const sfxIn = $<HTMLInputElement>('#vol-sfx');
  let muted = opts.audio.muted;
  const paintMute = () => {
    muteBtn.innerHTML = `${muted ? SPEAKER.off : SPEAKER.on}<span>${muted ? t.unmute : t.mute}</span>`;
    muteBtn.setAttribute('aria-label', muted ? t.unmute : t.mute);
    muteBtn.title = muted ? t.unmute : t.mute;
    muteBtn.classList.toggle('off', muted);
  };
  paintMute();
  musicIn.value = String(Math.round(opts.audio.music * 100));
  sfxIn.value = String(Math.round(opts.audio.sfx * 100));
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    paintMute();
    opts.onAudioChange({ muted });
  });
  // A tap anywhere else closes the menu.
  document.addEventListener('pointerdown', (e) => {
    if (!volPanel.classList.contains('open')) return;
    if ((e.target as HTMLElement).closest('.vol, .open-vol')) return;
    volPanel.classList.remove('open');
    volBtn.setAttribute('aria-expanded', 'false');
  });
  volBtn.addEventListener('click', () => {
    const open = !volPanel.classList.contains('open');
    volPanel.classList.toggle('open', open);
    volBtn.setAttribute('aria-expanded', String(open));
  });
  musicIn.addEventListener('input', () =>
    opts.onAudioChange({ music: Number(musicIn.value) / 100 }),
  );
  sfxIn.addEventListener('input', () => opts.onAudioChange({ sfx: Number(sfxIn.value) / 100 }));

  // ---- Other settings ----
  let settings = { ...opts.settings };
  const paintSettings = () => {
    root.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((b) => {
      const on = b.dataset.quality === settings.quality;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
      const on = b.dataset.lang === settings.lang;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    });
    $<HTMLInputElement>('#set-auto').checked = settings.autoCollect;
    const motion = $<HTMLInputElement>('#set-motion');
    motion.checked =
      settings.reducedMotion ??
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ??
      false;
  };
  paintSettings();
  const change = (p: Partial<Settings>) => {
    settings = { ...settings, ...p };
    paintSettings();
    opts.onSettings(p);
  };
  root
    .querySelectorAll<HTMLButtonElement>('[data-quality]')
    .forEach((b) =>
      b.addEventListener('click', () =>
        change({ quality: b.dataset.quality as Settings['quality'] }),
      ),
    );
  root.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) =>
    b.addEventListener('click', () => {
      if (b.dataset.lang !== settings.lang) change({ lang: b.dataset.lang as Settings['lang'] });
    }),
  );
  $<HTMLInputElement>('#set-auto').addEventListener('change', (e) =>
    change({ autoCollect: (e.target as HTMLInputElement).checked }),
  );
  $<HTMLInputElement>('#set-motion').addEventListener('change', (e) =>
    change({ reducedMotion: (e.target as HTMLInputElement).checked }),
  );
  $('.export').addEventListener('click', () => opts.onExport());
  const fileIn = root.querySelector<HTMLInputElement>('.import input')!;
  fileIn.addEventListener('change', () => {
    const f = fileIn.files?.[0];
    if (f) opts.onImport(f);
    fileIn.value = '';
  });

  // ---- Vitality ----
  const vitalBtn = $<HTMLButtonElement>('.vital');
  const vitalBar = $('.vital-bar b');
  const vitalText = $('.vital-text');
  const banner = $('.banner');
  const bannerQueue: [string, string][] = [];
  const showBanner = () => {
    const next = bannerQueue[0];
    if (!next) return;
    banner.querySelector('strong')!.textContent = next[0];
    banner.querySelector('span')!.textContent = next[1];
    banner.classList.add('show');
    const ms = Math.min(6000, 3200 + (next[0].length + next[1].length) * 25);
    window.setTimeout(() => {
      banner.classList.remove('show');
      window.setTimeout(() => {
        bannerQueue.shift();
        showBanner();
      }, 450);
    }, ms);
  };
  banner.addEventListener('click', () => banner.classList.remove('show'));
  vitalBtn.addEventListener('click', () => openGuide(true, 'lands'));

  // ---- Wishes ----
  const wishBox = $('.wish-list');
  let wishList: Wish[] = [];
  // ---- Boats and trades ----
  const boatSlot = $('.boat-slot');
  const tradeEl = $('.trade');
  let tradeView: TradeView | null = null;
  const paintTrade = () => {
    const v = tradeView;
    if (!v) return;
    tradeEl.querySelector('.trade-title')!.textContent = v.name;
    tradeEl.querySelector('.trade-sub')!.textContent = v.sub;
    const bag = (b: [SeedKind, number][]) =>
      b.length
        ? b
            .map(([k, n]) => `<i title="${esc(seedName(k))}">${SEED_ICON[k]}<b>${n}</b></i>`)
            .join('')
        : `<em>${esc(t.free)}</em>`;
    tradeEl.querySelector('.trade-offers')!.innerHTML = v.offers
      .map(
        (o, i) => `<button class="offer" data-offer="${i}" ${o.can && !v.traded ? '' : 'disabled'}>
          <span class="bag">${bag(o.give)}</span><span class="arrow">→</span><span class="bag">${bag(o.get)}</span>
        </button>`,
      )
      .join('');
  };
  const closeTrade = () => {
    tradeEl.classList.remove('show');
    tradeEl.setAttribute('aria-hidden', 'true');
  };
  $('.close-trade').addEventListener('click', closeTrade);
  tradeEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-offer]');
    if (b && !b.disabled) opts.onTrade(Number(b.dataset.offer));
  });
  boatSlot.addEventListener('click', () => opts.onBoat());
  const journeySlot = $('.journey-slot');
  let journeyKey = '';
  journeySlot.addEventListener('click', () => openGuide(true, 'journey'));
  const landSlot = $('.land-slot');
  let landLabel = '';
  landSlot.addEventListener('click', () => opts.onLand());
  // ---- Seasonal events and the daily challenge ----
  const seasonSlot = $('.season-slot');
  const playSlot = $('.play-slot');
  const dailyEl = $('.daily');
  let seasonLabel = '';
  let playLabel = '';
  let dailyKey = '';
  playSlot.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-leave]')) opts.onLeaveDaily();
  });
  dailyEl.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-daily]')) {
      openQuests(false);
      opts.onDaily();
    }
  });
  wishBox.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-wish]');
    const w = b && wishList.find((x) => String(x.id) === b.dataset.wish);
    if (w) opts.onWish(w);
  });

  // ---- Diary ----
  const diary = $('.diary');
  const pagesEl = $('.pages');
  const collEl = $('.collection');
  let diaryEntries: DiaryEntry[] = [];
  let diarySeen = new Set<string>();
  let diaryKey = '';
  const esc = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const paintDiary = () => {
    const key = `${diaryEntries.length}|${diarySeen.size}`;
    if (key === diaryKey) return;
    diaryKey = key;
    pagesEl.innerHTML =
      (t.diaryNote ? `<p class="empty">${t.diaryNote}</p>` : '') +
      (diaryEntries.length
        ? [...diaryEntries]
            .reverse()
            .map(
              (d) => `<article class="entry ${d.rarity}">
              <p class="when">${esc(t.day(d.day))} · ${esc(t.seasons[d.season as keyof typeof t.seasons] ?? d.season)} · <span>${esc(t.rarity[d.rarity])}</span></p>
              <h3>${esc(d.rarity === 'wish' ? t.wishGranted : lang === 'it' ? d.title : eventTitle(d.kind))}</h3>
              <p>${esc(d.text)}</p>
            </article>`,
            )
            .join('')
        : `<p class="empty">${t.emptyDiary}</p>`);
    const kinds = [
      ...EVENT_KINDS.map((k) => ({ id: k.id, title: eventTitle(k.id), rarity: k.rarity })),
      { id: 'travelerGift', title: eventTitle('travelerGift'), rarity: 'rare' as const },
    ];
    const found = kinds.filter((k) => diarySeen.has(k.id)).length;
    collEl.innerHTML = `<p class="count">${t.found(found, kinds.length)}</p><div class="grid">${kinds
      .map((k) => {
        const seen = diarySeen.has(k.id);
        const hidden = !seen && (k.rarity === 'rare' || k.rarity === 'legendary');
        return `<div class="card ${k.rarity} ${seen ? 'seen' : 'unseen'}"><span class="dot"></span><b>${hidden ? '???' : esc(k.title)}</b><small>${seen ? esc(t.rarity[k.rarity]) : t.unknown}</small></div>`;
      })
      .join('')}</div>`;
  };
  const openDiary = (open: boolean) => {
    if (open) closeSheets(diary);
    diary.classList.toggle('open', open);
    if (open) intro(diary);
    diary.setAttribute('aria-hidden', String(!open));
    if (open) {
      diaryKey = '';
      paintDiary();
    }
  };
  $('.open-diary').addEventListener('click', () => openDiary(!diary.classList.contains('open')));
  $('.close-diary').addEventListener('click', () => openDiary(false));
  root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((tab) =>
    tab.addEventListener('click', () => {
      const pages = tab.dataset.tab === 'pages';
      root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((x) => {
        const on = x === tab;
        x.classList.toggle('on', on);
        intro(diary);
        x.setAttribute('aria-selected', String(on));
      });
      pagesEl.hidden = !pages;
      collEl.hidden = pages;
    }),
  );

  // ---- Quests and achievements ----
  const qsheet = $('.questsheet');
  const qList = $('.q-list');
  const qAch = $('.q-ach');
  let villageView: VillageView | null = null;
  let villageKey = '';
  const paintVillage = () => {
    const v = villageView;
    if (!v) return;
    $('.lvl').textContent = String(v.level);
    if (!qsheet.classList.contains('open')) return;
    const key = JSON.stringify(v);
    if (key === villageKey) return;
    villageKey = key;
    $('.q-title').textContent = v.title;
    $('.q-lvl').textContent = t.level(v.level);
    $<HTMLElement>('.q-bar b').style.width = `${Math.round((v.stars / v.need) * 100)}%`;
    $('.q-stars').textContent = t.starsTo(v.stars, v.need);
    qList.innerHTML = v.quests.length
      ? v.quests
          .map(
            (q) => `<article class="quest${q.done >= q.need ? ' complete' : ''}">
          <p class="q-text">${esc(q.text)}</p>
          <div class="q-prog"><span class="q-pbar"><b style="width:${Math.round((q.done / q.need) * 100)}%"></b></span><small>${q.done}/${q.need}</small></div>
          <div class="q-meta">
            <span class="q-stars-r">${STAR.repeat(q.stars)}</span>
            <span class="q-reward">${q.reward.map(([k, n]) => `<i title="${esc(seedName(k))}">${SEED_ICON[k]}<b>${n}</b></i>`).join('')}</span>
            ${q.minsLeft !== undefined ? `<span class="q-time">${CLOCK}${esc(t.timeLeft(q.minsLeft))}</span>` : ''}
            <button class="pill q-reroll" data-reroll="${q.id}" ${v.canReroll ? '' : 'disabled'} title="${v.canReroll ? '' : esc(t.rerollUsed)}">${t.reroll}</button>
          </div>
        </article>`,
          )
          .join('')
      : `<p class="empty">${t.noQuests}</p>`;
    qAch.innerHTML = `<p class="count">${t.found(v.achievements.filter((a) => a.done).length, v.achievements.length)}</p><div class="grid">${v.achievements
      .map(
        (a) =>
          `<div class="card ${a.done ? 'seen legendary' : 'unseen'}"><span class="dot"></span><b>${esc(a.name)}</b><small>${esc(a.desc)}</small>${a.stars ? `<span class="a-stars">${STAR.repeat(a.stars)}</span>` : ''}</div>`,
      )
      .join('')}</div>`;
  };
  const openQuests = (open: boolean) => {
    if (open) closeSheets(qsheet);
    qsheet.classList.toggle('open', open);
    if (open) intro(qsheet);
    qsheet.setAttribute('aria-hidden', String(!open));
    if (open) {
      villageKey = '';
      paintVillage();
    }
  };
  $('.open-quests').addEventListener('click', () => openQuests(!qsheet.classList.contains('open')));
  $('.close-quests').addEventListener('click', () => openQuests(false));
  qList.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-reroll]');
    if (b && !b.disabled) opts.onReroll(Number(b.dataset.reroll));
  });
  root.querySelectorAll<HTMLButtonElement>('.qtab').forEach((tab) =>
    tab.addEventListener('click', () => {
      const quests = tab.dataset.qtab === 'quests';
      root.querySelectorAll<HTMLButtonElement>('.qtab').forEach((x) => {
        x.classList.toggle('on', x === tab);
        intro(qsheet);
        x.setAttribute('aria-selected', String(x === tab));
      });
      qList.hidden = !quests;
      qAch.hidden = quests;
    }),
  );

  // ---- Photo mode ----
  const preview = $('.photo-preview');
  const setPhoto = (on: boolean) => {
    root.classList.toggle('photo', on);
    opts.onPhotoMode(on);
  };
  // ---- Herbarium and wonders ----
  const herbSheet = $('.herbsheet');
  const herbBody = $('.herb-body');
  let herbView: HerbView | null = null;
  let herbKey = '';
  const paintHerb = () => {
    const v = herbView;
    if (!v || !herbSheet.classList.contains('open')) return;
    const key =
      v.pages.map((p) => (p.seen ? 1 : 0)).join('') +
      v.wonders.map((w) => (w.seen ? 1 : 0) + (w.active ? 2 : 0)).join('');
    if (key === herbKey) return;
    herbKey = key;
    const seen = v.pages.filter((p) => p.seen).length;
    herbBody.innerHTML = `<p class="count">${esc(t.herbCount(seen, v.pages.length))}</p>
      <h3 class="herb-h">${esc(t.wonders)}</h3>
      <div class="wonder-list">${v.wonders
        .map(
          (
            w,
          ) => `<article class="quest wonder ${w.seen ? 'complete' : ''} ${w.active ? 'active' : ''}">
            <span class="w-icon">${w.icon}</span>
            <div><h4>${esc(w.seen ? w.name : '???')}</h4><p>${esc(w.seen ? w.effect : w.riddle)}</p>
            ${w.seen ? `<small>${esc(w.active ? t.wonderActive : t.wonderBroken)}</small>` : `<small>${esc(t.riddle)}</small>`}</div>
          </article>`,
        )
        .join('')}</div>
      <h3 class="herb-h">${esc(t.herbPages)}</h3>
      <div class="herb-grid">${v.pages
        .map(
          (
            p,
          ) => `<figure class="herb-page ${p.seen ? 'seen' : 'unseen'}" title="${esc(p.seen ? p.name : p.hint)}">
            <img src="${p.img}" alt="" />
            <figcaption><b>${esc(p.seen ? p.name : '???')}</b>${p.seen ? '' : `<small>${esc(p.hint)}</small>`}</figcaption>
          </figure>`,
        )
        .join('')}</div>`;
  };
  // ---- Guide: lands to explore, what houses want, what unlocks ----
  const guideSheet = $('.guidesheet');
  const guideBody = $('.guide-body');
  let guideTab: GuideTab = 'journey';
  let guideView: GuideView | null = null;
  let guideKey = '';
  const bar = (have: number, need: number) =>
    `<span class="g-bar"><b style="width:${Math.round((100 * Math.min(have, need)) / Math.max(1, need))}%"></b></span>`;
  const paintGuide = (force = false) => {
    const v = guideView;
    if (!v || !guideSheet.classList.contains('open')) return;
    const key =
      guideTab +
      JSON.stringify(
        guideTab === 'houses'
          ? 0
          : guideTab === 'lands'
            ? v.lands
            : guideTab === 'journey'
              ? v.journey
              : v.unlocks,
      );
    if (key === guideKey && !force) return;
    guideKey = key;
    for (const b of guideSheet.querySelectorAll<HTMLElement>('[data-gtab]'))
      b.classList.toggle('on', b.dataset.gtab === guideTab);
    if (guideTab === 'houses') {
      guideBody.innerHTML = `<p class="g-lead">${esc(t.gHousesLead)}</p>
        ${NEED_LEGEND.map(
          (n) => `<article class="quest g-row"><span class="g-icon">${n.icon}</span>
            <div><h4>${esc(n.title())}</h4><p>${esc(n.text())}</p></div></article>`,
        ).join('')}
        <p class="g-lead">${esc(t.gHousesFoot)}</p>`;
      return;
    }
    if (guideTab === 'journey') {
      const j = v.journey;
      guideBody.innerHTML = `<p class="g-lead">${esc(t.gJourneyLead)}</p>
        ${j.stages
          .map(
            (st, i) =>
              (i === 0 || j.stages[i - 1]!.act !== st.act
                ? `<h5 class="g-act">${esc(t.act(st.act))}</h5>`
                : '') +
              (st.state === 'current'
                ? `<article class="quest g-next g-stage-now">
                  <p class="q-when">${esc(t.stageN(i + 1, j.stages.length))}</p>
                  <h4 class="g-stage-name">${esc(st.name)}</h4>
                  <p class="g-lead">${esc(st.line)}</p>
                  <ul class="g-reqs">${(st.objectives ?? [])
                    .map(
                      (
                        o,
                      ) => `<li class="${o.done ? 'done' : ''}"><span class="g-check">${o.done ? '✓' : ''}</span>
                        <div><b>${esc(o.text)}</b>${o.need > 1 ? `<small>${o.have}/${o.need}</small>${bar(o.have, o.need)}` : ''}</div></li>`,
                    )
                    .join('')}</ul>
                  <p class="g-reward">${esc(st.reward)}</p>
                  ${st.unlock ? `<p class="g-unlock">${esc(t.newSeed(st.unlock))}</p>` : ''}
                </article>`
                : `<div class="g-stage ${st.state}"><span class="g-check">${st.state === 'done' ? '✓' : i + 1}</span><span>${esc(st.name)}</span>${st.unlock ? `<em class="g-new">+ ${esc(st.unlock)}</em>` : ''}</div>`),
          )
          .join('')}
        ${j.finished ? `<p class="g-lead"><b>${esc(t.journeyEnd)}</b></p>` : ''}`;
      return;
    }
    if (guideTab === 'lands') {
      const l = v.lands;
      const rows = l.reqs
        .map(
          (
            r,
          ) => `<li class="${r.done ? 'done' : ''}"><span class="g-check">${r.done ? '✓' : ''}</span>
            <div><b>${esc(r.label)}</b>${r.detail ? `<small>${esc(r.detail)}</small>` : ''}${r.need > 1 ? bar(r.have, r.need) : ''}</div></li>`,
        )
        .join('');
      guideBody.innerHTML = l.none
        ? `<p class="g-lead">${esc(t.gNoLands)}</p>`
        : `<article class="quest g-next ${l.ready ? 'complete' : ''}">
            <p class="q-when">${esc(l.title)}</p>
            <p class="g-lead">${esc(l.lead)}</p>
            <ul class="g-reqs">${rows}</ul>
            <button class="pill g-sail" ${l.ready ? '' : 'disabled'}>${esc(l.ready ? t.gSail : t.gNotYet)}</button>
          </article>
          <p class="g-lead">${esc(l.foot)}</p>
          <h3 class="herb-h">${esc(t.gFound)}</h3>
          <ul class="g-found">${l.found.map((f) => `<li class="${f.special ? 'special' : ''}">${esc(f.name)}</li>`).join('')}</ul>`;
      return;
    }
    guideBody.innerHTML = v.unlocks
      .map(
        (g) =>
          `<h3 class="herb-h">${esc(g.group)}</h3>${g.items
            .map(
              (it) => `<article class="quest g-row ${it.done ? 'complete' : 'locked'}">
              <span class="g-icon">${it.icon}</span>
              <div><h4>${esc(it.name)} ${it.done ? '<em class="g-ok">✓</em>' : ''}</h4><p>${esc(it.how)}</p>${it.progress ? `<small>${esc(it.progress)}</small>` : ''}</div>
            </article>`,
            )
            .join('')}`,
      )
      .join('');
  };
  const openGuide = (open: boolean, tab?: GuideTab) => {
    if (open) closeSheets(guideSheet);
    if (tab) guideTab = tab;
    guideSheet.classList.toggle('open', open);
    guideSheet.setAttribute('aria-hidden', String(!open));
    if (open) {
      opts.onGuideOpen();
      paintGuide(true);
      intro(guideSheet);
    }
  };
  guideSheet.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    const tab = el.closest<HTMLElement>('[data-gtab]');
    if (tab) {
      guideTab = tab.dataset.gtab as GuideTab;
      paintGuide(true);
      intro(guideSheet);
    }
    if (el.closest('.g-sail:not([disabled])')) {
      openGuide(false);
      opts.onExplore();
    }
  });
  $('.close-guide').addEventListener('click', () => openGuide(false));
  $('.open-guide').addEventListener('click', () => {
    volPanel.classList.remove('open');
    volBtn.setAttribute('aria-expanded', 'false');
    openGuide(true);
  });

  // ---- Celebrations: a short film-like moment for real milestones ----
  const momentEl = $('.moment');
  const momentQueue: Moment[] = [];
  const confetti = momentEl.querySelector('.m-confetti')!;
  let momentTimer = 0;
  const closeMoment = () => {
    clearTimeout(momentTimer);
    if (!momentEl.classList.contains('show')) return;
    momentEl.classList.remove('show');
    momentEl.setAttribute('aria-hidden', 'true');
    window.setTimeout(() => {
      momentQueue.shift();
      showMoment();
    }, 500);
  };
  const showMoment = () => {
    const m = momentQueue[0];
    if (!m) return;
    momentEl.querySelector('.m-icon')!.innerHTML = m.icon;
    momentEl.querySelector('.m-title')!.textContent = m.title;
    momentEl.querySelector('.m-sub')!.textContent = m.sub;
    momentEl.querySelector('.m-prize')!.textContent = m.prize ?? '';
    confetti.innerHTML = Array.from({ length: 36 }, (_, i) => {
      const hue = [44, 350, 200, 120, 280][i % 5];
      const x = (i * 37) % 100;
      const d = (i % 7) * 0.12;
      const dur = 2.2 + ((i * 13) % 10) / 10;
      return `<i style="left:${x}%;background:hsl(${hue},80%,62%);animation-delay:${d}s;animation-duration:${dur}s;--r:${(i * 47) % 360}deg"></i>`;
    }).join('');
    momentEl.classList.remove('show');
    void (momentEl as HTMLElement).offsetWidth;
    momentEl.classList.add('show');
    momentEl.setAttribute('aria-hidden', 'false');
    momentTimer = window.setTimeout(closeMoment, 4800);
  };
  momentEl.addEventListener('click', closeMoment);

  // ---- Intro: an opening title, then a flight over the island with captions ----
  const film = $('.film');
  const filmArt = film.querySelector<HTMLElement>('.f-art')!;
  const filmText = film.querySelector<HTMLElement>('.f-text')!;
  const filmBar = film.querySelector<HTMLElement>('.f-progress b')!;
  const BEAT = 7000;
  let beat = -1;
  let beatTimer = 0;
  let introDone: (() => void) | null = null;
  const showBeat = () => {
    const sc = INTRO_SCENES[beat]!;
    filmArt.innerHTML = sc.art;
    filmText.textContent = sc.text();
    film.classList.remove('beat');
    void film.offsetWidth;
    film.classList.add('beat');
    filmBar.style.animation = 'none';
    void filmBar.offsetWidth;
    filmBar.style.animation = '';
    opts.onIntroBeat(beat);
    clearTimeout(beatTimer);
    beatTimer = window.setTimeout(nextBeat, BEAT);
  };
  const nextBeat = () => {
    if (beat < 0) return;
    if (beat >= INTRO_SCENES.length - 1) endIntro();
    else {
      beat++;
      showBeat();
    }
  };
  const enter = () => {
    if (!film.classList.contains('opening')) return;
    film.classList.remove('opening');
    film.classList.add('flight');
    root.classList.add('cinema');
    opts.onIntroEnter();
    beat = 0;
    showBeat();
  };
  const endIntro = () => {
    clearTimeout(beatTimer);
    beat = -1;
    film.classList.remove('flight', 'opening', 'beat');
    film.classList.add('closing');
    root.classList.remove('cinema');
    setTimeout(() => {
      film.classList.remove('show', 'closing');
      film.setAttribute('aria-hidden', 'true');
    }, 900);
    const d = introDone;
    introDone = null;
    opts.onIntroEnd();
    d?.();
  };
  film.querySelector('.f-enter')!.addEventListener('click', (e) => {
    e.stopPropagation();
    enter();
  });
  film.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.f-skip')) return;
    if (film.classList.contains('opening')) {
      // A tap during the opening jumps to its end, a second one enters.
      if (!film.classList.contains('ready')) film.classList.add('ready', 'hurry');
      else enter();
      return;
    }
    nextBeat();
  });
  film.querySelector('.f-skip')!.addEventListener('click', (e) => {
    e.stopPropagation();
    if (film.classList.contains('opening')) opts.onIntroEnter();
    endIntro();
  });
  function playIntro(done: () => void) {
    clearTimeout(brandTimer);
    brand.classList.add('gone');
    closeSheets(film);
    introDone = done;
    beat = -1;
    film.classList.remove('flight', 'closing', 'beat', 'ready', 'hurry');
    void film.offsetWidth;
    // The night comes down at once, without a fade, so the island is not glimpsed first.
    film.classList.add('instant', 'show', 'opening');
    void film.offsetWidth;
    requestAnimationFrame(() => film.classList.remove('instant'));
    film.setAttribute('aria-hidden', 'false');
    opts.onIntroOpen();
    // The tap-to-enter appears once the title has grown.
    setTimeout(() => film.classList.add('ready'), 4600);
  }
  $('.replay-intro').addEventListener('click', () => {
    volPanel.classList.remove('open');
    volBtn.setAttribute('aria-expanded', 'false');
    playIntro(() => undefined);
  });
  // Restart: a second tap within a few seconds confirms.
  const restartBtn = $('.restart-world');
  let restartArmed = 0;
  restartBtn.addEventListener('click', () => {
    const label = restartBtn.querySelector('span')!;
    if (restartArmed) {
      clearTimeout(restartArmed);
      restartArmed = 0;
      restartBtn.classList.remove('armed');
      label.textContent = t.restartWorld;
      volPanel.classList.remove('open');
      volBtn.setAttribute('aria-expanded', 'false');
      opts.onRestart();
      return;
    }
    restartBtn.classList.add('armed');
    label.textContent = t.restartConfirm;
    restartArmed = window.setTimeout(() => {
      restartArmed = 0;
      restartBtn.classList.remove('armed');
      label.textContent = t.restartWorld;
    }, 3500);
  });

  const openHerb = (open: boolean) => {
    if (open) closeSheets(herbSheet);
    herbSheet.classList.toggle('open', open);
    herbSheet.setAttribute('aria-hidden', String(!open));
    if (open) {
      opts.onHerbOpen();
      herbKey = '';
      paintHerb();
      intro(herbSheet);
    }
  };
  function closeSheets(except: HTMLElement) {
    for (const el of [diary, qsheet, herbSheet, guideSheet, townSheet])
      if (el !== except && el.classList.contains('open')) {
        el.classList.remove('open');
        el.setAttribute('aria-hidden', 'true');
      }
  }
  $('.open-herb').addEventListener('click', () => openHerb(!herbSheet.classList.contains('open')));

  // ---- The village: projects, shops, people, animals ----
  const townSheet = $('.villagesheet');
  const townBody = $('.village-body');
  let townTab: TownTab = 'projects';
  let townView: TownView | null = null;
  let townKey = '';
  const paintTownSheet = (force = false) => {
    if (!townView) return;
    const html = paintTown(townView, townTab);
    if (!force && html === townKey) return;
    townKey = html;
    townBody.innerHTML = html;
    townSheet
      .querySelectorAll<HTMLElement>('[data-vtab]')
      .forEach((b) => b.classList.toggle('on', b.dataset.vtab === townTab));
  };
  const openTown = (open: boolean, tab?: TownTab) => {
    if (open) closeSheets(townSheet);
    if (tab) townTab = tab;
    townSheet.classList.toggle('open', open);
    townSheet.setAttribute('aria-hidden', String(!open));
    if (open) {
      opts.onVillageOpen();
      paintTownSheet(true);
      intro(townSheet);
    }
  };
  townSheet.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    const tab = el.closest<HTMLElement>('[data-vtab]');
    if (tab) {
      townTab = tab.dataset.vtab as TownTab;
      paintTownSheet(true);
      intro(townSheet);
      return;
    }
    const start = el.closest<HTMLElement>('[data-start]');
    if (start) {
      openTown(false);
      opts.onStartProject(start.dataset.start!);
      return;
    }
    if (el.closest('[data-give]:not([disabled])')) opts.onDonate();
    const d = el.closest<HTMLElement>('[data-deliver]:not([disabled])');
    if (d) opts.onDeliver(d.dataset.deliver!);
  });
  $('.open-village').addEventListener('click', () =>
    openTown(!townSheet.classList.contains('open')),
  );
  $('.close-village').addEventListener('click', () => openTown(false));
  $('.close-herb').addEventListener('click', () => openHerb(false));

  // View: plan view toggles; rotate turns a quarter (long press turns the other way).
  const planBtn = $('.view-plan');
  let planOn = false;
  const setPlan = (on: boolean) => {
    planOn = on;
    planBtn.classList.toggle('on', on);
    planBtn.setAttribute('aria-pressed', String(on));
  };
  planBtn.addEventListener('click', () => {
    setPlan(!planOn);
    opts.onPlan(planOn);
  });
  const rotBtn = $('.view-rotate');
  let rotHold = 0;
  let rotLong = false;
  rotBtn.addEventListener('pointerdown', () => {
    rotLong = false;
    rotHold = window.setTimeout(() => {
      rotLong = true;
      opts.onRotate(-1);
      rotBtn.classList.add('spin-back');
      setTimeout(() => rotBtn.classList.remove('spin-back'), 500);
    }, 450);
  });
  const rotEnd = () => clearTimeout(rotHold);
  rotBtn.addEventListener('pointerup', rotEnd);
  rotBtn.addEventListener('pointerleave', rotEnd);
  rotBtn.addEventListener('click', () => {
    if (rotLong) return;
    opts.onRotate(1);
    rotBtn.classList.add('spin');
    setTimeout(() => rotBtn.classList.remove('spin'), 500);
  });

  $('.open-photo').addEventListener('click', () => {
    volPanel.classList.remove('open');
    volBtn.setAttribute('aria-expanded', 'false');
    setPhoto(true);
  });
  $('.close-photo').addEventListener('click', () => setPhoto(false));
  $('.shutter').addEventListener('click', () => {
    const flash = $('.flash');
    flash.classList.remove('go');
    void flash.offsetWidth;
    flash.classList.add('go');
    opts.onShoot();
  });
  // Saving a photo goes through the host when inside Claude, a plain link elsewhere.
  $<HTMLButtonElement>('.download').addEventListener('click', () => {
    const url = preview.querySelector('img')!.src;
    void offerFile(
      `germoglio-${new Date().toISOString().slice(0, 10)}.jpg`,
      dataUrlToBlob(url, 'image/jpeg'),
      'image/jpeg',
    );
  });
  $('.close-preview').addEventListener('click', () => {
    preview.classList.remove('show');
    preview.setAttribute('aria-hidden', 'true');
  });

  // ---- Welcome back ----
  const welcomeEl = $('.welcome');
  $('.close-welcome').addEventListener('click', () => {
    welcomeEl.classList.remove('show');
    welcomeEl.setAttribute('aria-hidden', 'true');
  });

  // Cards rise in when a panel opens or changes tab, not on every refresh.
  const introTimers = new WeakMap<HTMLElement, number>();
  function intro(el: HTMLElement) {
    el.classList.remove('intro');
    void el.offsetWidth;
    el.classList.add('intro');
    clearTimeout(introTimers.get(el));
    introTimers.set(
      el,
      window.setTimeout(() => el.classList.remove('intro'), 800),
    );
  }

  // ---- Sky pill ----
  const skyEl = $('.sky');
  const skyText = $('.sky-text');
  const skyWeather = $('.sky-weather');
  let skyKey = '';

  let tool: Tool = { type: 'seed', kind: 'moss' };
  let confirmTimer = 0;
  let inspectTimer = 0;
  const counts: Partial<Record<SeedKind, number>> = {};

  const ind = $('.tool-ind');
  const toolOf = (b: HTMLButtonElement): Tool => {
    const kind = b.dataset.seed as SeedKind | undefined;
    return kind
      ? { type: 'seed', kind }
      : b.hasAttribute('data-dig')
        ? { type: 'dig' }
        : b.hasAttribute('data-path')
          ? { type: 'path' }
          : { type: 'water' };
  };
  const isOn = (b: HTMLButtonElement) => {
    const bt = toolOf(b);
    if (!tool || !bt) return false;
    if (bt.type === 'seed') return tool.type === 'seed' && tool.kind === bt.kind;
    return tool.type === bt.type;
  };
  // A soft pill slides under the chosen seed; water and shovel keep their own, as they stay pinned.
  const moveIndicator = (smooth = true) => {
    const b = buttons.find((x) => isOn(x) && x.dataset.seed);
    ind.classList.toggle('hidden', !b);
    if (!b) return;
    if (!smooth) ind.classList.add('instant');
    ind.style.transform = `translate3d(${b.offsetLeft}px, ${b.offsetTop - 6}px, 0)`;
    ind.style.width = `${b.offsetWidth}px`;
    ind.style.height = `${b.offsetHeight}px`;
    if (!smooth) requestAnimationFrame(() => ind.classList.remove('instant'));
  };
  const refreshTools = (smooth = true) => {
    for (const b of buttons) {
      const on = isOn(b);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    }
    moveIndicator(smooth);
  };
  requestAnimationFrame(() => refreshTools(false));
  // Seeds that scroll under the pinned watering can and shovel fade, badge and all.
  let underObs: IntersectionObserver | null = null;
  const watchUnder = () => {
    underObs?.disconnect();
    if (typeof IntersectionObserver === 'undefined') return;
    const water = buttons.find((x) => x.hasAttribute('data-water'))!;
    const bar = water.parentElement!;
    const sep = bar.querySelector('.sep')!;
    const cover = bar.getBoundingClientRect().right - sep.getBoundingClientRect().right;
    underObs = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          (e.target as HTMLElement).classList.toggle('under', e.intersectionRatio < 0.5);
      },
      { root: bar, rootMargin: `20px -${Math.round(cover)}px 20px 0px`, threshold: [0, 0.5, 1] },
    );
    for (const b of buttons) if (b.dataset.seed) underObs.observe(b);
  };
  requestAnimationFrame(watchUnder);
  window.addEventListener('resize', () => requestAnimationFrame(watchUnder));
  window.addEventListener('resize', () => moveIndicator(false));

  const choose = (next: Tool, b?: HTMLButtonElement) => {
    const same = !!next && !!tool && JSON.stringify(next) === JSON.stringify(tool);
    tool = same ? null : next;
    refreshTools();
    opts.onToolChange(tool);
    navigator.vibrate?.(5);
    if (b && tool) {
      b.classList.remove('pick');
      void b.offsetWidth;
      b.classList.add('pick');
      b.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  };
  for (const b of buttons) b.addEventListener('click', () => choose(toolOf(b), b));

  newBtn.addEventListener('click', () => {
    if (opts.hasProgress() && !chip.classList.contains('confirming')) {
      chip.classList.add('confirming');
      clearTimeout(confirmTimer);
      confirmTimer = window.setTimeout(() => chip.classList.remove('confirming'), 2600);
      return;
    }
    chip.classList.remove('confirming');
    newBtn.classList.remove('spin');
    void newBtn.offsetWidth; // restart the animation
    newBtn.classList.add('spin');
    opts.onNewIsland();
  });

  const fillInspect = (info: Inspect) => {
    $('.i-title').textContent = info.title;
    $('.i-sub').textContent = info.subtitle;
    $('.i-status').textContent = info.status;
    inspectEl.style.setProperty('--hue', String(info.hue));
    root
      .querySelectorAll('.i-stages i')
      .forEach((el, k) => el.classList.toggle('done', k <= info.stage));
    $('.i-bar b').style.width = `${Math.round(info.moisture * 100)}%`;
  };
  const placeInspect = (at: { x: number; y: number }) => {
    const w = inspectEl.offsetWidth || 180;
    const x = Math.max(10, Math.min(window.innerWidth - w - 10, at.x - w / 2));
    const y = Math.max(70, at.y - inspectEl.offsetHeight - 70);
    inspectEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  return {
    setPlan,
    setTown(v, badge) {
      townView = v;
      const lvl = $('.open-village .lvl');
      lvl.textContent = badge ? String(badge) : '';
      lvl.classList.toggle('show', badge > 0);
      if (townSheet.classList.contains('open')) paintTownSheet();
    },
    openTown(tab) {
      openTown(true, tab);
    },
    armSite(id, label) {
      tool = { type: 'site', id };
      refreshTools();
      opts.onToolChange(tool);
      note(label, 'soft');
    },
    setSeed(c) {
      code.classList.add('swap');
      setTimeout(
        () => {
          code.textContent = c;
          code.classList.remove('swap');
        },
        code.textContent ? 220 : 0,
      );
    },
    dismissHint() {
      clearTimeout(brandTimer);
      brand.classList.add('gone');
    },
    setPouch(pouch) {
      for (const b of buttons) {
        const k = b.dataset.seed as SeedKind | undefined;
        if (!k) continue;
        const el = b.querySelector('.count')!;
        if (counts[k] !== pouch[k]) {
          el.textContent = String(pouch[k]);
          if (counts[k] !== undefined) {
            b.classList.remove('bump');
            void b.offsetWidth;
            b.classList.add('bump');
          }
          counts[k] = pouch[k];
        }
        b.classList.toggle('empty', pouch[k] <= 0);
      }
    },
    tool: () => tool,
    celebrate(m) {
      momentQueue.push(m);
      if (momentQueue.length === 1) showMoment();
    },
    playIntro(done) {
      playIntro(done);
    },
    setGuide(v) {
      guideView = v;
      paintGuide();
    },
    openGuide(tab) {
      openGuide(true, tab);
    },
    setHerbarium(v) {
      herbView = v;
      const seen = v.pages.filter((p) => p.seen).length;
      $('.open-herb .lvl').textContent = String(seen);
      paintHerb();
    },
    selectTool(key) {
      if (key === 'none') {
        if (tool) choose(tool);
        return;
      }
      const b =
        key === 'water'
          ? buttons.find((x) => x.hasAttribute('data-water'))
          : key === 'dig'
            ? buttons.find((x) => x.hasAttribute('data-dig'))
            : buttons.filter((x) => x.dataset.seed && !x.classList.contains('locked'))[key];
      if (!b) return;
      const next = toolOf(b);
      if (JSON.stringify(next) !== JSON.stringify(tool)) choose(next, b);
    },
    toast(msg) {
      note(msg, 'soft');
    },
    flyReward(from, kind, amount, pouch) {
      const target = root.querySelector<HTMLElement>(`[data-seed="${kind}"]`)!;
      const r = target.getBoundingClientRect();
      const to = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      for (let i = 0; i < amount; i++) {
        const dot = document.createElement('span');
        dot.className = 'fly';
        dot.innerHTML = SEED_ICON[kind];
        root.appendChild(dot);
        const mid = { x: (from.x + to.x) / 2 + (i - 0.5) * 30, y: Math.min(from.y, to.y) - 90 };
        const anim = dot.animate(
          [
            { transform: `translate(${from.x}px, ${from.y}px) scale(0.2)`, opacity: 0 },
            {
              transform: `translate(${from.x}px, ${from.y - 30}px) scale(1)`,
              opacity: 1,
              offset: 0.2,
            },
            { transform: `translate(${mid.x}px, ${mid.y}px) scale(0.9)`, offset: 0.55 },
            { transform: `translate(${to.x}px, ${to.y}px) scale(0.5)`, opacity: 0.6 },
          ],
          { duration: 1100 + i * 140, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', delay: i * 120 },
        );
        anim.onfinish = () => {
          dot.remove();
          if (i === amount - 1) this.setPouch(pouch);
        };
      }
      const plus = document.createElement('span');
      plus.className = 'plus';
      plus.textContent = t.gained(amount);
      plus.style.left = `${from.x}px`;
      plus.style.top = `${from.y - 40}px`;
      root.appendChild(plus);
      setTimeout(() => plus.remove(), 1600);
    },
    showInspect(info, at) {
      fillInspect(info);
      placeInspect(at);
      inspectEl.classList.add('show');
      clearTimeout(inspectTimer);
      inspectTimer = window.setTimeout(() => inspectEl.classList.remove('show'), 4500);
    },
    moveInspect(info, at) {
      if (!inspectEl.classList.contains('show')) return;
      if (info) fillInspect(info);
      placeInspect(at);
    },
    hideInspect() {
      inspectEl.classList.remove('show');
    },
    inspecting: () => inspectEl.classList.contains('show'),
    setSky(clock) {
      const isNight = clock.daylight < 0.35;
      skyEl.classList.toggle('night', isNight);
      const w = clock.weather.intensity > 0.15 ? clock.weather.kind : 'clear';
      const key = `${clock.day}|${clock.season}|${w}`;
      if (key === skyKey) return;
      skyKey = key;
      skyText.textContent = `${t.day(clock.day)} · ${t.seasons[clock.season]}`;
      skyWeather.innerHTML = w === 'clear' ? '' : SKY_ICON[w];
      skyWeather.title = t.weather[w];
      skyWeather.setAttribute('aria-label', t.weather[w]);
    },
    setVitality(progress, lands) {
      vitalBar.style.width = `${Math.round(progress * 100)}%`;
      vitalBtn.classList.toggle('full', progress >= 0.999);
      const label = t.lands(lands);
      if (vitalText.textContent !== label) vitalText.textContent = label;
    },
    announce(title, detail) {
      // Big news waits its turn instead of covering the last one.
      bannerQueue.push([title, detail]);
      if (bannerQueue.length === 1) showBanner();
    },
    caption(text) {
      note(text, 'info');
    },
    setSeasonal(label, tone) {
      const key = `${label}|${tone}`;
      if (key === seasonLabel) return;
      seasonLabel = key;
      seasonSlot.innerHTML = label
        ? `<div class="wish season-chip ${tone}"><span>${esc(label)}</span></div>`
        : '';
    },
    setPlaying(label) {
      if ((label ?? '') === playLabel) return;
      playLabel = label ?? '';
      playSlot.innerHTML = label
        ? `<div class="wish play-chip"><span>${esc(label)}</span><button class="pill" data-leave>${esc(t.leaveDaily)}</button></div>`
        : '';
    },
    setDaily(v) {
      const key = JSON.stringify(v);
      if (key === dailyKey) return;
      dailyKey = key;
      dailyEl.innerHTML = v
        ? `<article class="quest daily-card"><p class="q-when">${esc(t.dailyTitle)} · ${esc(v.date)}</p>
            <p class="q-text">${esc(v.goal)}</p>
            <p class="q-small">${esc(v.seeds)}${v.best !== null ? ` · ${esc(t.dailyBest(v.best))}` : ''}</p>
            <button class="pill" data-daily ${v.playing ? 'disabled' : ''}>${esc(v.best !== null ? t.dailyAgain : t.dailyPlay)}</button></article>`
        : '';
    },
    setJourney(v) {
      const key = JSON.stringify(v);
      if (key === journeyKey) return;
      journeyKey = key;
      journeySlot.innerHTML = v
        ? `<button class="wish journey-chip"><span class="j-step">${v.step}</span><span class="j-text"><b>${esc(v.name)}</b><small>${esc(v.next)}</small></span><span class="j-dots">${v.dots
            .map((d) => `<i class="${d ? 'on' : ''}"></i>`)
            .join('')}</span></button>`
        : '';
    },
    setLandChip(label) {
      if ((label ?? '') === landLabel) return;
      landLabel = label ?? '';
      landSlot.innerHTML = label
        ? `<button class="wish land-chip">${WISH}<span>${esc(label)}</span></button>`
        : '';
    },
    setBoat(label) {
      boatSlot.innerHTML = label
        ? `<button class="wish boat-chip"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 16h16l-2.5 4h-11z" fill="hsl(20,40%,42%)"/><path d="M11 4v11H5z" fill="hsl(200,60%,60%)"/><path d="M12.5 6v9H18z" fill="#fff" stroke="hsl(200,30%,60%)"/></svg><span>${esc(label)}</span></button>`
        : '';
      if (!label) closeTrade();
    },
    showTrade(v) {
      tradeView = v;
      paintTrade();
      tradeEl.classList.add('show');
      tradeEl.setAttribute('aria-hidden', 'false');
    },
    updateTrade(v) {
      if (!v) {
        closeTrade();
        return;
      }
      tradeView = v;
      if (tradeEl.classList.contains('show')) paintTrade();
    },
    setWishes(wishes) {
      wishList = wishes;
      wishBox.innerHTML = wishes
        .map(
          (w) =>
            `<button class="wish" data-wish="${w.id}" title="${esc(wishLine(w.wish, w.line))}">${WISH}<span>${esc(wishLine(w.wish, w.line))}</span></button>`,
        )
        .join('');
    },
    setDiary(entries, seen) {
      diaryEntries = entries;
      diarySeen = seen;
      if (diary.classList.contains('open')) paintDiary();
    },
    welcome(lines, title) {
      welcomeEl.querySelector('h2')!.textContent = title ?? t.welcome;
      welcomeEl.querySelector('ul')!.innerHTML = lines.map((l) => `<li>${esc(l)}</li>`).join('');
      welcomeEl.classList.add('show');
      welcomeEl.setAttribute('aria-hidden', 'false');
    },
    setVillage(v) {
      villageView = v;
      paintVillage();
    },
    showPhoto(url) {
      preview.querySelector('img')!.src = url;
      preview.classList.add('show');
      preview.setAttribute('aria-hidden', 'false');
    },
    setDiscovered(found, announce = false) {
      for (const b of buttons) {
        const k = b.dataset.seed as SeedKind | undefined;
        if (!k || BASE_SEEDS.includes(k)) continue;
        const was = !b.classList.contains('locked');
        const now = found.has(k);
        b.classList.toggle('locked', !now);
        if (now && !was && announce) {
          b.classList.add('fresh');
          setTimeout(() => b.classList.remove('fresh'), 2400);
          b.scrollIntoView?.({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
          this.toast(t.discovered(seedName(k)));
        }
      }
      moveIndicator();
      setTimeout(() => moveIndicator(), 480);
    },
  };
}
