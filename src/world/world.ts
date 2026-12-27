import { fbm, valueNoise } from '../core/noise';
import { hash2, mulberry32, seedFromString } from '../core/rng';
import { BIOMES, WILD_BIOMES, type Biome } from './biomes';
import { generateIsland, isWater, type Island, type TerrainKind, type Tile } from './island';

/**
 * The world is a big grid of square chunks. The home island fills the
 * central chunk; the others stay open sea hidden by fog until revealed.
 * With 11×11 chunks there are 120 islets to find: endless for a zen game.
 */
export const CHUNK = 44;
export const CHUNKS = 11;
export const HOME = Math.floor(CHUNKS / 2);

export interface World extends Island {
  chunk: number;
  chunks: number;
  /** Revealed chunks, by key cy * CHUNKS + cx, with their biome. */
  revealed: Map<number, Biome>;
}

const DEEP: Tile = Object.freeze({ kind: 'deep', level: 0, elevation: 0, tint: 0 }) as Tile;

export const chunkKey = (cx: number, cy: number) => cy * CHUNKS + cx;
export const chunkXY = (key: number): [number, number] => [key % CHUNKS, Math.floor(key / CHUNKS)];
export const chunkOf = (gx: number, gy: number): [number, number] => [
  Math.floor(gx / CHUNK),
  Math.floor(gy / CHUNK),
];
export const inWorld = (cx: number, cy: number) => cx >= 0 && cy >= 0 && cx < CHUNKS && cy < CHUNKS;

export function createWorld(seedCode: string): World {
  const size = CHUNK * CHUNKS;
  const world: World = {
    seedCode,
    size,
    tiles: new Array<Tile>(size * size).fill(DEEP),
    maxLevel: 0,
    chunk: CHUNK,
    chunks: CHUNKS,
    revealed: new Map(),
  };
  // The home island is exactly the island of M1–M4, so old saves still fit.
  const home = generateIsland(seedCode, CHUNK);
  writeChunk(world, HOME, HOME, home.tiles);
  world.revealed.set(chunkKey(HOME, HOME), 'home');
  return world;
}

function writeChunk(world: World, cx: number, cy: number, tiles: Tile[]) {
  const ox = cx * CHUNK;
  const oy = cy * CHUNK;
  for (let y = 0; y < CHUNK; y++)
    for (let x = 0; x < CHUNK; x++) {
      const t = tiles[y * CHUNK + x]!;
      world.tiles[(oy + y) * world.size + ox + x] = t;
      world.maxLevel = Math.max(world.maxLevel, t.level);
    }
}

/** Unrevealed chunks next to revealed ones: where the fog sits. */
export function frontier(world: World): [number, number][] {
  const out: [number, number][] = [];
  const seen = new Set<number>();
  for (const key of world.revealed.keys()) {
    const [cx, cy] = chunkXY(key);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      const k = chunkKey(nx, ny);
      if (!inWorld(nx, ny) || world.revealed.has(k) || seen.has(k)) continue;
      seen.add(k);
      out.push([nx, ny]);
    }
  }
  return out.sort((a, b) => chunkKey(...a) - chunkKey(...b));
}

/** Which biome a chunk has: fixed by the world seed, never the same as its parent. */
export function biomeFor(world: World, cx: number, cy: number, parent: Biome): Biome {
  const seed = seedFromString(world.seedCode);
  const options = WILD_BIOMES.filter((b) => b !== parent);
  return options[Math.floor(hash2(cx, cy, seed ^ 0x51ed) * options.length)]!;
}

/** A smaller island shaped by its biome. */
export function generateIslet(seedCode: string, cx: number, cy: number, biome: Biome): Tile[] {
  const def = BIOMES[biome];
  const seed = seedFromString(`${seedCode}:${cx}:${cy}`);
  const rnd = mulberry32(seed);
  const size = CHUNK;
  const ccx = size / 2 + (rnd() - 0.5) * size * 0.14;
  const ccy = size / 2 + (rnd() - 0.5) * size * 0.14;
  const freq = 0.08 + rnd() * 0.04;
  const radius = size * (def.radius + rnd() * 0.04);
  const tiles: Tile[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const wx = x + (valueNoise(x * 0.1, y * 0.1, seed + 7) - 0.5) * 10;
      const wy = y + (valueNoise(x * 0.1, y * 0.1, seed + 11) - 0.5) * 10;
      const d = Math.hypot(wx - ccx, wy - ccy) / radius;
      const falloff = 1 - d * d;
      const n = fbm(x * freq, y * freq, seed, 5);
      let e = Math.max(
        0,
        Math.min(
          1,
          falloff * 0.6 + (n - 0.5) * def.rugged + 0.14 + def.lift * Math.max(0, falloff),
        ),
      );
      // A volcano rises in the middle, with a shallow crater at the top.
      if (def.cone) {
        const c = Math.max(0, 1 - d * 1.7);
        e = Math.min(0.98, e + def.cone * c * c);
        if (d < 0.1) e -= def.cone * 0.12;
      }
      // Marshes have pools of shallow water inland.
      if (def.lakes > 0 && falloff > 0.15 && valueNoise(x * 0.22, y * 0.22, seed + 31) < def.lakes)
        e = Math.min(e, 0.18);

      let kind: TerrainKind;
      if (e < 0.1) kind = 'deep';
      else if (e < 0.22) kind = 'water';
      else if (e < 0.28) kind = 'sand';
      else if (e < 0.5) kind = 'grass';
      else if (e < 0.64) kind = 'meadow';
      else if (e < 0.78) kind = 'rock';
      else kind = 'snow';
      if (def.frozen && (kind === 'meadow' || kind === 'grass') && e > 0.4) kind = 'snow';
      if (def.frozen && kind === 'meadow') kind = 'rock';
      if (biome === 'cliffs' && kind === 'meadow') kind = 'rock';
      // Volcanic slopes are bare rock; snow never settles on the warm cone.
      if (
        biome === 'volcano' &&
        (kind === 'meadow' || kind === 'snow' || (kind === 'grass' && e > 0.4))
      )
        kind = 'rock';

      const level = isWater(kind) ? 0 : 1 + Math.floor(Math.max(0, e - 0.28) / 0.085);
      // Chunk edges are always open sea, so chunks never touch.
      const edge = x < 2 || y < 2 || x >= size - 2 || y >= size - 2;
      tiles.push(
        edge
          ? DEEP
          : { kind, level, elevation: e, tint: valueNoise(x * 0.6, y * 0.6, seed + 3) * 2 - 1 },
      );
    }
  return tiles;
}

/**
 * Reveal a chunk: write its islet and carve a ribbon of shallow water
 * toward the parent island, so a bridge can reach it.
 * Returns the chunks whose tiles changed (for re-rendering).
 */
export function revealChunk(
  world: World,
  cx: number,
  cy: number,
  biome: Biome,
  parent?: [number, number],
): number[] {
  writeChunk(world, cx, cy, generateIslet(world.seedCode, cx, cy, biome));
  world.revealed.set(chunkKey(cx, cy), biome);
  const changed = [chunkKey(cx, cy)];
  if (parent) {
    const a = nearestLand(world, parent[0], parent[1], cx, cy);
    const b = nearestLand(world, cx, cy, parent[0], parent[1]);
    if (a && b) {
      carveShallows(world, a, b);
      changed.push(chunkKey(parent[0], parent[1]));
    }
  }
  return changed;
}

/** Land tile of chunk (cx, cy) closest to the centre of chunk (tx, ty). */
function nearestLand(
  world: World,
  cx: number,
  cy: number,
  tx: number,
  ty: number,
): [number, number] | null {
  const goalX = (tx + 0.5) * CHUNK;
  const goalY = (ty + 0.5) * CHUNK;
  let best: [number, number] | null = null;
  let bestD = Infinity;
  for (let y = cy * CHUNK; y < (cy + 1) * CHUNK; y++)
    for (let x = cx * CHUNK; x < (cx + 1) * CHUNK; x++) {
      if (isWater(world.tiles[y * world.size + x]!.kind)) continue;
      const d = Math.hypot(x - goalX, y - goalY);
      if (d < bestD) {
        bestD = d;
        best = [x, y];
      }
    }
  return best;
}

const SHALLOW = (x: number, y: number): Tile => ({
  kind: 'water',
  level: 0,
  elevation: 0.18,
  tint: Math.sin(x * 1.7 + y) * 0.5,
});

/** A straight (L-shaped) ribbon of shallow water between two land tiles. */
function carveShallows(world: World, a: [number, number], b: [number, number]) {
  const set = (x: number, y: number) => {
    const i = y * world.size + x;
    if (world.tiles[i]!.kind === 'deep') world.tiles[i] = SHALLOW(x, y);
  };
  const [ax, ay] = a;
  const [bx, by] = b;
  const sx = Math.sign(bx - ax);
  const sy = Math.sign(by - ay);
  for (let x = ax; x !== bx; x += sx) set(x, ay);
  for (let y = ay; y !== by + sy; y += sy || 1) {
    set(bx, y);
    if (!sy) break;
  }
}

/** Every chunk's tile range, for loops that only care about revealed land. */
export function chunkRange(cx: number, cy: number) {
  return { x0: cx * CHUNK, y0: cy * CHUNK, x1: (cx + 1) * CHUNK, y1: (cy + 1) * CHUNK };
}
