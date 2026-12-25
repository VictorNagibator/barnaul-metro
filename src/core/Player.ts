/** First-person controller: walking, running, sitting, riding belts and trains. */
import * as THREE from 'three';
import type { Body, Box, Surface, World } from './Physics';
import { clamp, damp } from './math';

export const EYE = 1.66;
export interface SeatPose { x: number; y: number; z: number; ry: number }

export class Player implements Body {
  x = 0; y = 0; z = 0;
  yaw = 0; pitch = 0;
  seat: SeatPose | null = null;
  locked = false;
  surface: Surface = 'stone';
  onStep: (s: Surface, run: boolean) => void = () => {};
  sensitivity = 1;
  private vy = 0; private eye = 0; private eyeH = EYE; private bob = 0; private bobK = 0; private vx = 0; private vz = 0; private stride = 0;
  readonly keys = new Set<string>();

  look(dx: number, dy: number) {
    const k = 0.0021 * this.sensitivity;
    this.yaw -= dx * k; this.pitch = clamp(this.pitch - dy * k, -1.45, 1.45);
  }
  place(x: number, y: number, z: number, yaw: number) { this.x = x; this.y = this.eye = y; this.z = z; this.yaw = yaw; this.pitch = 0; this.vx = this.vz = this.vy = 0; this.seat = null; this.eyeH = EYE; }
  /** Standing on something that carries people. */
  belt = false;
  get moving() { return Math.hypot(this.vx, this.vz) > 0.4; }

  /** only: collide with these boxes alone (inside a moving train). */
  update(dt: number, world: World, only: Box[] | null, frozen: boolean) {
    const k = this.keys, f = frozen ? 0 : (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0), s = frozen ? 0 : (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    if (this.seat) {
      if (f || s) { this.stand(); } else { this.x = this.seat.x; this.z = this.seat.z; this.y = this.seat.y; this.eyeH = damp(this.eyeH, 1.18, 6, dt); this.eye = this.y; this.bobK = damp(this.bobK, 0, 8, dt); return; }
    }
    this.eyeH = damp(this.eyeH, EYE, 7, dt);
    const run = k.has('ShiftLeft') || k.has('ShiftRight'), sp = run ? 6.2 : 3.1, l = Math.hypot(f, s) || 1;
    // yaw 0 looks along -Z, like the three.js camera.
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), tx = ((-sn * f + cs * s) / l) * sp, tz = ((-cs * f - sn * s) / l) * sp, a = f || s ? 11 : 14;
    this.vx = damp(this.vx, tx, a, dt); this.vz = damp(this.vz, tz, a, dt);
    const g0 = world.ground(this.x, this.z, this.y);
    // Move in short steps so that thin walls hold at low frame rates.
    const on = g0 && Math.abs(g0.y - this.y) < 0.1 ? g0.floor : null, bx = on?.axis === 'x', mx = (this.vx + (on && bx ? on.belt : 0)) * dt, mz = (this.vz / (on?.k ?? 1) + (on && !bx ? on.belt : 0)) * dt, n = Math.max(1, Math.ceil(Math.hypot(mx, mz) / 0.12));
    for (let i = 0; i < n; i++) { this.x += mx / n; this.z += mz / n; if (only) resolveOnly(world, only, this); else world.resolve(this, 0.28); }
    const g = world.ground(this.x, this.z, this.y); this.belt = !!g?.floor.belt;
    if (g && this.y - g.y < 0.35) { this.y = g.y; this.vy = 0; this.surface = g.floor.surface; } else if (g) { this.vy -= 15 * dt; this.y = Math.max(g.y, this.y + this.vy * dt); }
    this.eye = damp(this.eye, this.y, 16, dt); if (Math.abs(this.eye - this.y) > 0.8) this.eye = this.y;
    const v = Math.hypot(this.vx, this.vz); this.bobK = damp(this.bobK, Math.min(1, v / 3), 8, dt); this.bob += v * dt * 2.15; this.stride += v * dt;
    if (this.stride > (run ? 1.25 : 0.82)) { this.stride = 0; if (v > 0.6) this.onStep(this.surface, run); }
  }
  stand() { if (!this.seat) return; const s = this.seat; this.seat = null; this.x = s.x + Math.sin(s.ry) * 0.52; this.z = s.z + Math.cos(s.ry) * 0.52; }
  sit(p: SeatPose) { this.seat = p; this.vx = this.vz = 0; this.yaw = p.ry + Math.PI; this.pitch = 0; }

  camera(cam: THREE.PerspectiveCamera, sway: number, t: number) {
    const b = this.bobK; cam.rotation.order = 'YXZ';
    cam.position.set(this.x + Math.cos(this.yaw) * Math.sin(this.bob) * 0.018 * b, this.eye + this.eyeH + Math.sin(this.bob * 2) * 0.022 * b + Math.sin(t * 13.7) * 0.0022 * sway, this.z - Math.sin(this.yaw) * Math.sin(this.bob) * 0.018 * b);
    cam.rotation.set(this.pitch + Math.sin(t * 9.1) * 0.0011 * sway, this.yaw, Math.sin(t * 2.3) * 0.003 * sway + Math.sin(this.bob) * 0.0016 * b);
  }
}
function resolveOnly(w: World, boxes: Box[], p: Body) { const b = w.boxes, d = w.dynamic; w.boxes = boxes; w.dynamic = []; w.resolve(p, 0.28); w.boxes = b; w.dynamic = d; }
