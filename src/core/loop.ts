/**
 * Fixed-timestep loop: the simulation ticks at a constant rate,
 * rendering runs every animation frame and receives the interpolation
 * factor between the last two ticks, so motion never stutters.
 */
export interface LoopHandlers {
  update: (tickDt: number) => void;
  render: (alpha: number, frameDt: number, time: number) => void;
}

export const TICK_RATE = 20;

export function startLoop({ update, render }: LoopHandlers): () => void {
  const step = 1 / TICK_RATE;
  let acc = 0;
  let last = performance.now();
  let raf = 0;

  const frame = (now: number) => {
    // Clamp long pauses (tab hidden) so we don't spiral.
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= step) {
      update(step);
      acc -= step;
    }
    render(acc / step, dt, now / 1000);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}

/** Frame-rate independent exponential smoothing factor. */
export const damp = (lambda: number, dt: number) => 1 - Math.exp(-lambda * dt);
