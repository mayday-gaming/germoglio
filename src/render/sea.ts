/**
 * The open sea: a swell of soft wavelets and sun glints, drawn from a small
 * pattern tile so it costs one fill per layer whatever the zoom.
 */

type View = { minX: number; maxX: number; minY: number; maxY: number };

let tile: HTMLCanvasElement | null = null;
let pattern: CanvasPattern | null = null;
let patternCtx: CanvasRenderingContext2D | null = null;

function makeTile() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = rnd() * 256;
    const y = rnd() * 128;
    const w = 6 + rnd() * 16;
    const a = 0.18 + rnd() * 0.3;
    // A wavelet: a short soft arc, light on top, a shade under it.
    for (const [dx, dy] of [
      [0, 0],
      [256, 0],
      [-256, 0],
      [0, 128],
      [0, -128],
    ] as const) {
      g.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      g.lineWidth = 1.3;
      g.beginPath();
      g.ellipse(x + dx, y + dy, w, w * 0.32, 0, Math.PI * 1.1, Math.PI * 1.9);
      g.stroke();
      g.strokeStyle = `rgba(20,60,90,${(a * 0.35).toFixed(3)})`;
      g.beginPath();
      g.ellipse(x + dx, y + dy + 1.6, w, w * 0.32, 0, Math.PI * 1.2, Math.PI * 1.8);
      g.stroke();
    }
  }
  return c;
}

export function drawSwell(
  ctx: CanvasRenderingContext2D,
  view: View,
  time: number,
  light: number,
  layers = 2,
) {
  if (!tile) tile = makeTile();
  if (!pattern || patternCtx !== ctx) {
    pattern = ctx.createPattern(tile, 'repeat');
    patternCtx = ctx;
  }
  if (!pattern) return;
  const w = view.maxX - view.minX;
  const h = view.maxY - view.minY;
  ctx.save();
  ctx.fillStyle = pattern;
  const all = [
    [9, 1.6, 0.42],
    [-5, 2.6, 0.2],
  ] as const;
  for (const [speed, scale, alpha] of all.slice(0, layers)) {
    ctx.save();
    ctx.globalAlpha *= alpha * light;
    ctx.translate((time * speed) % (256 * scale), Math.sin(time * 0.3) * 4);
    ctx.scale(scale, scale);
    const x0 = (view.minX - ((time * speed) % (256 * scale))) / scale - 256;
    const y0 = view.minY / scale - 128;
    ctx.fillRect(x0, y0, w / scale + 512, h / scale + 256);
    ctx.restore();
  }
  ctx.restore();
}
