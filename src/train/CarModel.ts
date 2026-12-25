/**
 * Train car geometry. Local axes: z runs along the car, y = 0 is the car floor (flush with the platform),
 * the local +x side always opens towards the platform.
 */
import * as THREE from 'three';
import { Builder, type P2 } from '../gfx/Builder';
import { M, lamp, glass, steel, blackMat, rubber } from '../gfx/materials';
import { LINES, type LineId } from '../data/network';

export const CAR_PITCH = 19.5;
export const CARS = 4;
export const CAR_HALF = 9.55;
export const DOOR_Z = [-6.9, -2.3, 2.3, 6.9];
export const DOOR_HALF = 0.7;
const WALL = 1.24, OUT = 1.35, WIN0 = 0.86, WIN1 = 1.98;
const BENCH: P2[] = [[-6.2, -3.0], [-1.6, 1.6], [3.0, 6.2]];

/** Seat positions of one car, car-local: x, z and the side the seat is attached to. */
export const SEATS: { x: number; z: number; side: 1 | -1 }[] = [];
for (const side of [1, -1] as const) for (const [a] of BENCH) for (let i = 0; i < 6; i++) SEATS.push({ x: side * 0.98, z: a + 0.475 + i * 0.45, side });
/** Standing spots of one car. */
export const STANDS: P2[] = [];
for (const z of DOOR_Z) STANDS.push([0.42, z - 0.38], [-0.45, z + 0.32], [-0.92, z - 0.3]);
for (const [a, b] of BENCH) STANDS.push([0.28, a + 0.8], [-0.3, b - 0.8]);

/** Hanging straps of one car along z; they hang at x = 0.62 on both sides. */
export const STRAPS = BENCH.flatMap(([a]) => Array.from({ length: 5 }, (_, k) => a + 0.55 + k * 0.52));

/** Interior cross-section, matches the swept walls and ceiling. */
const SALOON: P2[] = [[-1.24, 0], [-1.24, 1.98], [-1.2, 2.13], [-1.0, 2.3], [-0.5, 2.345], [0, 2.35], [0.5, 2.345], [1.0, 2.3], [1.2, 2.13], [1.24, 1.98], [1.24, 0]];

export interface TrainLook { screen: THREE.Material; route: THREE.Material }

const interior = () => ({
  wall: M('plaster', 0xe3e6e6, { rough: 0.45, glow: 0.16, bump: 0.15 }),
  ceil: M(null, 0xf2f4f4, { rough: 0.5, glow: 0.24 }),
  floor: M('lino', 0x7a8086, { rough: 0.55, glow: 0.06 }),
  trim: M(null, 0x2a2f34, { rough: 0.5, glow: 0.05 }),
  pole: M(null, 0xf0b61f, { rough: 0.35, metal: 0.1, glow: 0.12 }),
});

/** One car body. head: a driver's cab at the +z end. */
export function buildCar(line: LineId, head: boolean, look: TrainLook): THREE.Group {
  const g = new THREE.Group(), b = new Builder();
  const accent = LINES[line].color;
  const body = M(null, 0xeef1f3, { rough: 0.3, metal: 0.15, env: 1.3 });
  const stripe = M(null, accent, { rough: 0.32, metal: 0.1, env: 1.2 });
  const ribbon = M(null, 0x0d1013, { rough: 0.16, metal: 0.2, env: 1.5 });
  const under = M('metal', 0x26292c, { rough: 0.8, metal: 0.4 });
  const roof = M('metal', 0x8f969b, { rough: 0.6, metal: 0.4 });
  const seat = M('fabric', { 1: 0x8f2b2b, 2: 0x27508f, 3: 0x7c5a2a }[line], { rough: 0.9, glow: 0.1 });
  const I = interior(), rub = rubber(), gl = M(null, 0xa9bcc4, { rough: 0.04, opacity: 0.16, env: 1.8, double: true });

  const side = (s: 1 | -1, mat: THREE.Material, pts: P2[], z0: number, z1: number, inner = false) => {
    const q = pts.map(([x, y]): P2 => [x * s, y]);
    if (s < 0) q.reverse();
    b.sweep(mat, q, z0, z1, { flip: inner, smooth: true });
  };
  const zEnd = head ? 7.72 : CAR_HALF;
  const L = CAR_HALF;

  for (const s of [1, -1] as const) {
    // Exterior bands that run the full length.
    side(s, body, [[1.24, -0.52], [OUT, -0.1], [OUT, -0.02]], -L, L);
    side(s, body, [[OUT, WIN1 + 0.04], [1.325, 2.28], [1.2, 2.53]], -L, L);
    side(s, roof, [[1.2, 2.53], [0.86, 2.7], [0.42, 2.77], [0, 2.78]], -L, L);
    // Interior cove above the windows and doors.
    side(s, I.wall, [[WALL, WIN1], [1.2, 2.13], [1.0, 2.3]], -L, zEnd, true);
    side(s, I.ceil, [[1.0, 2.3], [0.5, 2.345], [0, 2.35]], -L, zEnd, true);

    // Wall panels between the doors.
    const spans: P2[] = [[-L, DOOR_Z[0] - DOOR_HALF]];
    for (let i = 0; i < 3; i++) spans.push([DOOR_Z[i] + DOOR_HALF, DOOR_Z[i + 1] - DOOR_HALF]);
    spans.push([DOOR_Z[3] + DOOR_HALF, L]);
    spans.forEach(([a, c], i) => {
      const cab = head && i === 4;
      side(s, body, [[OUT, -0.02], [OUT, 0.56]], a, c);
      side(s, stripe, [[OUT, 0.56], [OUT, 0.78]], a, c);
      side(s, ribbon, [[OUT, 0.78], [OUT, WIN0]], a, c);
      side(s, ribbon, [[OUT, WIN1], [OUT, WIN1 + 0.04]], a, c);
      if (!cab) side(s, I.wall, [[WALL, 0], [WALL, WIN0]], a, Math.min(c, zEnd), true);
      const inner = c - a > 2.5;
      const wins: P2[] = inner ? [[a + 0.12, (a + c) / 2 - 0.05], [(a + c) / 2 + 0.05, c - 0.12]] : [[a + 0.42, c - 0.2]];
      if (i === 4) wins[0] = [a + 0.2, c - 0.42];
      let z = a;
      for (const [w0, w1] of [...wins, [c, c] as P2]) {
        if (w0 > z) {
          side(s, ribbon, [[OUT, WIN0], [OUT, WIN1]], z, w0);
          if (!cab) side(s, I.wall, [[WALL, WIN0], [WALL, WIN1]], z, w0, true);
        }
        if (w1 > w0) {
          // Window: rubber frame and a double-sided pane.
          const x0 = s * WALL, x1 = s * OUT, f = 0.025;
          b.span(rub, x0, WIN0, w0, x1, WIN0 + f, w1); b.span(rub, x0, WIN1 - f, w0, x1, WIN1, w1);
          b.span(rub, x0, WIN0, w0, x1, WIN1, w0 + f); b.span(rub, x0, WIN0, w1 - f, x1, WIN1, w1);
          if (cab) side(s, ribbon, [[OUT - 0.02, WIN0], [OUT - 0.02, WIN1]], w0, w1);
          else {
            side(s, gl, [[OUT - 0.03, WIN0], [OUT - 0.03, WIN1]], w0, w1);
            if (inner) b.span(I.trim, x0 - s * 0.02, WIN1 - 0.3, w0, x0, WIN1 - 0.285, w1);
          }
        }
        z = w1;
      }
    });

    // Door portals: reveals, sill, lintel, screens, call panels.
    DOOR_Z.forEach((dz, i) => {
      for (const e of [-1, 1]) b.span(I.trim, s * (WALL - 0.02), 0, dz + e * DOOR_HALF, s * OUT, WIN1, dz + e * (DOOR_HALF + 0.035));
      b.span(steel(), s * 0.98, -0.03, dz - DOOR_HALF, s * (OUT + 0.02), 0.004, dz + DOOR_HALF);
      b.span(M(null, 0xf2c21a, { rough: 0.6, glow: 0.12 }), s * 0.93, -0.02, dz - DOOR_HALF, s * 0.985, 0.005, dz + DOOR_HALF);
      b.span(I.trim, s * (WALL - 0.03), WIN1 - 0.02, dz - DOOR_HALF, s * OUT, WIN1 + 0.06, dz + DOOR_HALF);
      const y0 = 2.06, y1 = 2.24, x0 = 1.185, x1 = 1.04;
      b.quad(look.screen, [s * x0, y0, dz - s * 0.62], [s * x0, y0, dz + s * 0.62], [s * x1, y1, dz + s * 0.62], [s * x1, y1, dz - s * 0.62], 'unit');
      if (i % 2 === 0) {
        b.box(M(null, 0xd8372c, { rough: 0.5, glow: 0.2 }), s * (WALL - 0.012), 1.32, dz + 0.86, 0.02, 0.22, 0.13, { bevel: 0.008 });
        b.box(lamp(0x9fffc0, 1.4), s * (WALL - 0.026), 1.38, dz + 0.86, 0.006, 0.02, 0.05);
      }
    });

    // Benches with glass wind screens.
    for (const [a, c] of BENCH) {
      for (let k = 0; k < 6; k++) {
        const z = a + 0.475 + k * 0.45;
        b.box(seat, s * 0.985, 0.43, z, 0.44, 0.09, 0.425, { bevel: 0.03 });
        b.box(seat, s * 1.185, 0.72, z, 0.08, 0.5, 0.425, { bevel: 0.03, rz: -s * 0.1 });
      }
      b.span(I.trim, s * 0.86, 0.12, a + 0.25, s * WALL, 0.385, c - 0.25);
      b.span(lamp(0xfff0d8, 1.1), s * 0.845, 0.13, a + 0.3, s * 0.86, 0.145, c - 0.3);
      for (const z of [a + 0.17, c - 0.17]) {
        b.span(gl, s * 0.76, 0.5, z - 0.008, s * WALL, 1.72, z + 0.008);
        b.tube(I.pole, [s * 0.74, 0, z], [s * 0.74, 2.32, z], 0.017);
        b.tube(I.pole, [s * 0.74, 0.5, z], [s * WALL, 0.5, z], 0.012); b.tube(I.pole, [s * 0.74, 1.72, z], [s * WALL, 1.72, z], 0.012);
      }
      // Overhead rail with straps.
      b.tube(I.pole, [s * 0.62, 1.93, a + 0.17], [s * 0.62, 1.93, c - 0.17], 0.016);
      for (const z of [a + 0.17, (a + c) / 2, c - 0.17]) b.tube(I.pole, [s * 0.62, 1.93, z], [s * 0.62, 2.34, z], 0.012, 6);
      for (let k = 0; k < 5; k++) {
        const z = a + 0.55 + k * 0.52;
        b.box(rub, s * 0.62, 1.83, z, 0.012, 0.2, 0.028);
        b.torus(M(null, 0xe9ecee, { rough: 0.4, glow: 0.15 }), s * 0.62, 1.67, z, 0.062, 0.011, 16, { ry: Math.PI / 2 });
      }
    }
    // Ceiling light line.
    b.quad(lamp(0xfff3e2, 2.3), [s * 0.8 - 0.06, 2.312, -L + 0.2], [s * 0.8 + 0.06, 2.312, -L + 0.2], [s * 0.8 + 0.06, 2.312, zEnd - 0.2], [s * 0.8 - 0.06, 2.312, zEnd - 0.2], 'unit');
  }

  // Floor, chassis, ceiling grille, door poles.
  b.floor(I.floor, -WALL, -L, WALL, zEnd, 0.001);
  b.span(under, -1.28, -0.5, -L + 0.1, 1.28, -0.01, L - 0.1);
  for (const z of [-3.4, 0.2, 3.6]) b.box(under, 0, -0.68, z, 1.9, 0.42, 2.2, { bevel: 0.04 });
  for (let z = -L + 0.8; z < zEnd - 0.6; z += 1.15) { b.box(I.wall, 0, 2.342, z, 0.56, 0.016, 0.96, { bevel: 0.005 }); for (let k = -2; k <= 2; k++) b.box(I.trim, k * 0.09, 2.333, z, 0.02, 0.006, 0.8); }
  for (const z of DOOR_Z) if (z < zEnd - 0.3) b.tube(I.pole, [0, 0, z], [0, 2.35, z], 0.018, 10);
  for (const z of [-5.2, 5.2]) b.box(roof, 0, 2.79, z, 1.3, 0.2, 2.4, { bevel: 0.05 });
  for (const bz of [-6.3, 6.3]) {
    b.box(under, 0, -0.62, bz, 1.9, 0.24, 2.7, { bevel: 0.05 });
    for (const w of [-1.05, 1.05]) for (const s of [-1, 1]) b.cyl(M('metal', 0x5b5f63, { rough: 0.45, metal: 0.9 }), s * 0.76, -0.64, bz + w, 0.4, 0.4, 0.12, 20, { rz: Math.PI / 2 });
  }

  const gangway = (z: number, e: 1 | -1) => {
    // End wall with an open passage and half of the bellows.
    const prof = SALOON;
    const hole: P2[] = [[-0.62, 0.0], [0.62, 0.0], [0.62, 1.98], [-0.62, 1.98]];
    b.shape(I.wall, prof, 0.05, 0, 0, e > 0 ? z - 0.05 : z, {}, [hole.map(([x, y]): P2 => [x, Math.max(y, 0.002)])]);
    const ext: P2[] = [[-1.22, -0.4], [-OUT, 0], [-OUT, 2], [-1.2, 2.5], [-0.8, 2.7], [0.8, 2.7], [1.2, 2.5], [OUT, 2], [OUT, 0], [1.22, -0.4]];
    b.shape(rub, ext, 0.02, 0, 0, e > 0 ? z : z - 0.02, {}, [hole.map(([x, y]): P2 => [x, y - 0.0])]);
    const z0 = Math.min(z, z + e * 0.2), z1 = Math.max(z, z + e * 0.2);
    b.sweep(M('ribbed', 0x33383c, { rough: 0.85, glow: 0.05 }), [[-0.62, 0], [-0.62, 1.98], [0.62, 1.98], [0.62, 0]], z0, z1);
    b.sweep(rub, [[-0.95, -0.2], [-0.95, 2.3], [0.95, 2.3], [0.95, -0.2]], z0, z1, { flip: true });
    b.floor(steel(), -0.62, z0, 0.62, z1, 0.004);
    for (const s of [-1, 1]) b.tube(I.pole, [s * 0.68, 0.5, z - e * 0.07], [s * 0.68, 1.7, z - e * 0.07], 0.014);
  };
  gangway(-L, -1);
  if (!head) gangway(L, 1);
  else {
    // Bulkhead between the saloon and the cab.
    b.shape(I.wall, SALOON, 0.05, 0, 0, 7.72);
    b.box(I.trim, 0, 0.98, 7.71, 0.78, 1.92, 0.03, { bevel: 0.01 });
    b.box(I.ceil, 0, 0.98, 7.695, 0.7, 1.84, 0.02);
    b.box(steel(), 0.27, 1.0, 7.67, 0.03, 0.16, 0.05, { bevel: 0.01 });
    // Nose: two lofted rings and a cap.
    const ring: P2[] = [[-1.24, -0.52], [-OUT, -0.1], [-OUT, WIN1], [-1.325, 2.28], [-1.2, 2.53], [-0.86, 2.7], [0, 2.78], [0.86, 2.7], [1.2, 2.53], [1.325, 2.28], [OUT, WIN1], [OUT, -0.1], [1.24, -0.52]];
    const at = (kx: number, ky: number): P2[] => ring.map(([x, y]) => [x * kx, y > 1 ? 1 + (y - 1) * ky : y]);
    const r1 = at(0.975, 0.96), r2 = at(0.87, 0.82);
    b.sweep(body, ring, L, L + 0.32, { flip: true, smooth: true, pts1: r1 });
    b.sweep(body, r1, L + 0.32, L + 0.62, { flip: true, smooth: true, pts1: r2 });
    b.shape(body, r2, 0.01, 0, 0, L + 0.61);
    const zf = L + 0.625;
    b.shape(ribbon, [[-1.06, 0.86], [-1.1, 1.7], [-0.92, 2.18], [-0.5, 2.36], [0.5, 2.36], [0.92, 2.18], [1.1, 1.7], [1.06, 0.86], [0.8, 0.72], [-0.8, 0.72]], 0.02, 0, 0, zf);
    b.shape(stripe, [[-1.1, 0.12], [-1.1, 0.42], [-0.7, 0.58], [0.7, 0.58], [1.1, 0.42], [1.1, 0.12]], 0.02, 0, 0, zf);
    b.box(under, 0, -0.42, zf + 0.05, 0.36, 0.3, 0.5, { bevel: 0.04 });
    b.quad(look.route, [-0.62, 2.08, zf + 0.03], [0.62, 2.08, zf + 0.03], [0.62, 2.28, zf + 0.03], [-0.62, 2.28, zf + 0.03], 'unit');
  }
  b.build(g);
  g.traverse((o) => { o.userData.shared = true; });
  return g;
}

/** Light bars on the nose: white in front, red at the rear. */
export function buildLights(front: boolean): THREE.Group {
  const g = new THREE.Group(), b = new Builder(), z = CAR_HALF + 0.65;
  const m = front ? lamp(0xf4f8ff, 9) : lamp(0xff2214, 4);
  for (const s of [-1, 1]) {
    b.box(m, s * 0.8, 0.66, z, 0.36, 0.045, 0.02); b.box(m, s * 0.985, 0.76, z, 0.045, 0.2, 0.02);
  }
  b.build(g);
  g.traverse((o) => { o.userData.shared = true; });
  return g;
}

/** Sliding leaf, symmetric so that one geometry serves both halves. Origin: bottom centre. */
export function buildLeaf(line: LineId): THREE.Mesh[] {
  const b = new Builder(), g = new THREE.Group(), w = DOOR_HALF - 0.004, h = WIN1 - 0.02;
  const paint = M(null, LINES[line].color, { rough: 0.35, metal: 0.1, glow: 0.06 });
  b.span(paint, -0.018, 0.01, -w / 2, 0.018, 0.72, w / 2);
  b.span(paint, -0.018, h - 0.16, -w / 2, 0.018, h, w / 2);
  for (const s of [-1, 1]) {
    b.span(paint, -0.018, 0.72, s * (w / 2 - 0.1), 0.018, h - 0.16, s * (w / 2 - 0.012));
    b.span(blackMat(), -0.02, 0.01, s * (w / 2 - 0.014), 0.02, h, s * (w / 2));
  }
  b.span(rubber(), -0.021, 0.7, -w / 2 + 0.09, 0.021, 0.73, w / 2 - 0.09); b.span(rubber(), -0.021, h - 0.17, -w / 2 + 0.09, 0.021, h - 0.14, w / 2 - 0.09);
  b.span(glass(0xa9bcc4, 0.2), -0.006, 0.72, -w / 2 + 0.1, 0.006, h - 0.16, w / 2 - 0.1);
  return b.build(g);
}
