/** Slopes with moving or fixed steps, and the map between the drawn plan and the real depth of a station. */
import { clamp } from '../core/math';

export const TREAD = 0.4, FLAT = 1.9, TILT = Math.PI / 6;
const TAN = Math.tan(TILT);

/** A slope between two knees along z. k is how many times longer the real one is than on the plan. */
export interface Ramp { z0: number; y0: number; z1: number; y1: number; k: number }
/** One escalator: its place and its speed along z on the plan. */
export interface Lane { x: number; belt: number; ramp: Ramp }

export const rampY = (r: Ramp, z: number) => r.y0 + (r.y1 - r.y0) * clamp((z - r.z0) / (r.z1 - r.z0), 0, 1);
/** Real way uphill from the lower knee. */
const along = (r: Ramp, z: number) => (z - r.z0) * Math.sign(r.z1 - r.z0) * r.k;

/** Moving steps are counted downhill from the lower knee; v is the real speed downhill. */
const nearest = (d: number, v: number, t: number) => { const o = FLAT - TREAD / 2 + t * v; return o + Math.round((-d - o) / TREAD) * TREAD; };
const speed = (l: Lane) => -l.belt * l.ramp.k * Math.sign(l.ramp.z1 - l.ramp.z0);
/** Middle of the moving step under z. */
export const stepCentre = (l: Lane, z: number, t: number) => l.ramp.z0 - (nearest(along(l.ramp, z), speed(l), t) / l.ramp.k) * Math.sign(l.ramp.z1 - l.ramp.z0);
/** Height of a step for a foot of someone who stands at (y, z); feet reach out in real metres. */
export function footOnBelt(l: Lane, y: number, z: number, t: number): (x: number, z: number) => number {
  const r = l.ramp, s = Math.sign(r.z1 - r.z0), d = along(r, z), v = speed(l), top = (r.y1 - r.y0) * r.k, own = (y - r.y0) * r.k;
  return (_, q) => y + clamp(-nearest(d + (q - z) * s, v, t) * TAN, 0, top) - own;
}
export function footOnStairs(r: Ramp, tread: number, y: number, z: number): (x: number, z: number) => number {
  const s = Math.sign(r.z1 - r.z0), d = along(r, z), top = (r.y1 - r.y0) * r.k, n = Math.round((Math.abs(r.z1 - r.z0) * r.k) / tread), own = (y - r.y0) * r.k;
  return (_, q) => y + (top * clamp(Math.floor((d + (q - z) * s) / tread) + 1, 0, n)) / n - own;
}
