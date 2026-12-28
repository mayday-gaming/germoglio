import type { Season } from '../sim/clock';
import type { FormId } from '../sim/data/combos';
import type { SeedKind } from '../sim/data/seeds';
import type { Plant } from '../sim/sim';
import { defaultFormCtx } from './forms';
import { TILE_H, TILE_W } from './iso';
import { hsl, LEAF_HUE } from './palette';
import { setRoofSnow } from './shapes';
import { formFor } from './specials';

/**
 * Small pictures for the herbarium, drawn with the same shapes as the game.
 * Pages not found yet become soft silhouettes.
 */

const W = 112;
const H = 100;
const cache = new Map<string, string>();

const FORM_PLANT: Record<FormId, { kind: SeedKind; base?: SeedKind; water?: boolean }> = {
  arch: { kind: 'stone' },
  bridge: { kind: 'wood', water: true },
  pier: { kind: 'wood', water: true },
  flowery: { kind: 'glass' },
  greenroof: { kind: 'wood' },
  stonehouse: { kind: 'wood', base: 'stone' },
  beacon: { kind: 'glass', base: 'stone' },
  treehouse: { kind: 'wood', base: 'tree' },
  park: { kind: 'flowers' },
  pergola: { kind: 'wood' },
  grotto: { kind: 'stone' },
  marsh: { kind: 'water' },
  chalet: { kind: 'wood', base: 'pine' },
};

export function herbThumb(id: string, seen: boolean): string {
  const key = `${id}|${seen}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const scale = 2;
  const c = document.createElement('canvas');
  c.width = W * scale;
  c.height = H * scale;
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  const [kind, what] = id.split(':') as [string, string];
  let season: Season = 'summer';
  let plant: Plant;
  let water = false;
  if (kind === 'seed') plant = fake(what as SeedKind);
  else if (kind === 'ancient') plant = fake(what as SeedKind);
  else if (kind === 'tree') {
    plant = fake('tree');
    season = what as Season;
  } else {
    const def = FORM_PLANT[what as FormId];
    plant = fake(def.kind);
    plant.form = what as FormId;
    plant.base = def.base;
    water = !!def.water;
  }
  const f = defaultFormCtx();
  f.variant = 1;
  f.season = season;
  f.leafHue = LEAF_HUE[season];
  f.snow = season === 'winter' ? 0.8 : 0;
  f.greenRoof = plant.form === 'greenroof';
  f.flowers = plant.form === 'flowery';
  f.dir = [1, 0];
  f.glow = 0.4;
  setRoofSnow(f.snow);
  ctx.translate(W / 2, H * 0.78);
  // A single tile to stand on.
  ctx.fillStyle = water
    ? hsl(200, 55, 62)
    : season === 'winter'
      ? hsl(210, 20, 92)
      : hsl(f.leafHue, 36, 58);
  ctx.beginPath();
  ctx.moveTo(0, -TILE_H / 2);
  ctx.lineTo(TILE_W / 2, 0);
  ctx.lineTo(0, TILE_H / 2);
  ctx.lineTo(-TILE_W / 2, 0);
  ctx.closePath();
  ctx.fill();
  const tall =
    plant.form === 'beacon' ||
    plant.form === 'treehouse' ||
    plant.form === 'stonehouse' ||
    plant.form === 'chalet' ||
    plant.kind === 'pine' ||
    plant.kind === 'observatory';
  const k = tall ? 0.72 : 0.95;
  ctx.scale(k, k);
  try {
    formFor(plant)(ctx, f);
  } catch {
    /* a shape that needs the world around it: the tile alone will do */
  }
  setRoofSnow(0);
  if (!seen) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = 'rgba(70,85,95,0.22)';
    ctx.fillRect(0, 0, c.width, c.height);
  }
  const url = c.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

function fake(kind: SeedKind): Plant {
  return { kind, gx: 0, gy: 0, stage: 3, progress: 0, variant: 1, gen: 0 } as Plant;
}
