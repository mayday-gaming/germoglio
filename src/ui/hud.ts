import { t } from '../i18n';
import { BASE_SEEDS, SEED_ORDER, SEEDS, type SeedKind } from '../sim/data/seeds';
import type { AudioSettings } from '../audio/engine';
import type { Clock } from '../sim/clock';
import { SEED_ICON, SKY_ICON, SPEAKER, WATERING_CAN } from './icons';

export type Tool = { type: 'seed'; kind: SeedKind } | { type: 'water' } | null;

export interface Inspect {
  title: string;
  subtitle: string;
  stage: number;
  moisture: number;
  status: string;
  hue: number;
}

export interface Hud {
  setSeed: (code: string) => void;
  dismissHint: () => void;
  setPouch: (pouch: Record<SeedKind, number>) => void;
  tool: () => Tool;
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
}

interface HudOptions {
  onNewIsland: () => void;
  hasProgress: () => boolean;
  onToolChange: (tool: Tool) => void;
  audio: AudioSettings;
  onAudioChange: (s: Partial<AudioSettings>) => void;
}

/** Quiet overlay: title, world seed, the seed pouch, toasts and the inspect card. */
export function createHud(root: HTMLElement, opts: HudOptions): Hud {
  root.innerHTML = `
    <header class="brand">
      <h1>${t.title}</h1>
      <p>${t.subtitle}</p>
    </header>
    <div class="seed-chip" title="${t.seed}">
      <span class="seed-label">${t.seed}</span>
      <span class="seed-code"></span>
      <button class="icon-btn new-island" aria-label="${t.newIsland}" title="${t.newIsland}">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <span class="confirm">${t.confirmNew}</span>
    </div>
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
    <div class="banner" role="status" aria-live="polite"><strong></strong><span></span></div>
    <div class="sound">
      <button class="icon-btn mute" aria-label="${t.mute}" title="${t.mute}"></button>
      <button class="icon-btn open-vol" aria-label="${t.soundSettings}" title="${t.soundSettings}" aria-expanded="false">${SPEAKER.sliders}</button>
      <div class="vol" role="group" aria-label="${t.soundSettings}">
        <label for="vol-music">${t.music}</label>
        <input id="vol-music" type="range" min="0" max="100" step="1" />
        <label for="vol-sfx">${t.effects}</label>
        <input id="vol-sfx" type="range" min="0" max="100" step="1" />
      </div>
    </div>
    <p class="hint">${t.hint}</p>
    <p class="toast" role="status" aria-live="polite"></p>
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
        ) => `<button class="tool" data-seed="${k}" aria-label="${SEEDS[k].name}" title="${SEEDS[k].name}">
          ${SEED_ICON[k]}<span class="count">0</span></button>`,
      ).join('')}
      <span class="sep"></span>
      <button class="tool" data-water aria-label="${t.water}" title="${t.water}">${WATERING_CAN}</button>
    </nav>
  `;
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const code = $('.seed-code');
  const newBtn = $<HTMLButtonElement>('.new-island');
  const chip = $('.seed-chip');
  const hint = $('.hint');
  const toastEl = $('.toast');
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
    muteBtn.innerHTML = muted ? SPEAKER.off : SPEAKER.on;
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
  volBtn.addEventListener('click', () => {
    const open = !volPanel.classList.contains('open');
    volPanel.classList.toggle('open', open);
    volBtn.setAttribute('aria-expanded', String(open));
  });
  musicIn.addEventListener('input', () =>
    opts.onAudioChange({ music: Number(musicIn.value) / 100 }),
  );
  sfxIn.addEventListener('input', () => opts.onAudioChange({ sfx: Number(sfxIn.value) / 100 }));

  // ---- Vitality ----
  const vitalBtn = $<HTMLButtonElement>('.vital');
  const vitalBar = $('.vital-bar b');
  const vitalText = $('.vital-text');
  const banner = $('.banner');
  let bannerTimer = 0;
  vitalBtn.addEventListener('click', () => {
    clearTimeout(toastTimer);
    toastEl.textContent = t.vitalityHint;
    toastEl.classList.add('show');
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 4200);
  });

  // ---- Sky pill ----
  const skyEl = $('.sky');
  const skyText = $('.sky-text');
  const skyWeather = $('.sky-weather');
  let skyKey = '';

  let tool: Tool = { type: 'seed', kind: 'moss' };
  let confirmTimer = 0;
  let toastTimer = 0;
  let inspectTimer = 0;
  const counts: Partial<Record<SeedKind, number>> = {};

  const refreshTools = () => {
    for (const b of buttons) {
      const on =
        (tool?.type === 'seed' && b.dataset.seed === tool.kind) ||
        (tool?.type === 'water' && b.hasAttribute('data-water'));
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    }
  };
  refreshTools();

  for (const b of buttons) {
    b.addEventListener('click', () => {
      const kind = b.dataset.seed as SeedKind | undefined;
      const next: Tool = kind ? { type: 'seed', kind } : { type: 'water' };
      const same =
        (tool?.type === 'seed' && next.type === 'seed' && tool.kind === next.kind) ||
        (tool?.type === 'water' && next.type === 'water');
      tool = same ? null : next;
      refreshTools();
      opts.onToolChange(tool);
      navigator.vibrate?.(5);
    });
  }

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
      hint.classList.add('gone');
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
    toast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2200);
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
      banner.querySelector('strong')!.textContent = title;
      banner.querySelector('span')!.textContent = detail;
      banner.classList.add('show');
      clearTimeout(bannerTimer);
      bannerTimer = window.setTimeout(() => banner.classList.remove('show'), 5200);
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
          this.toast(t.discovered(SEEDS[k].name));
        }
      }
    },
  };
}
