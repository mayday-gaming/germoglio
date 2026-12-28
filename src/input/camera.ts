import { damp } from '../core/loop';

export interface Rect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Smooth camera: inertial panning, anchored zoom with easing, and a soft
 * spring that keeps the view near the world instead of hard clamping.
 */
export class Camera {
  x = 0;
  y = 0;
  zoom = 1;
  targetZoom = 1;
  /** How quickly zoom and glides settle: lower is slower and smoother (the intro flies slowly). */
  zoomEase = 10;
  glideEase = 1.2;
  vx = 0;
  vy = 0;
  dragging = false;
  readonly minZoom = 0.3;
  readonly maxZoom = 2.6;
  /** Screen point that should stay fixed while zoom eases. */
  private anchor: { sx: number; sy: number; wx: number; wy: number } | null = null;
  /** A point the camera drifts toward on its own (cancelled by any drag). */
  private glide: { x: number; y: number } | null = null;
  glideTo(x: number, y: number) {
    this.glide = { x, y };
  }
  /** Jump to a point and stop drifting (after the view turns). */
  jumpTo(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.glide = null;
    this.anchor = null;
  }
  /** Seconds since zoom last changed meaningfully (used to re-rasterise sharp tiles). */
  zoomStill = 0;

  constructor(
    public viewW: number,
    public viewH: number,
  ) {}

  screenToWorld(sx: number, sy: number) {
    return {
      x: (sx - this.viewW / 2) / this.zoom + this.x,
      y: (sy - this.viewH / 2) / this.zoom + this.y,
    };
  }

  clampZoom(z: number) {
    return Math.min(this.maxZoom, Math.max(this.minZoom, z));
  }

  /** Ease zoom toward `z`, keeping the world point under (sx, sy) in place. */
  zoomTo(z: number, sx = this.viewW / 2, sy = this.viewH / 2) {
    this.targetZoom = this.clampZoom(z);
    const w = this.screenToWorld(sx, sy);
    this.anchor = { sx, sy, wx: w.x, wy: w.y };
  }

  /** Ease zoom toward `z` around the screen centre, leaving any glide free to move. */
  zoomFree(z: number) {
    this.targetZoom = this.clampZoom(z);
    this.anchor = null;
  }

  /** Immediate zoom (pinch), anchored at (sx, sy). */
  setZoomAt(z: number, sx: number, sy: number) {
    const w = this.screenToWorld(sx, sy);
    this.zoom = this.targetZoom = this.clampZoom(z);
    this.x = w.x - (sx - this.viewW / 2) / this.zoom;
    this.y = w.y - (sy - this.viewH / 2) / this.zoom;
    this.anchor = null;
    this.zoomStill = 0;
  }

  panBy(dsx: number, dsy: number) {
    this.x -= dsx / this.zoom;
    this.y -= dsy / this.zoom;
  }

  update(dt: number, bounds: Rect) {
    // Zoom easing.
    const dz = this.targetZoom - this.zoom;
    if (Math.abs(dz) > 0.0005) {
      this.zoom += dz * damp(this.zoomEase, dt);
      this.zoomStill = 0;
      if (this.anchor) {
        const a = this.anchor;
        this.x = a.wx - (a.sx - this.viewW / 2) / this.zoom;
        this.y = a.wy - (a.sy - this.viewH / 2) / this.zoom;
      }
    } else {
      this.zoom = this.targetZoom;
      this.anchor = null;
      this.zoomStill += dt;
    }

    if (this.dragging) this.glide = null;
    if (this.glide && !this.dragging) {
      const k = damp(this.glideEase, dt);
      this.x += (this.glide.x - this.x) * k;
      this.y += (this.glide.y - this.y) * k;
      if (Math.hypot(this.glide.x - this.x, this.glide.y - this.y) < 2) this.glide = null;
      return;
    }
    if (!this.dragging) {
      // Inertia with smooth friction.
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const f = Math.exp(-4.5 * dt);
      this.vx *= f;
      this.vy *= f;
      // Soft bounds: a gentle spring back toward the world.
      const k = damp(6, dt);
      if (this.x < bounds.minX) this.x += (bounds.minX - this.x) * k;
      if (this.x > bounds.maxX) this.x += (bounds.maxX - this.x) * k;
      if (this.y < bounds.minY) this.y += (bounds.minY - this.y) * k;
      if (this.y > bounds.maxY) this.y += (bounds.maxY - this.y) * k;
    }
  }
}
