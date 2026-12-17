import { t } from '../i18n';

export interface Hud {
  setSeed: (code: string) => void;
  dismissHint: () => void;
}

/** Minimal, quiet overlay: title, world seed, new-island button and a fading hint. */
export function createHud(root: HTMLElement, onNewIsland: () => void): Hud {
  root.innerHTML = `
    <header class="brand">
      <h1>${t.title}</h1>
      <p>${t.subtitle}</p>
    </header>
    <div class="seed-chip" title="${t.seed}">
      <span class="seed-label">${t.seed}</span>
      <span class="seed-code"></span>
      <button class="icon-btn" aria-label="${t.newIsland}" title="${t.newIsland}">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>
    <p class="hint">${t.hint}</p>
  `;
  const code = root.querySelector<HTMLElement>('.seed-code')!;
  const btn = root.querySelector<HTMLButtonElement>('.icon-btn')!;
  const hint = root.querySelector<HTMLElement>('.hint')!;
  requestAnimationFrame(() => root.classList.add('ready'));

  btn.addEventListener('click', () => {
    btn.classList.remove('spin');
    void btn.offsetWidth; // restart the animation
    btn.classList.add('spin');
    onNewIsland();
  });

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
  };
}
