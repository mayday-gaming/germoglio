import { hash2 } from '../core/rng';

/**
 * World clock, derived purely from the simulation tick: no hidden state,
 * so saves, offline growth and tests all agree on what time it is.
 */
export const TICKS_PER_SECOND = 20;
/** Real seconds in one in-game day. */
export const DAY_SECONDS = 360;
/** In-game days per season. */
export const SEASON_DAYS = 4;
/** A new world starts in the morning, not at midnight. */
const START_TIME = 0.3;
/** Weather changes in chunks of this many seconds. */
export const WEATHER_SECONDS = 150;
/** Seconds weather takes to fade in and out at the edges of a chunk. */
const WEATHER_FADE = 25;

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
export type WeatherKind = 'clear' | 'cloudy' | 'rain' | 'snow' | 'breeze';

export interface Weather {
  kind: WeatherKind;
  /** 0..1, already faded at the edges of the weather chunk. */
  intensity: number;
}

export interface Clock {
  /** Fraction of the day: 0 midnight, 0.25 sunrise, 0.5 noon, 0.75 sunset. */
  timeOfDay: number;
  /** 0 at night, 1 at full day, smooth at dawn and dusk. */
  daylight: number;
  /** Day counter starting at 1. */
  day: number;
  season: Season;
  seasonIndex: number;
  /** Progress through the current season, 0..1. */
  seasonT: number;
  weather: Weather;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function daylightAt(timeOfDay: number) {
  // Dawn 0.2→0.3, dusk 0.7→0.8.
  return smooth(0.2, 0.3, timeOfDay) * (1 - smooth(0.7, 0.8, timeOfDay));
}

/** Chances of each weather by season: [clear, cloudy, rain, snow, breeze]. */
const WEATHER_TABLE: Record<Season, number[]> = {
  spring: [0.45, 0.2, 0.3, 0, 0.05],
  summer: [0.7, 0.15, 0.12, 0, 0.03],
  autumn: [0.3, 0.25, 0.25, 0, 0.2],
  winter: [0.35, 0.25, 0.05, 0.35, 0],
};
const KINDS: WeatherKind[] = ['clear', 'cloudy', 'rain', 'snow', 'breeze'];

export function weatherKind(chunk: number, seasonName: Season, seed: number): WeatherKind {
  const r = hash2(chunk, 0x77, seed);
  let acc = 0;
  const table = WEATHER_TABLE[seasonName];
  for (let i = 0; i < table.length; i++) {
    acc += table[i]!;
    if (r < acc) return KINDS[i]!;
  }
  return 'clear';
}

export function clockAt(tick: number, seed: number): Clock {
  const seconds = tick / TICKS_PER_SECOND;
  const days = seconds / DAY_SECONDS + START_TIME;
  const timeOfDay = days - Math.floor(days);
  const dayIndex = Math.floor(days);
  const seasonPos = days / SEASON_DAYS;
  const seasonIndex = Math.floor(seasonPos) % 4;
  const season = SEASONS[seasonIndex]!;

  const chunk = Math.floor(seconds / WEATHER_SECONDS);
  const within = seconds - chunk * WEATHER_SECONDS;
  const kind = weatherKind(chunk, season, seed);
  const strength = 0.55 + 0.45 * hash2(chunk, 0x99, seed);
  const fade =
    smooth(0, WEATHER_FADE, within) *
    (1 - smooth(WEATHER_SECONDS - WEATHER_FADE, WEATHER_SECONDS, within));
  return {
    timeOfDay,
    daylight: daylightAt(timeOfDay),
    day: dayIndex + 1,
    season,
    seasonIndex,
    seasonT: seasonPos - Math.floor(seasonPos),
    weather: { kind, intensity: kind === 'clear' ? 0 : strength * fade },
  };
}

/** How fast things grow in each season. */
export const SEASON_GROWTH: Record<Season, number> = {
  spring: 1.25,
  summer: 1,
  autumn: 0.85,
  winter: 0.6,
};

/** Tick at which a given day (1-based) reaches a given time of day. Handy for debugging and tests. */
export function tickFor(day: number, timeOfDay: number) {
  return Math.max(
    0,
    Math.round((day - 1 + timeOfDay - START_TIME) * DAY_SECONDS * TICKS_PER_SECOND),
  );
}
