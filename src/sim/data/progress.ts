/**
 * How alive the village is, and how alive it must be for the fog to lift.
 * Plain numbers, tuned for "a new land every 10–20 minutes of play".
 */
export const VITALITY = {
  /** Points per plant by stage (sprout, young, grown, mature). */
  stage: [0.2, 0.5, 1, 2],
  /** Bonus for plants with a combination shape (arch, bridge, beacon…). */
  form: 1.5,
  /** Bonus for a mature rare plant (bell tower, windmill, lighthouse). */
  rare: 3,
};

/** Vitality needed for the k-th new land (k = 0 for the first one). */
export const revealThreshold = (k: number) => Math.round(22 * Math.pow(1.5, k));
