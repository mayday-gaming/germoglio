import type { Camera } from './camera';

export interface InputHandlers {
  onTap: (sx: number, sy: number) => void;
  onHover: (sx: number, sy: number) => void;
  onLeave: () => void;
  onFirstInteraction: () => void;
  onKey: (key: string) => void;
  /** Finger held still: return true to start painting with the current tool. */
  onHoldStart: (sx: number, sy: number) => boolean;
  onPaint: (sx: number, sy: number) => void;
  onPaintEnd: () => void;
}

/** How long a finger must rest before a stroke starts painting. */
const HOLD_MS = 320;

interface P {
  x: number;
  y: number;
  sx: number;
  sy: number;
  t: number;
}

/** Touch, mouse and keyboard → camera moves and taps. */
export function attachInput(el: HTMLElement, cam: Camera, h: InputHandlers) {
  const pointers = new Map<number, P>();
  let moved = false;
  let multi = false;
  let pinchDist = 0;
  let pinchMid = { x: 0, y: 0 };
  let history: { x: number; y: number; t: number }[] = [];
  let first = true;
  let painting = false;
  let holdTimer = 0;
  const cancelHold = () => {
    clearTimeout(holdTimer);
    holdTimer = 0;
  };

  const firstTouch = () => {
    if (first) {
      first = false;
      h.onFirstInteraction();
    }
  };

  const pinchInfo = () => {
    const [a, b] = [...pointers.values()];
    return {
      dist: Math.hypot(a!.x - b!.x, a!.y - b!.y),
      mid: { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 },
    };
  };

  el.addEventListener('pointerdown', (e) => {
    firstTouch();
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      t: performance.now(),
    });
    cam.vx = cam.vy = 0;
    if (pointers.size === 1) {
      moved = false;
      multi = false;
      cam.dragging = true;
      history = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
      // Mouse: only the main button paints; right/middle drag always pans.
      if (e.pointerType !== 'mouse' || e.button === 0) {
        const id = e.pointerId;
        cancelHold();
        holdTimer = window.setTimeout(() => {
          holdTimer = 0;
          const p = pointers.get(id);
          if (!p || moved || multi || pointers.size !== 1) return;
          if (h.onHoldStart(p.x, p.y)) {
            painting = true;
            cam.dragging = false;
          }
        }, HOLD_MS);
      }
    } else if (pointers.size === 2) {
      cancelHold();
      if (painting) {
        painting = false;
        h.onPaintEnd();
      }
      multi = true;
      const p = pinchInfo();
      pinchDist = p.dist;
      pinchMid = p.mid;
    }
  });

  el.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      if (e.pointerType === 'mouse') h.onHover(e.clientX, e.clientY);
      return;
    }
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;

    if (painting) {
      h.onPaint(p.x, p.y);
      return;
    }
    if (pointers.size === 1 && !multi) {
      if (!moved && Math.hypot(p.x - p.sx, p.y - p.sy) > 7) {
        moved = true;
        cancelHold();
      }
      if (moved) {
        cam.panBy(dx, dy);
        const now = performance.now();
        history.push({ x: e.clientX, y: e.clientY, t: now });
        while (history.length > 2 && now - history[0]!.t > 90) history.shift();
      }
      if (e.pointerType === 'mouse') h.onHover(e.clientX, e.clientY);
    } else if (pointers.size === 2) {
      const info = pinchInfo();
      cam.panBy(info.mid.x - pinchMid.x, info.mid.y - pinchMid.y);
      if (pinchDist > 0) cam.setZoomAt(cam.zoom * (info.dist / pinchDist), info.mid.x, info.mid.y);
      pinchDist = info.dist;
      pinchMid = info.mid;
    }
  });

  const end = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    cancelHold();
    if (painting) {
      if (pointers.size === 0) {
        painting = false;
        cam.dragging = false;
        h.onPaintEnd();
        if (e.pointerType !== 'mouse') h.onLeave();
      }
      return;
    }
    if (pointers.size === 0) {
      cam.dragging = false;
      const quick = performance.now() - p.t < 450;
      if (!moved && !multi && quick && e.type === 'pointerup') {
        h.onTap(e.clientX, e.clientY);
      } else if (moved && !multi && history.length >= 2) {
        const a = history[0]!;
        const b = history[history.length - 1]!;
        const dt = Math.max(16, b.t - a.t) / 1000;
        cam.vx = (-(b.x - a.x) / dt / cam.zoom) * 0.9;
        cam.vy = (-(b.y - a.y) / dt / cam.zoom) * 0.9;
      }
      if (e.pointerType !== 'mouse') h.onLeave();
    } else if (pointers.size === 1) {
      // Finished pinching with one finger still down: keep panning smoothly.
      const rest = [...pointers.values()][0]!;
      history = [{ x: rest.x, y: rest.y, t: performance.now() }];
      moved = true;
    }
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && !pointers.size) h.onLeave();
  });

  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      firstTouch();
      cam.zoomTo(cam.targetZoom * Math.exp(-e.deltaY * 0.0016), e.clientX, e.clientY);
    },
    { passive: false },
  );

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    const step = 260;
    if (k === '+' || k === '=') cam.zoomTo(cam.targetZoom * 1.25);
    else if (k === '-') cam.zoomTo(cam.targetZoom / 1.25);
    else if (k === 'arrowleft' || k === 'a') cam.vx = -step / cam.zoom;
    else if (k === 'arrowright' || k === 'd') cam.vx = step / cam.zoom;
    else if (k === 'arrowup' || k === 'w') cam.vy = -step / cam.zoom;
    else if (k === 'arrowdown' || k === 's') cam.vy = step / cam.zoom;
    h.onKey(k);
  });
}
