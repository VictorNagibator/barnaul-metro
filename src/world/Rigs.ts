/** Light presets for each kind of place. */
import * as THREE from 'three';
import { noPoint, noRect, type Rig } from '../gfx/LightRig';
import type { HallSpec } from './parts';
import { RISE } from './layout';
import type { VestLook } from './vestibules';

const mix = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const base = { sun: 0, sunColor: 0xffffff, sunDir: [0.3, 0.9, 0.2] as [number, number, number], fog: 0x0a0c10, fogD: 0.003, env: 0.55, bloom: 0.1, ao: 1 };

export function hallRig(s: HallSpec, ox: number): Rig {
  // Ceilings only receive bounced light, which here is the ground half of the hemisphere light.
  const ground = s.dark ? s.hemi.ground : mix(s.hemi.ground, s.hemi.sky, 0.55), k = s.hemi.k * (s.dark ? 1.1 : 1.55);
  return {
    ...base, sky: s.hemi.sky, ground, hemi: k,
    rects: [{ ...s.rects[0], x: s.rects[0].x + ox }, { ...s.rects[1], x: s.rects[1].x + ox }], points: s.points ?? [noPoint(), noPoint()], exposure: s.exposure * 0.94,
  };
}
export const vestRig = ({ rig: r = {} }: VestLook): Rig => ({
  ...base, sky: r.sky ?? 0xfff6ea, ground: r.ground ?? 0xe2d8cc, hemi: r.hemi ?? 1.55, exposure: r.exposure ?? 0.92,
  rects: [{ x: 0, y: RISE + 3.8, z: -84.6, w: 21, l: 23, color: r.rect ?? 0xfff1df, k: r.k ?? 1.35 }, { x: 0, y: RISE + 2.95, z: -100, w: 53, l: 3, color: 0xeef4ff, k: 2.2 }],
  points: [noPoint(), noPoint()],
});
export const transferRig = (dx: number): Rig => ({
  ...base, sky: 0xfff4e6, ground: 0xe0d4c6, hemi: 1.5, exposure: 0.92,
  rects: [{ x: dx / 2, y: 9.1, z: 60.4, w: dx, l: 3.4, color: 0xfff0da, k: 2.4 }, noRect()], points: [noPoint(), noPoint()],
});
export const trainRig = (x: number, y: number, z: number): Rig => ({
  ...base, sky: 0xfdf6ec, ground: 0xb9b2a8, hemi: 0.72, exposure: 1.05, fogD: 0.012, env: 0.5,
  rects: [{ x, y: y + 2.28, z, w: 1.7, l: 76, color: 0xfff0dd, k: 2.1 }, noRect()], points: [noPoint(), noPoint()],
});
