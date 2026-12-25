/** Ways between the underpass and the street: the plan of every entrance, and its part below the pavement. */
import type { StationId } from '../data/network';
import { M, lamp, steel, glass } from '../gfx/materials';
import { Flight } from './Escalators';
import type { Lane, Ramp } from './ramp';
import { GROUND, PASS, RISE } from './layout';
import type { Vest } from './Vestibule';

export type WayKind = 'stairs' | 'escalator' | 'back' | 'spiral' | 'plaza';
export type HouseKind = 'canopy' | 'temple' | 'brick' | 'modern' | 'hangar' | 'birch' | 'izba' | 'wave' | 'greenhouse' | 'crystal' | 'empire' | 'clock' | 'dome' | 'court';
type Rect = [x0: number, z0: number, x1: number, z1: number];

/** One entrance. Rectangles are given for the right-hand side of the avenue; s mirrors them. */
export interface Way {
  s: 1 | -1; kind: WayKind; house: HouseKind;
  /** Hole in the pavement, the ground taken by the building above it, and the gap in the wall of the underpass. */
  hole: Rect; keep: Rect; gap: [number, number];
  /** Middle of the door and the direction it opens to along z. */
  door: { x: number; z: number; e: 1 | -1 };
}

const Y = RISE, G = GROUND, Z = -97;
/** Flight of 18 steps, metres. */
const F = 5.58, HALF = 2.7;
/** The turning staircase: middles of the two flights and the landing between them. */
const BACK = { a: 22.42, b: 25.58, z: Z + F, end: Z + F + 1.8 };
/** Round stairs: centre, inner and outer radius, flat part at both ends and the whole turn. */
export const SPIRAL = { x: 24, z: -91, r0: 0.55, r1: 2.9, flat: 0.44, turn: 3 * Math.PI };
const COURT = { x0: 19.6, z: -91 };
const RAMP: Ramp = { z0: -95.1, y0: Y, z1: -95.1 + (G - Y) / Math.tan(Math.PI / 6), y1: G, k: 1 };

const PLAN: Record<WayKind, Pick<Way, 'hole' | 'keep' | 'gap' | 'door'>> = {
  stairs: { hole: [21, -95.3, 27, -84.54], keep: [20, -97, 28, -83.5], gap: [21, 27], door: { x: 24, z: -84.54, e: 1 } },
  escalator: { hole: [21, -94.4, 27, -83.8], keep: [20, -96, 28, -83], gap: [21, 27], door: { x: 24, z: -83.8, e: 1 } },
  back: { hole: [21, Z, 27, BACK.end], keep: [20, -98.2, 28, BACK.end + 1], gap: [21, 23.85], door: { x: 24, z: Z, e: -1 } },
  spiral: { hole: [20.9, -94.1, 27.1, -87.9], keep: [20, -95.2, 28, -87], gap: [22.3, 25.7], door: { x: 24, z: -87.9, e: 1 } },
  plaza: { hole: [COURT.x0, Z, 27, -78.54], keep: [18.8, -98, 27.9, -77.8], gap: [COURT.x0, 27], door: { x: 23.3, z: -78.54, e: 1 } },
};
const way = (s: 1 | -1, kind: WayKind, house: HouseKind): Way => ({ s, kind, house, ...PLAN[kind] });

/** Exit 1 is on the right of the avenue, exit 2 on the left. */
const EXITS: Record<StationId, [WayKind, HouseKind, WayKind, HouseKind]> = {
  rechnoy: ['escalator', 'wave', 'stairs', 'wave'],
  demidovskaya: ['back', 'brick', 'stairs', 'brick'],
  sovetov: ['escalator', 'temple', 'escalator', 'temple'],
  oktyabrya: ['stairs', 'modern', 'back', 'modern'],
  transmash: ['stairs', 'hangar', 'escalator', 'hangar'],
  kosmonavtov: ['spiral', 'dome', 'stairs', 'canopy'],
  vokzal: ['escalator', 'clock', 'plaza', 'court'],
  malakhova: ['plaza', 'court', 'stairs', 'canopy'],
  pavlovsky: ['stairs', 'birch', 'back', 'birch'],
  vlasikha: ['stairs', 'izba', 'back', 'izba'],
  pokrovskaya: ['back', 'brick', 'escalator', 'canopy'],
  yubileyny: ['spiral', 'dome', 'stairs', 'greenhouse'],
  kutuzovskaya: ['escalator', 'empire', 'stairs', 'empire'],
  potok: ['back', 'modern', 'spiral', 'dome'],
  izumrudny: ['stairs', 'crystal', 'spiral', 'dome'],
};
const cache = new Map<StationId, [Way, Way]>();
export function ways(id: StationId): [Way, Way] {
  let w = cache.get(id); if (!w) { const [a, p, b, q] = EXITS[id]; cache.set(id, (w = [way(1, a, p), way(-1, b, q)])); } return w;
}
export const wayAt = (id: StationId, x: number) => ways(id)[x < 0 ? 1 : 0];
export const HINT: Record<HouseKind, string> = {
  canopy: 'под красным навесом', temple: 'в павильоне с белыми колоннами', brick: 'в кирпичном павильоне с арками', modern: 'в белом доме с красной стеной', hangar: 'под стальными фермами', birch: 'под деревянной аркой', izba: 'в бревенчатом доме',
  wave: 'под синей стеклянной волной', greenhouse: 'в оранжерее', crystal: 'в зелёном кристалле', empire: 'в триумфальной арке', clock: 'под башней с часами', dome: 'под стеклянным куполом', court: 'во дворике ниже улицы',
};

/** Escalators to the street: people keep to the right, so the belt on the right goes away from you. */
export const streetLanes = (w: Way): Lane[] => [{ x: w.s * 24 - 2, belt: 0.8, ramp: RAMP }, { x: w.s * 24 + 2, belt: -0.8, ramp: RAMP }];

// ---------- round stairs
/** Angle from the lower door, 0 .. turn, of the point at (x, z) nearest to height y; and back. */
const spiralY = (a: number) => Y + ((G - Y) * Math.min(1, Math.max(0, (a - SPIRAL.flat) / (SPIRAL.turn - 2 * SPIRAL.flat))));
export function spiralFloor(s: number) {
  return (x: number, z: number, y: number): number | null => {
    const dx = (x * s - SPIRAL.x), dz = z - SPIRAL.z, r = Math.hypot(dx, dz); if (r < SPIRAL.r0 - 0.3 || r > SPIRAL.r1 + 0.3) return null;
    let a = Math.atan2(dx, -dz), best: number | null = null; if (a < -SPIRAL.flat) a += Math.PI * 2;
    for (; a <= SPIRAL.turn + SPIRAL.flat; a += Math.PI * 2) { const h = spiralY(a); if (h <= y + 0.55 && (best === null || h > best)) best = h; }
    return best;
  };
}
/** Point of the round stairs at an angle. */
export const spiralAt = (s: number, a: number, r: number) => ({ x: s * (SPIRAL.x + Math.sin(a) * r), z: SPIRAL.z - Math.cos(a) * r });

// ---------- building the part below the street
const STEP = () => M('stone', 0xa9adb0, { rough: 0.75 }), SIDE = () => M('stone', 0xc3c8cb, { rough: 0.6 });

/** A straight flight along z for x in x0..x1; dir is the direction of the way up. */
function flight(v: Vest, x0: number, x1: number, z: number, y: number, dir: 1 | -1, n: number, outdoors = false) {
  const { b, world } = v, step = STEP(), end = z + dir * n * 0.31, ramp: Ramp = { z0: z, y0: y, z1: end, y1: y + n * 0.15, k: 1 };
  for (let i = 0; i < n; i++) {
    const h = y + (i + 1) * 0.15, a = z + dir * i * 0.31, e = z + dir * Math.min(n * 0.31, i * 0.31 + 0.33), snowy = outdoors || h > 14.2;
    b.span(step, x0, h - 0.5, a, x1, h, e); b.span(snowy ? M(null, 0xe8edf2, { rough: 0.9 }) : M(null, 0xd8c13c, { rough: 0.7 }), x0 + 0.3, h - 0.01, a - dir * 0.004, x1 - 0.3, h + (snowy ? 0.012 : 0.005), a + dir * (snowy ? 0.12 : 0.04));
  }
  world.floor(x0, Math.min(z, end), x1, Math.max(z, end), dir > 0 ? y : ramp.y1, { y1: dir > 0 ? ramp.y1 : y, ramp, tread: 0.31, surface: outdoors || y > 13 ? 'snow' : 'stone' });
  return end;
}
/** Hand rail through points (z, floor height) at x; posts where the middle rail stands free. */
function rail(v: Vest, x: number, pts: [number, number][], posts = false) {
  const st = steel(); for (let i = 0; i < pts.length - 1; i++) v.b.tube(st, [x, pts[i][1] + 0.92, pts[i][0]], [x, pts[i + 1][1] + 0.92, pts[i + 1][0]], 0.026, 8);
  if (posts) for (const [q, h] of pts) v.b.tube(st, [x, h, q], [x, h + 0.92, q], 0.024, 8);
}
const strip = () => lamp(0xfff0da, 3.4);

/** Straight stairs of two flights, the plainest way out. */
function stairs(v: Vest, w: Way) {
  const { b, world } = v, c = w.s * 24, xa = c - 3, xb = c + 3, z1 = w.hole[3], step = STEP(), side = SIDE();
  const m = flight(v, xa, xb, Z, Y, 1, 18), mid = Y + HALF; b.span(step, xa, mid - 0.5, m, xb, mid, m + 1.3); world.floor(xa, m, xb, m + 1.3, mid); flight(v, xa, xb, m + 1.3, mid, 1, 18);
  for (const [x, o] of [[xa, -1], [xb, 1]] as const) { b.span(side, x, Y, Z, x + o * 0.3, G + 0.02, z1); world.box(x, Y - 0.5, Z, x + o * 0.3, G + 3, z1 - 0.1); }
  const pts: [number, number][] = [[Z - 0.3, Y], [Z, Y], [m, mid], [m + 1.3, mid], [z1, G], [z1 + 0.35, G]];
  for (const x of [xa + 0.1, xb - 0.1]) { rail(v, x, pts); for (let i = 1; i < 4; i++) b.tube(strip(), [x < c ? xa + 0.02 : xb - 0.02, pts[i][1] + 1.75, pts[i][0]], [x < c ? xa + 0.02 : xb - 0.02, pts[i + 1][1] + 1.75, pts[i + 1][0]], 0.03, 6); }
  rail(v, c, pts, true); world.box(c - 0.04, Y, Z, c + 0.04, G + 1, z1); lid(v, xa, xb, Z, w.hole[1]);
}
/** Ceiling between the underpass and the opening in the pavement. */
function lid(v: Vest, xa: number, xb: number, z0: number, z1: number) {
  const { b } = v, T = PASS.top; b.sweep(M('plaster', 0xf4f2ed, { rough: 0.75 }), [[xa, T], [xb, T]], z0, z1); b.span(SIDE(), xa - 0.3, T, z1, xb + 0.3, G + 0.2, z1 + 0.25); b.box(lamp(0xf4f8ff, 3), (xa + xb) / 2, T - 0.03, (z0 + z1) / 2, Math.min(2.4, xb - xa - 0.5), 0.05, 0.2);
}

/** Two belts and a narrow stair between them. */
function escalator(v: Vest, w: Way) {
  const { b, world, group, look } = v, c = w.s * 24, xa = c - 3, xb = c + 3, side = SIDE(), flat = M('granite', 0x9ea3a6, { rough: 0.35 }), [, h0, , h1] = w.hole;
  const f = new Flight(group, b, world, { x: c, half: 2.98, ramp: RAMP, lanes: streetLanes(w), stair: [-1.1, 1.1] }, { ...look.esc, lamps: 'none' }, [c, Y, RAMP.z0]); v.tick.push((t) => f.update(t));
  b.floor(flat, xa, RAMP.z1 + 1.9, xb, h1, G); world.floor(xa, Z - 0.05, xb, RAMP.z0, Y); world.floor(xa, RAMP.z1, xb, h1 + 0.05, G);
  for (const [x, o] of [[xa, -1], [xb, 1]] as const) { b.span(side, x, Y, Z, x + o * 0.3, G + 0.02, h1); world.box(x, Y - 0.5, Z, x + o * 0.3, G + 3, h1 - 0.1); b.tube(strip(), [x - o * 0.02, Y + 2.2, RAMP.z0], [x - o * 0.02, G + 2.2, RAMP.z1], 0.03, 6); }
  lid(v, xa, xb, Z, h0);
}

/** Two flights side by side with a turn between them: the door above looks the other way. */
function back(v: Vest, w: Way) {
  const { b, world } = v, s = w.s, X = (x: number) => s * x, side = SIDE(), step = STEP(), mid = Y + HALF, box = (m: ReturnType<typeof SIDE>, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, solid = true) => { b.span(m, X(x0), y0, z0, X(x1), y1, z1); if (solid) world.box(X(x0), y0, z0, X(x1), y1, z1); };
  const lo = (a: number, c: number): [number, number] => [Math.min(X(a), X(c)), Math.max(X(a), X(c))];
  flight(v, ...lo(21, 23.85), Z, Y, 1, 18); flight(v, ...lo(24.15, 27), BACK.z, mid, -1, 18); b.span(step, X(21), mid - 0.5, BACK.z, X(27), mid, BACK.end); world.floor(...([lo(21, 27)[0], BACK.z - 0.01, lo(21, 27)[1], BACK.end] as const), mid);
  // Outer walls, the wall between the flights and what is under the upper flight.
  box(side, 20.7, Y, Z, 21, G + 0.02, BACK.end); box(side, 27, Y, Z, 27.3, G + 0.02, BACK.end); box(side, 20.7, Y, BACK.end, 27.3, G + 0.02, BACK.end + 0.3); box(side, 23.85, Y, Z, 24.15, G + 0.9, BACK.z);
  for (const x of [20.7, 27.3]) world.box(X(x), G, Z, X(x) + 0.05, G + 3, BACK.end); world.box(X(20.7), G, BACK.end, X(27.3), G + 3, BACK.end + 0.3);
  const T = PASS.top; b.sweep(M('plaster', 0xf4f2ed, { rough: 0.75 }), [[lo(21, 23.85)[0], T], [lo(21, 23.85)[1], T]], Z, -95.3); box(side, 21, T + 0.01, Z - 0.02, 23.85, G + 0.4, -95.3); const seat = M('wood', 0x8a5f38, { rough: 0.6, snow: 0.25 }), a = X(22.42);
  for (let i = 0; i < 4; i++) b.box(seat, a, G + 0.44, Z + 0.2 + i * 0.2, 2.6, 0.06, 0.16, { bevel: 0.01 }); b.box(seat, a, G + 0.82, -95.98, 2.6, 0.3, 0.06, { rx: -0.15, bevel: 0.01 }); for (const e of [-1.15, 1.15]) b.tube(steel(), [a + e, G + 0.4, -96.02], [a + e, G + 0.98, -95.93], 0.025, 6);
  b.span(glass(0xc7dde2, 0.2), a - 1.4, G + 0.4, -95.38, a + 1.4, G + 1.2, -95.36); b.tube(steel(), [a - 1.42, G + 1.22, -95.37], [a + 1.42, G + 1.22, -95.37], 0.028, 8); world.box(X(21), G, -96.1, X(23.85), G + 1.3, -95.3);
  b.box(lamp(0xf4f8ff, 3), X(22.4), T - 0.03, -96.2, 1.8, 0.05, 0.2); b.box(strip(), X(24), G - 0.6, BACK.end - 0.03, 3.4, 0.1, 0.05); b.box(strip(), X(24), mid + 2.1, BACK.end - 0.03, 4.6, 0.06, 0.05);
  const up: [number, number][] = [[Z - 0.3, Y], [Z, Y], [BACK.z, mid], [BACK.end - 0.2, mid]], on: [number, number][] = [[BACK.end - 0.2, mid], [BACK.z, mid], [Z, G], [Z - 0.35, G]];
  rail(v, X(21.08), up); rail(v, X(23.77), up); rail(v, X(24.23), on); rail(v, X(26.92), on);
}

/** Round stairs with glass walls around a shining column. */
function spiral(v: Vest, w: Way) {
  const { b, world } = v, s = w.s, { x: cx, z: cz, r0, r1, flat, turn } = SPIRAL, C = s * cx, side = SIDE(), step = STEP(), st = steel(), n = 36, N = 48, T = PASS.top;
  const P = (a: number, r: number): [number, number] => { const q = spiralAt(s, a, r); return [q.x, q.z]; }, quad = (m: ReturnType<typeof SIDE>, q: [number, number, number][]) => { if (s < 0) q.reverse(); b.quad(m, q[0], q[1], q[2], q[3]); };
  // Steps: wedges with a riser and an underside.
  for (let i = 0; i < n; i++) {
    const a0 = flat + ((turn - 2 * flat) * i) / n, a1 = flat + ((turn - 2 * flat) * (i + 1)) / n, y = Y + ((G - Y) * (i + 1)) / n, d = (G - Y) / n, [ax, az] = P(a0, r0), [bx, bz] = P(a0, r1), [ex, ez] = P(a1, r0), [fx, fz] = P(a1, r1);
    quad(step, [[ax, y, az], [ex, y, ez], [fx, y, fz], [bx, y, bz]]); quad(step, [[ax, y - d, az], [ax, y, az], [bx, y, bz], [bx, y - d, bz]]); quad(step, [[ax, y - d - 0.12, az], [bx, y - d - 0.12, bz], [fx, y - 0.12, fz], [ex, y - 0.12, ez]]);
    quad(M(null, 0xd8c13c, { rough: 0.7 }), [P(a0, r0 + 0.1), P(a0 + 0.02, r0 + 0.1), P(a0 + 0.02, r1 - 0.1), P(a0, r1 - 0.1)].map(([x, z]): [number, number, number] => [x, y + 0.004, z]));
    // Outer string and both hand rails.
    quad(side, [[bx, y - d - 0.12, bz], [bx, y + 0.12, bz], [fx, y + d + 0.12, fz], [fx, y - 0.12, fz]]); const [gx, gz] = P(a0, r1 - 0.08), [hx, hz] = P(a1, r1 - 0.08); b.tube(st, [gx, y + 0.9, gz], [hx, y + d + 0.9, hz], 0.026, 6); if (i % 3 === 0) b.tube(st, [gx, y, gz], [gx, y + 0.9, gz], 0.018, 5);
  }
  world.floor(C - r1 - 0.3, cz - r1 - 0.3, C + r1 + 0.3, cz + r1 + 0.3, Y, { shape: spiralFloor(s) });
  b.cyl(st, C, (Y + G) / 2 + 0.6, cz, r0, r0, G - Y + 1.2, 28); for (let k = 0; k < 7; k++) b.torus(strip(), C, Y + 0.7 + k * 0.85, cz, r0 + 0.01, 0.025, 28, { rx: Math.PI / 2 }); b.sphere(lamp(0xfff0da, 2.6), C, G + 1.5, cz, 0.5, 24); world.box(C - 0.42, Y - 1, cz - 0.42, C + 0.42, G + 3, cz + 0.42);
  // Drum below the pavement; the lower door is towards the underpass, the upper one towards +z.
  const R = r1 + 0.12, half = 0.6;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, m = (a + a1) / 2, low = Math.abs(m > Math.PI ? m - Math.PI * 2 : m) < half, [ax, az] = P(a, R), [ex, ez] = P(a1, R), y0 = low ? T : Y;
    quad(side, [[ax, y0, az], [ex, y0, ez], [ex, G - 0.3, ez], [ax, G - 0.3, az]]);
    const [mx, mz] = P(m, R + 0.16); if (i % 2 === 0) { const gate = Math.abs(m - Math.PI) < 0.42; if (low) world.box(mx - 0.2, T, mz - 0.2, mx + 0.2, G - 0.6, mz + 0.2); else world.box(mx - 0.2, Y - 1, mz - 0.2, mx + 0.2, gate ? G - 0.6 : G + 3, mz + 0.2); if (!low) continue; world.box(mx - 0.2, G - 0.6, mz - 0.2, mx + 0.2, G + 3, mz + 0.2); }
  }
  // Pavement between the round hole and its square cut-out.
  const [h0x, h0z, h1x, h1z] = w.hole, sq: [number, number][] = [[-(h1x - cx), -(h1z - cz)], [h1x - cx, -(h1z - cz)], [h1x - cx, -(h0z - cz)], [-(h1x - cx), -(h0z - cz)]], hole = Array.from({ length: N }, (_, i): [number, number] => [Math.cos((i / N) * Math.PI * 2) * R, Math.sin((i / N) * Math.PI * 2) * R]);
  b.shape(M('stone', 0x9aa0a4, { rough: 0.7, snow: 0.4 }), sq, 0.3, C, G - 0.302, cz, { rx: -Math.PI / 2 }, [hole]); void h0x;
  world.floor(C - 1.3, cz + r1 - 0.2, C + 1.3, h1z + 0.05, G); b.floor(STEP(), C - 1.7, Z, C + 1.7, cz - 2.4, Y); b.shape(STEP(), hole, 0.1, C, Y - 0.106, cz, { rx: -Math.PI / 2 }); world.floor(C - 1.7, Z - 0.05, C + 1.7, cz - r1 + 0.6, Y);
  for (const e of [-1, 1]) { b.span(side, C + e * 1.7, Y, Z, C + e * 2.0, T, cz - r1 + 0.5); world.box(C + e * 1.7, Y - 0.5, Z, C + e * 2.0, T, cz - r1 + 0.5); }
  b.sweep(M('plaster', 0xf4f2ed, { rough: 0.75 }), [[C - 1.7, T], [C + 1.7, T]], Z, cz - r1 + 0.5); b.box(lamp(0xf4f8ff, 3), C, T - 0.03, -95.6, 1.6, 0.05, 0.2);
}

/** Courtyard below the street: open sky, shop windows, a tree and wide steps. */
function plaza(v: Vest, w: Way) {
  const { b, world } = v, s = w.s, X = (x: number) => s * x, side = M('stone', 0xb9a48a, { rough: 0.7, snow: 0.3 }), pave = M('paving', 0xd8c4b0, { rough: 0.85 }), [x0, , x1, z1] = w.hole, a = Math.min(X(x0), X(x1)), c = Math.max(X(x0), X(x1)), zs = z1 - F * 2 - 1.3;
  b.floor(pave, a, Z, c, zs, Y); world.floor(a, Z - 0.05, c, zs + 0.02, Y, { surface: 'snow' });
  const m = flight(v, a, c, zs, Y, 1, 18, true); b.span(STEP(), a, Y + HALF - 0.5, m, c, Y + HALF, m + 1.3); world.floor(a, m, c, m + 1.3, Y + HALF, { surface: 'snow' }); flight(v, a, c, m + 1.3, Y + HALF, 1, 18, true);
  for (const [x, o] of [[a, -1], [c, 1]] as const) { b.span(side, x, Y, Z, x + o * 0.3, G + 0.02, z1); world.box(x, Y - 0.5, Z, x + o * 0.3, G + 3, z1 - 0.1); rail(v, x - o * 0.1, [[zs - 0.3, Y], [zs, Y], [m, Y + HALF], [m + 1.3, Y + HALF], [z1, G], [z1 + 0.35, G]]); }
  const mid = (a + c) / 2; rail(v, mid, [[zs, Y], [m, Y + HALF], [m + 1.3, Y + HALF], [z1, G]], true); world.box(mid - 0.04, Y, zs, mid + 0.04, G + 1, z1);
  // The wall above the underpass, shop windows on both sides, a bench around the tree.
  b.span(side, a - 0.3, PASS.top - 0.2, Z - 0.28, c + 0.3, G + 0.02, Z); world.box(a, G - 0.5, Z - 0.35, c, G + 3, Z);
  for (const [x, o, col, warm] of [[a, 1, 0x2f6e5a, 0xffe2b0], [c, -1, 0x9a3b2f, 0xffd2a0]] as const) { b.box(M(null, col, { rough: 0.5 }), x + o * 0.05, Y + 1.7, -94, 0.1, 3.4, 4.6, { bevel: 0.02 }); b.box(lamp(warm, 1.3), x + o * 0.105, Y + 1.45, -94, 0.02, 1.9, 4.0); for (const q of [-1.1, 0, 1.1]) b.box(M(null, col, { rough: 0.5 }), x + o * 0.12, Y + 1.45, -94 + q, 0.05, 2.0, 0.07); b.box(M(null, col, { rough: 0.6 }), x + o * 0.5, Y + 2.75, -94, 0.95, 0.07, 4.6, { rz: -o * 0.22 }); }
  const tx = X(23.3), tz = -93.4; b.cyl(M('wood', 0x8a5a34, { rough: 0.7 }), tx, Y + 0.24, tz, 0.85, 0.85, 0.48, 20); b.cyl(M('snow', 0xf1f5fa, { rough: 0.9 }), tx, Y + 0.49, tz, 0.6, 0.6, 0.04, 20); world.box(tx - 0.8, Y, tz - 0.8, tx + 0.8, Y + 2, tz + 0.8);
  b.cyl(M('wood', 0x4a3326), tx, Y + 1.0, tz, 0.07, 0.05, 1.2, 8); for (let i = 0; i < 9; i++) { const q = i / 9; b.cyl(M('snow', 0x1d4a30, { rough: 0.95, snow: 0.45 }), tx, Y + 1.1 + q * 2.6, tz, (1 - q) * 0.85 + 0.08, (1 - q) * 0.4, 0.42, 14); } for (let i = 0; i < 26; i++) { const q = i / 26, r = (1 - q) * 0.86 + 0.1, t = q * 30; b.sphere(lamp([0xffd070, 0xff5a40, 0x60b0ff][i % 3], 3), tx + Math.cos(t) * r, Y + 1.0 + q * 2.7, tz + Math.sin(t) * r, 0.035, 6); }
  // Strings of lights across the yard.
  for (const z of [-95.6, -93.4, -91.2]) for (let i = 0; i < 14; i++) { const q = i / 13, y = (t: number) => G + 0.3 - Math.sin(t * Math.PI) * 0.8; b.sphere(lamp(0xffdf9e, 3.2), a + (c - a) * q, y(q), z, 0.05, 8); if (i) b.tube(M(null, 0x23272a, {}), [a + (c - a) * (q - 1 / 13), y(q - 1 / 13) + 0.05, z], [a + (c - a) * q, y(q) + 0.05, z], 0.008, 4); }
}

export function buildWay(v: Vest, w: Way) { ({ stairs, escalator, back, spiral, plaza })[w.kind](v, w); }
