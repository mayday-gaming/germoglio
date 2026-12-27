import type { SimSave } from '../sim/sim';

/** localStorage can be missing or throw (private mode, sandboxed frames): never let it break the game. */
const KEY = (seed: string) => `germoglio:world:${seed}`;
const LAST = 'germoglio:last';

export function loadWorld(seed: string): SimSave | null {
  try {
    const raw = localStorage.getItem(KEY(seed));
    return raw ? (JSON.parse(raw) as SimSave) : null;
  } catch {
    return null;
  }
}

export function saveWorld(save: SimSave) {
  try {
    localStorage.setItem(KEY(save.seedCode), JSON.stringify(save));
    localStorage.setItem(LAST, save.seedCode);
  } catch {
    // Nothing to do: the world simply won't persist here.
  }
}

export function lastSeed(): string | null {
  try {
    return localStorage.getItem(LAST);
  } catch {
    return null;
  }
}

/** Forget one island's save (start it over). */
export function forgetWorld(seed: string) {
  try {
    localStorage.removeItem(KEY(seed));
  } catch {
    // Nothing stored anyway.
  }
}

/** Small one-off flags (hints already shown). */
export function loadFlag(name: string): boolean {
  try {
    return localStorage.getItem(`germoglio:flag:${name}`) === '1';
  } catch {
    return false;
  }
}

export function saveFlag(name: string) {
  try {
    localStorage.setItem(`germoglio:flag:${name}`, '1');
  } catch {
    /* ignore */
  }
}
