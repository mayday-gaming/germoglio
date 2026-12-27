/** Player settings that are not about sound (sound lives in the audio engine). */
export type Quality = 'auto' | 'high' | 'light';
export type Lang = 'it' | 'en';

export interface Settings {
  quality: Quality;
  /** null = follow the system preference. */
  reducedMotion: boolean | null;
  lang: Lang;
  /** Pollen bubbles fly to the pouch by themselves. */
  autoCollect: boolean;
}

const KEY = 'germoglio:settings';
const DEFAULTS: Settings = { quality: 'auto', reducedMotion: null, lang: 'it', autoCollect: true };

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) } : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Applied for this visit only.
  }
}
