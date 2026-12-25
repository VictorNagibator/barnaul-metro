/** Ticket hall, underpass and stairs to the street. The plan comes from layout.ts, the looks from vestibules.ts. */
import * as THREE from 'three';
import { Builder, type P2 } from '../gfx/Builder';
import { M, lamp, steel, darkSteel, glass, blackMat } from '../gfx/materials';
import { TEXT, DISPLAY, logo, mapPoster, panel, poster, textSign } from '../gfx/signs';
import { LINES, type StationInfo } from '../data/network';
import type { World } from '../core/Physics';
import { rng } from '../core/math';
import { SIDES } from './parts';
import { LOBBY } from './Hall';
import { GROUND, PASS, RISE, ROOM, STAIR, type Layout, type Spot } from './layout';
import type { VestLook } from './vestibules';

/** Stair profile height at z. */
export function stairY(z: number): number {
  const f = 5.58, d = z - STAIR.z0;
  if (d <= 0) return RISE; if (d < f) return RISE + (2.7 * d) / f; if (d < f + 1.3) return RISE + 2.7;
  if (d < f * 2 + 1.3) return RISE + 2.7 + (2.7 * (d - f - 1.3)) / f; return GROUND;
}

/** Top of the tread at z on the street stairs, for feet. */
export function treadY(_: number, z: number): number {
  const f = 5.58, d = z - STAIR.z0, n = (q: number) => 0.15 * Math.min(18, Math.floor(q / 0.31) + 1);
  if (d <= 0) return RISE; if (d < f) return RISE + n(d); if (d < f + 1.3) return RISE + 2.7;
  return d < f * 2 + 1.3 ? RISE + 2.7 + n(d - f - 1.3) : GROUND;
}

/** Everything a station needs to dress its ticket hall. Heights are world heights: Y is the floor, T the ceiling. */
export interface Vest {
  b: Builder; world: World; info: StationInfo; L: Layout; look: VestLook; r: () => number;
  Y: number; X: number; T: number; z0: number; z1: number;
  add(o: THREE.Object3D, x: number, y: number, z: number, ry?: number): void;
  solid(x0: number, z0: number, x1: number, z1: number, h?: number): void;
}

export function machineScreen(g: CanvasRenderingContext2D, W: number, H: number) {
  g.fillStyle = '#0f5fb8'; g.fillRect(0, 0, W, H); logo(g, W * 0.16, H * 0.13, H * 0.17, '#fff', '#e0352b');
  g.fillStyle = '#fff'; g.font = `700 ${H * 0.085}px ${DISPLAY}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('Билеты', W * 0.33, H * 0.135);
  ['Разовый билет', 'Карта «Алтын»', 'Пополнить карту'].forEach((t, i) => { g.fillStyle = i ? '#fff' : '#ffd23f'; g.beginPath(); g.roundRect(W * 0.07, H * (0.29 + i * 0.21), W * 0.86, H * 0.17, H * 0.03); g.fill(); g.fillStyle = '#12222f'; g.font = `700 ${H * 0.075}px ${TEXT}`; g.fillText(t, W * 0.13, H * (0.38 + i * 0.21)); });
}

export type MachineKind = 'modern' | 'totem' | 'classic' | 'retro' | 'industrial' | 'wood';
/** Ticket machine: local +z looks at the customer. */
function machine(v: Vest, m: Spot, kind: MachineKind, color: number) {
  const { b, Y } = v, st = steel(), sn = Math.sin(m.ry), cs = Math.cos(m.ry);
  const screen = (w: number, h: number, y: number, d: number, tilt = 0) => { const s = panel(w, h, 620, machineScreen, { glow: 1.15 }); s.rotation.order = 'YXZ'; s.rotation.x = -tilt; v.add(s, m.x + sn * d, Y + y, m.z + cs * d, m.ry); };
  const body = M(null, color, { rough: 0.35 }), pale = M(null, 0xeef1f3, { rough: 0.35 }), black = blackMat(), slot = lamp(0x5dffa0, 2);
  b.at(m.x, Y, m.z, m.ry, () => {
    // Banknote slot, card reader and delivery tray at a given front depth.
    const parts = (y: number, d: number, w = 0.24) => { b.box(black, -w, y, d, 0.3, 0.05, 0.03); b.box(slot, -w, y + 0.05, d + 0.005, 0.3, 0.012, 0.03); b.box(black, w, y + 0.03, d, 0.13, 0.17, 0.05, { bevel: 0.01 }); b.box(black, 0, y - 0.36, d - 0.01, 0.5, 0.16, 0.08, { bevel: 0.02 }); };
    if (kind === 'modern') { b.box(body, 0, 1.0, 0, 1.15, 2.0, 0.76, { bevel: 0.05 }); b.box(pale, 0, 1.12, 0.33, 0.98, 1.5, 0.14, { bevel: 0.03 }); parts(0.92, 0.4); }
    else if (kind === 'totem') { b.box(body, 0, 1.12, 0, 0.94, 2.24, 0.42, { bevel: 0.12 }); b.box(black, 0, 1.22, 0.2, 0.82, 1.86, 0.06, { bevel: 0.025 }); b.box(st, 0, 0.03, 0.04, 1.1, 0.06, 0.62, { bevel: 0.02 }); for (const q of SIDES) b.box(v.look.light, q * 0.455, 1.2, 0.19, 0.02, 1.8, 0.05); parts(0.86, 0.235, 0.2); }
    else if (kind === 'classic') { b.box(body, 0, 1.06, -0.05, 1.24, 2.12, 0.56, { bevel: 0.02 }); const fr = v.look.frame; b.box(fr, 0, 0.16, 0, 1.36, 0.32, 0.7, { bevel: 0.03 }); b.box(fr, 0, 2.14, 0, 1.4, 0.14, 0.74, { bevel: 0.03 }); b.shape(fr, [[-0.6, 0], [0.6, 0], [0.42, 0.2], [0, 0.3], [-0.42, 0.2]], 0.3, 0, 2.21, -0.1, { bevel: 0.015 }); for (const q of SIDES) { b.cyl(fr, q * 0.57, 1.2, 0.24, 0.05, 0.045, 1.76, 12); b.sphere(fr, q * 0.57, 0.36, 0.24, 0.07, 10); } b.box(pale, 0, 1.24, 0.22, 0.9, 1.3, 0.05, { bevel: 0.015 }); parts(0.92, 0.26); }
    else if (kind === 'retro') { b.box(body, 0, 0.52, 0, 1.2, 1.04, 0.84, { bevel: 0.14 }); b.box(pale, 0, 0.98, 0.16, 1.08, 0.1, 0.56, { bevel: 0.03, rx: 0.35 }); b.box(body, 0, 1.5, -0.14, 1.12, 0.98, 0.52, { bevel: 0.16 }); b.box(black, 0, 1.52, 0.1, 0.92, 0.76, 0.06, { bevel: 0.025 }); for (let k = 0; k < 6; k++) b.cyl(k % 2 ? lamp(0xffb347, 1.6) : pale, -0.4 + k * 0.16, 1.03, 0.3, 0.035, 0.035, 0.05, 14, { rx: 0.35 }); parts(0.74, 0.42); }
    else if (kind === 'industrial') { b.box(M('rivet', 0x9aa1a5, { rough: 0.5, metal: 0.7 }), 0, 1.02, 0, 1.18, 2.04, 0.72, { bevel: 0.02 }); b.box(body, 0, 1.92, 0.03, 1.22, 0.2, 0.74, { bevel: 0.02 }); for (let k = 0; k < 7; k++) b.box(k % 2 ? black : M(null, 0xf0c22c, { rough: 0.5 }), -0.51 + k * 0.17, 0.1, 0.362, 0.17, 0.18, 0.02); b.box(black, 0, 1.4, 0.35, 0.84, 0.74, 0.05, { bevel: 0.02 }); b.cyl(lamp(0xffb45a, 3), 0, 2.14, 0.1, 0.07, 0.07, 0.16, 12); b.torus(darkSteel(), 0, 2.14, 0.1, 0.09, 0.01, 16, { rx: Math.PI / 2 }); parts(0.88, 0.38); }
    else { const w = M('wood', color, { rough: 0.6 }), t = M('wood', 0xe2bd8a, { rough: 0.5 }); b.box(w, 0, 0.95, 0, 1.12, 1.9, 0.66, { bevel: 0.02 }); for (const q of SIDES) b.cyl(M('log', 0xb98552, { rough: 0.7 }), q * 0.56, 0.95, 0.28, 0.09, 0.09, 1.9, 12); b.shape(t, [[-0.78, 0], [0.78, 0], [0, 0.52]], 0.72, 0, 1.9, -0.3, { bevel: 0.02 }); b.box(t, 0, 1.0, 0.33, 0.9, 1.5, 0.04, { bevel: 0.015 }); parts(0.9, 0.36); }
  });
  if (kind === 'modern') screen(0.72, 0.62, 1.42, 0.405); else if (kind === 'totem') screen(0.7, 0.62, 1.56, 0.236); else if (kind === 'classic') screen(0.72, 0.62, 1.5, 0.25); else if (kind === 'retro') screen(0.8, 0.64, 1.52, 0.135); else if (kind === 'industrial') screen(0.74, 0.64, 1.4, 0.38); else screen(0.72, 0.6, 1.4, 0.352);
  const hw = Math.abs(sn) > 0.5 ? 0.42 : 0.6, hd = Math.abs(sn) > 0.5 ? 0.6 : 0.42; v.solid(m.x - hw, m.z - hd, m.x + hw, m.z + hd, 2);
}

export type Outline = 'rect' | 'arch' | 'round' | 'hex' | 'oval' | 'tall';
const SILL = 1.06;
/** Outline of a ticket window: x across, y above the floor. */
function outline(kind: Outline): P2[] {
  const ring = (rx: number, ry: number, cy: number, n: number, a0 = 0): P2[] => Array.from({ length: n }, (_, i) => { const a = a0 + (i * 2 * Math.PI) / n; return [Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
  if (kind === 'round') return ring(0.72, 0.72, SILL + 0.72, 36); if (kind === 'oval') return ring(1.05, 0.68, SILL + 0.68, 40); if (kind === 'hex') return ring(0.98, 0.8, SILL + 0.7, 6);
  const w = kind === 'tall' ? 0.62 : 0.86, h = kind === 'arch' ? 0.85 : kind === 'tall' ? 1.5 : 1.22; if (kind !== 'arch') return [[-w, SILL], [w, SILL], [w, SILL + h], [-w, SILL + h]];
  return [[-w, SILL], [w, SILL], ...Array.from({ length: 15 }, (_, i): P2 => { const a = (i / 14) * Math.PI; return [Math.cos(a) * w, SILL + h + Math.sin(a) * 0.6]; })];
}

/** Side wall with real ticket windows and a lit office behind them. */
function deskWall(v: Vest, s: 1 | -1) {
  const { b, world, look, L, Y, X, T, z0, z1 } = v, wins = L.kiosk ? [] : L.windows.filter((w) => w.x * s > 0).sort((p, q) => p.z - q.z), xa = Math.min(s * X, s * (X + 0.3)), hole = outline(look.desk.outline);
  world.box(xa, Y - 0.5, z0, xa + 0.3, T, z1);
  let z = z0; const HW = 1.2;
  for (const w of wins) { const za = Math.max(z, w.z - HW); if (za > z + 0.001) b.span(look.wall, xa, Y, z, xa + 0.3, T, za); const zb = w.z + HW; b.shape(look.wall, [[w.z - zb, Y], [w.z - za, Y], [w.z - za, T], [w.z - zb, T]], 0.3, xa, 0, w.z, { ry: Math.PI / 2 }, [hole.map(([x, y]): P2 => [x, y + Y])]); z = zb; }
  b.span(look.wall, xa, Y, z, xa + 0.3, T, z1);
  if (!wins.length) return;
  // The office: a shallow room with its own light.
  const za = wins[0].z - 1.3, zb = wins[wins.length - 1].z + 1.3, x0 = s * (X + 0.3), x1 = s * (X + 2.7), back = M('plaster', look.desk.back, { rough: 0.8, glow: 0.42 }), wood = M('wood', 0xb98a5a, { rough: 0.5, glow: 0.12 }), y0 = Y + 0.02;
  b.floor(wood, Math.min(x0, x1), za, Math.max(x0, x1), zb, y0); b.floor(M('plaster', 0xf4f1ea, { rough: 0.8, glow: 0.4 }), Math.min(x0, x1), za, Math.max(x0, x1), zb, Y + 2.9, true);
  b.span(back, x1, Y, za, x1 + s * 0.1, Y + 2.9, zb); b.span(back, x0, Y, za - 0.1, x1, Y + 2.9, za); b.span(back, x0, Y, zb, x1, Y + 2.9, zb + 0.1); b.box(lamp(0xfff3df, 2.6), (x0 + x1) / 2, Y + 2.87, (za + zb) / 2, 0.3, 0.04, zb - za - 0.6);
  wins.forEach((w, i) => { window1(v, w, true); office(v, w, i); });
  // Shelves with folders and a wall calendar.
  for (const y of [1.55, 2.0]) { b.box(wood, x1 - s * 0.14, Y + y, (za + zb) / 2, 0.26, 0.03, zb - za - 0.3); for (let q = za + 0.4; q < zb - 0.4; q += 0.09) if (v.r() < 0.62) { const h = 0.24 + v.r() * 0.1; b.box(M(null, [0x2f5d8a, 0xb23a30, 0x3c7a55, 0xd9a13b, 0x6b7177][Math.floor(v.r() * 5)], { rough: 0.6, glow: 0.12 }), x1 - s * 0.14, Y + y + h / 2 + 0.015, q, 0.2, h, 0.07); } }
}

/** Counter side of a window: frame, glass with a slot, tray, card reader. inWall keeps the outline shape. */
function window1(v: Vest, w: Spot, inWall: boolean) {
  const { b, look, Y } = v, k = look.desk, pts = inWall ? outline(k.outline) : outline('rect');
  b.at(w.x, Y, w.z, w.ry, () => {
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; b.tube(look.frame, [p[0], p[1], 0.01], [q[0], q[1], 0.01], 0.055, 8); b.sphere(look.frame, p[0], p[1], 0.01, 0.055, 8); }
    b.box(k.counter, 0, 1.02, 0.12, 2.0, 0.07, 0.56, { bevel: 0.02 }); if (inWall) { b.box(k.counter, 0, 0.98, -0.45, 2.0, 0.06, 0.9, { bevel: 0.02 }); for (const q of SIDES) b.box(look.frame, q * 0.75, 0.86, 0.16, 0.07, 0.26, 0.34, { bevel: 0.02 }); }
    b.box(glass(0xd2e6ea, 0.12), 0, SILL + 0.86, -0.12, 2.0, 1.4, 0.015); b.box(steel(), 0, SILL + 0.03, 0.02, 0.5, 0.02, 0.34, { bevel: 0.008 }); b.cyl(darkSteel(), 0, SILL + 0.5, -0.11, 0.07, 0.07, 0.03, 18, { rx: Math.PI / 2 });
    b.box(blackMat(), 0.55, 1.1, 0.2, 0.1, 0.04, 0.17, { rx: 0.35, bevel: 0.01 }); b.box(lamp(0x7fd0ff, 1.4), 0.55, 1.124, 0.18, 0.07, 0.006, 0.07, { rx: 0.35 });
  });
}
/** Clerk's desk: monitor, cash box, paper, chair. */
function office(v: Vest, w: Spot, i: number) {
  const { b, Y } = v;
  b.at(w.x, Y, w.z, w.ry, () => {
    b.box(blackMat(), i % 2 ? 0.62 : -0.62, 1.32, -0.62, 0.46, 0.32, 0.035, { bevel: 0.01, ry: i % 2 ? -0.5 : 0.5 }); b.box(darkSteel(), i % 2 ? 0.62 : -0.62, 1.09, -0.62, 0.05, 0.16, 0.05); b.box(M(null, 0xd9d4c8, { rough: 0.6, glow: 0.1 }), i % 2 ? -0.55 : 0.55, 1.07, -0.6, 0.34, 0.11, 0.26, { bevel: 0.01 }); b.box(M(null, 0xffffff, { rough: 0.8, glow: 0.15 }), 0.1, 1.018, -0.45, 0.21, 0.012, 0.29, { ry: 0.2 });
    b.cyl(M(null, 0xc9402f, { rough: 0.4 }), i % 2 ? 0.2 : -0.24, 1.06, -0.66, 0.035, 0.04, 0.09, 14);
    b.box(M('fabric', 0x3a4652, { rough: 0.9 }), 0, 0.62, -1.15, 0.5, 0.09, 0.48, { bevel: 0.03 }); b.box(M('fabric', 0x3a4652, { rough: 0.9 }), 0, 1.05, -1.42, 0.46, 0.62, 0.07, { bevel: 0.03 }); b.cyl(darkSteel(), 0, 0.33, -1.15, 0.03, 0.03, 0.52, 8);
  });
}

/** Free-standing ticket office. */
function kiosk(v: Vest) {
  const { b, look, L, Y, info } = v, k = L.kiosk!, { x0, z0, x1, z1 } = k, H = 2.45, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, base = look.desk.body ?? look.plinth;
  b.span(base, x0, Y, z0, x1, Y + 0.98, z1, { bevel: 0.03 }); b.span(M('wood', 0xb98a5a, { rough: 0.5 }), x0 + 0.05, Y + 0.975, z0 + 0.05, x1 - 0.05, Y + 0.99, z1 - 0.05);
  const gl = glass(0xd2e6ea, 0.14); for (const [a, c, d, e] of [[x0, z0, x1, z0 + 0.02], [x0, z1 - 0.02, x1, z1], [x0, z0, x0 + 0.02, z1], [x1 - 0.02, z0, x1, z1]]) b.span(gl, a, Y + 0.98, c, d, Y + H, e);
  for (const x of [x0 + 0.04, x1 - 0.04]) for (const z of [z0 + 0.04, z1 - 0.04]) b.box(look.frame, x, Y + H / 2 + 0.3, z, 0.1, H, 0.1, { bevel: 0.02 });
  b.span(look.desk.roof ?? base, x0 - 0.35, Y + H, z0 - 0.35, x1 + 0.35, Y + H + 0.52, z1 + 0.35, { bevel: 0.06 }); b.box(lamp(0xfff3df, 2.4), cx, Y + H - 0.02, cz, x1 - x0 - 0.8, 0.04, 0.4);
  for (const [i, w] of L.windows.entries()) { window1(v, w, false); office(v, w, i); const sg = textSign(Math.min(3, x1 - x0), 0.4, 'Касса', { bg: look.sign, fg: look.signInk, glow: 1.25, align: 'center', font: DISPLAY }); const f = Math.abs(Math.sin(w.ry)) > 0.5; v.add(sg, f ? w.x + Math.sin(w.ry) * 0.362 : cx, Y + H + 0.26, f ? cz : w.z + Math.cos(w.ry) * 0.362, w.ry); }
  v.solid(x0 - 0.25, z0 - 0.25, x1 + 0.25, z1 + 0.25, 3); void info;
}

/** Attendant's booth in the middle of the gate line. */
function booth(v: Vest) {
  const { b, look, L, Y } = v, z = L.gateZ, { shape, body, cap } = look.booth, desk = M('wood', 0xa9774a, { rough: 0.5 });
  if (shape === 'box') {
    b.box(body, 0, Y + 0.5, z, 2.9, 1.0, 2.3, { bevel: 0.05 }); b.box(glass(0xc4dbe0, 0.2), 0, Y + 1.55, z, 2.8, 1.1, 2.2); b.box(cap, 0, Y + 2.2, z, 3.0, 0.24, 2.4, { bevel: 0.04 }); for (const x of [-1.38, 1.38]) for (const q of [-1.08, 1.08]) b.box(look.frame, x, Y + 1.6, z + q, 0.06, 1.2, 0.06);
  } else {
    const n = shape === 'round' ? 32 : 6, R = shape === 'round' ? 1.36 : 1.46, ry = 0; b.cyl(body, 0, Y + 0.5, z, R, R, 1.0, n, { ry }); b.cyl(glass(0xc4dbe0, 0.2), 0, Y + 1.55, z, R - 0.06, R - 0.06, 1.1, n, { ry }); b.cyl(cap, 0, Y + 2.2, z, R + 0.1, R + 0.1, 0.24, n, { ry }); b.torus(look.light, 0, Y + 2.07, z, R + 0.02, 0.018, n, { rx: Math.PI / 2 });
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; b.cyl(look.frame, Math.cos(a) * (R - 0.05), Y + 1.55, z - Math.sin(a) * (R - 0.05), 0.03, 0.03, 1.1, 8); }
  }
  b.cyl(desk, 0, Y + 1.005, z, 1.1, 1.1, 0.02, 24); b.box(blackMat(), 0.6, Y + 1.22, z - 0.55, 0.42, 0.28, 0.03, { bevel: 0.01, ry: 2.7 }); b.box(blackMat(), -0.55, Y + 1.07, z + 0.4, 0.2, 0.1, 0.16, { bevel: 0.02 }); b.box(lamp(0xfff2e0, 2.4), 0, Y + 2.07, z, 1.4, 0.03, 0.4);
  v.world.box(-1.5, Y, z - 1.2, 1.5, Y + 2.3, z + 1.2);
  const d = shape === 'box' ? 1.21 : shape === 'round' ? 1.47 : 1.37; for (const e of SIDES) v.add(textSign(shape === 'box' ? 2.2 : 1.2, 0.19, shape === 'box' ? 'Дежурный по станции' : 'Дежурный', { bg: look.sign, fg: look.signInk, align: 'center', glow: 1.1 }), 0, Y + 2.2, z + e * d, e > 0 ? 0 : Math.PI);
}

export function buildVestibule(group: THREE.Group, b: Builder, world: World, info: StationInfo, L: Layout, look: VestLook, seed: number) {
  const add = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; group.add(o); };
  const Y = RISE, { z0, z1 } = ROOM, X = L.half, T = Y + L.top, st = steel(), white = M('plaster', 0xf4f2ed, { rough: 0.75 }), floorM = look.floor;
  const v: Vest = { b, world, info, L, look, r: rng(seed + 31), Y, X, T, z0, z1, add, solid: (x0, za, x1, zb, h = 3) => { world.box(x0, Y, za, x1, Y + h, zb); } };

  // Room shell
  b.floor(floorM, -X, z0, X, z1, Y); world.floor(-X, z0 - 0.3, X, z1, Y);
  deskWall(v, 1); deskWall(v, -1);
  for (const s of SIDES) b.span(look.plinth, s * X, Y, z0, s * (X - 0.04), Y + 0.22, z1);
  // Escalator side: wall with a vaulted opening.
  const op: P2[] = LOBBY.map(([x, y]) => [x, y + Y + (y === 0 ? 0.004 : 0)]);
  b.shape(look.wall, [[-X, Y], [X, Y], [X, T], [-X, T]], 0.3, 0, 0, z1, {}, [op]);
  for (let i = 0; i < op.length - 1; i++) b.tube(look.frame, [op[i][0], op[i][1], z1 - 0.02], [op[i + 1][0], op[i + 1][1], z1 - 0.02], 0.06, 8);
  for (const s of SIDES) world.box(s * 3.65, Y, z1, s * X, T, z1 + 0.4);
  // Doors to the underpass. The tiles of the underpass start right behind this wall.
  for (const s of SIDES) { b.span(look.wall, s * 5, Y, z0 - 0.22, s * X, T, z0); world.box(s * 5, Y - 0.5, z0 - 0.3, s * X, T, z0); }
  b.span(look.wall, -5, Y + 2.75, z0 - 0.22, 5, T, z0);
  for (const x of [-5, -3, -1, 1, 3, 5]) { b.box(look.frame, x, Y + 1.375, z0 - 0.15, 0.08, 2.75, 0.12); if (Math.abs(x) > 1) world.box(x - 0.04, Y, z0 - 0.21, x + 0.04, Y + 2.7, z0 - 0.09); }
  b.span(look.frame, -5, Y + 2.3, z0 - 0.21, 5, Y + 2.38, z0 - 0.09); b.span(glass(), -5, Y + 2.38, z0 - 0.16, 5, Y + 2.75, z0 - 0.14);
  // Glass leaves standing open.
  for (const x of [-4.92, -3.08, -2.92, -1.08, 1.08, 2.92, 3.08, 4.92]) { b.box(glass(0xc7dde2, 0.2), x, Y + 1.15, z0 + 0.42, 0.02, 2.2, 0.86); b.box(st, x, Y + 1.15, z0 + 0.84, 0.045, 2.2, 0.045); b.box(st, x, Y + 1.05, z0 + 0.72, 0.09, 0.5, 0.03, { bevel: 0.012 }); }
  // Floor guide line to the escalators.
  for (const s of SIDES) b.floor(M('tactile', 0xf0c22c, { rough: 0.7 }), s * 4.3 - 0.15, -96.5, s * 4.3 + 0.15, L.gateZ - 1.9, Y + 0.009);

  look.build(v);
  booth(v);
  for (const m of L.machines) machine(v, m, look.machine, look.machineColor);
  if (L.kiosk) kiosk(v);

  // Signs above the machines and the windows, on whichever wall they stand.
  const wallSign = (list: Spot[], text: string, y: number, d: number, w: number) => {
    const m0 = list[0], c = list.reduce((a, q) => [a[0] + q.x / list.length, a[1] + q.z / list.length], [0, 0]), side = Math.abs(Math.sin(m0.ry)) > 0.5, x = side ? Math.sign(c[0]) * X - Math.sign(c[0]) * d : c[0], z = side ? c[1] : z0 + d;
    add(textSign(w, 0.42, text, { bg: look.sign, fg: look.signInk, glow: 1.15, align: 'center', font: DISPLAY }), x, Y + y, z, m0.ry); b.box(blackMat(), x - Math.sin(m0.ry) * (d / 2 + 0.01), Y + y, z - Math.cos(m0.ry) * (d / 2 + 0.01), side ? d : w + 0.1, 0.5, side ? w + 0.1 : d, { bevel: 0.01 });
  };
  const attached = L.machines.every((m) => Math.abs(m.x) > X - 1 || m.z < z0 + 1);
  if (attached) wallSign(L.machines, 'Билеты', 2.72, 0.09, Math.min(4.4, L.machines.length * 1.5)); else { const m = L.machines, x = (m[0].x + m[m.length - 1].x) / 2, w = 3.4; for (const e of SIDES) add(textSign(w, 0.4, 'Билеты', { bg: look.sign, fg: look.signInk, glow: 1.15, align: 'center', font: DISPLAY }), x, Y + 2.72, m[0].z + e * 0.052, e > 0 ? 0 : Math.PI); b.box(blackMat(), x, Y + 2.72, m[0].z, w + 0.1, 0.48, 0.09, { bevel: 0.01 }); for (const e of SIDES) b.tube(darkSteel(), [x + e * 1.5, Y + 2.9, m[0].z], [x + e * 1.5, T, m[0].z], 0.015, 6); }
  if (!L.kiosk) wallSign(L.windows, L.windows.length > 1 ? 'Кассы' : 'Касса', look.desk.signY ?? 2.72, 0.09, 3);

  // Signs above the gates, readable from both sides.
  const gc = 2.85 + (L.gates - 1) * 0.475, over = (x: number, front: string, fbg: string, back: string, bbg: string) => {
    b.box(blackMat(), x, Y + 2.95, L.gateZ, 3.9, 0.54, 0.08, { bevel: 0.01 });
    add(textSign(3.8, 0.46, front, { bg: fbg, align: 'center', glow: 1.25 }), x, Y + 2.95, L.gateZ - 0.05, Math.PI); add(textSign(3.8, 0.46, back, { bg: bbg, align: 'center', glow: 1.25 }), x, Y + 2.95, L.gateZ + 0.05);
    for (const s of SIDES) b.tube(darkSteel(), [x + s * 1.5, Y + 3.2, L.gateZ], [x + s * 1.5, T, L.gateZ], 0.015, 6);
  };
  over(-gc, 'Вход. Приложите билет', '#1f8a4c', 'Нет выхода', '#b3261e'); over(gc, 'Нет входа', '#b3261e', 'Выход в город', '#1f8a4c');

  // Security frames by the doors.
  for (const x of [-4, 4]) { for (const s of SIDES) { b.box(M(null, 0xdfe3e6, { rough: 0.35 }), x + s * 0.5, Y + 1.1, -94.6, 0.1, 2.2, 0.55, { bevel: 0.02 }); world.box(x + s * 0.5 - 0.05, Y, -94.87, x + s * 0.5 + 0.05, Y + 2.2, -94.33); b.box(lamp(0x45ff8c, 2.2), x + s * 0.5, Y + 1.5, -94.88, 0.03, 0.9, 0.01); } b.box(M(null, 0xdfe3e6, { rough: 0.35 }), x, Y + 2.26, -94.6, 1.1, 0.16, 0.55, { bevel: 0.02 }); }

  // Map by the escalators; posters where the station wants them.
  add(mapPoster(info.id, 2.6, 1.8), -X + 0.08, Y + 1.75, -77.2, Math.PI / 2); b.box(look.frame, -X + 0.03, Y + 1.75, -77.2, 0.08, 1.94, 2.74, { bevel: 0.015 });
  if (look.posters !== false) for (const [i, z] of [-75.2, -78.4].entries()) { add(poster(seed + i, 1.05, 1.55, 1), X - 0.07, Y + 1.7, z, -Math.PI / 2); b.box(look.frame, X - 0.03, Y + 1.7, z, 0.07, 1.67, 1.17, { bevel: 0.015 }); }

  // Underpass
  const p = PASS, { tile, band } = look.pass;
  b.floor(floorM, -p.x, p.z0, p.x, STAIR.z0, Y); world.floor(-p.x, p.z0, p.x, STAIR.z0 + 0.05, Y);
  b.sweep(white, [[-p.x, p.top], [p.x, p.top]], p.z0, STAIR.z0);
  const tiled = (x0: number, za: number, x1: number, zb: number) => { b.span(tile, x0, Y, za, x1, p.top, zb); world.box(x0, Y - 0.5, za, x1, p.top, zb); };
  tiled(-p.x, p.z0 - 0.3, p.x, p.z0); for (const s of SIDES) { tiled(s * 5, p.z1, s * STAIR.x0, p.z1 + 0.06); tiled(s * p.x, p.z0, s * (p.x + 0.3), STAIR.z0); }
  b.span(tile, -5, Y + 2.75, p.z1, 5, p.top, p.z1 + 0.06);
  b.span(band, -p.x, Y + 1.1, p.z0 - 0.1, p.x, Y + 1.3, p.z0 + 0.02); for (const s of SIDES) b.span(band, s * 4.99, Y + 1.1, p.z1 + 0.1, s * (STAIR.x0 + 0.01), Y + 1.3, p.z1 - 0.02);
  for (let x = -25; x <= 25; x += 5) b.box(lamp(0xf4f8ff, 3), x, p.top - 0.03, -100, 2.4, 0.05, 0.22);
  for (let i = 0; i < 6; i++) { const x = [-18, -14.5, -11, 11, 14.5, 18][i]; add(poster(seed + 2 + i, 1.05, 1.55, 1), x, Y + 1.7, p.z0 + 0.052); b.box(st, x, Y + 1.7, p.z0 + 0.02, 1.17, 1.67, 0.05, { bevel: 0.01 }); }
  add(textSign(3.4, 0.5, info.exits[0], { sub: 'Выход 1', arrow: 0, bg: '#12304a', glow: 1.2 }), -2.1, Y + 2.35, p.z0 + 0.03); add(textSign(3.4, 0.5, info.exits[1], { sub: 'Выход 2', arrow: Math.PI, bg: '#12304a', glow: 1.2 }), 2.1, Y + 2.35, p.z0 + 0.03);
  for (const s of SIDES) { const t = textSign(3.2, 0.5, `Метро «${info.name}»`, { bg: '#d9372c', glow: 1.2, arrow: s > 0 ? 0 : Math.PI }); add(t, s * 9.2, Y + 2.35, p.z1 - 0.03, Math.PI); }

  // Stairs to the street
  const step = M('stone', 0xa9adb0, { rough: 0.75 }), side = M('stone', 0xc3c8cb, { rough: 0.6 }), strip = lamp(0xfff0da, 3.4);
  for (const s of SIDES) {
    const xa = Math.min(s * STAIR.x0, s * STAIR.x1), xb = Math.max(s * STAIR.x0, s * STAIR.x1);
    let z = STAIR.z0, y = Y;
    for (let f = 0; f < 2; f++) {
      for (let i = 0; i < 18; i++) { y += 0.15; const snowy = y > 14.2; b.span(step, xa, y - 0.5, z, xb, y, z + 0.33); b.span(snowy ? M(null, 0xe8edf2, { rough: 0.9 }) : M(null, 0xd8c13c, { rough: 0.7 }), xa + 0.3, y - 0.01, z - 0.004, xb - 0.3, y + (snowy ? 0.012 : 0.005), z + (snowy ? 0.12 : 0.04)); z += 0.31; }
      if (!f) { b.span(step, xa, y - 0.5, z, xb, y, z + 1.3); z += 1.3; }
    }
    b.span(step, xa, y - 0.5, z - 0.02, xb, y, STAIR.z1 + 0.1);
    const F = 5.58, zb = STAIR.z0 + F, zc = zb + 1.3;
    world.floor(xa, STAIR.z0, xb, zb, Y, { y1: Y + 2.7 }); world.floor(xa, zb, xb, zc, Y + 2.7, { surface: 'stone' }); world.floor(xa, zc, xb, STAIR.z1 + 0.02, Y + 2.7, { y1: GROUND, surface: 'snow' });
    for (const [x, o] of [[xa, -1], [xb, 1]] as const) { b.span(side, x, Y, STAIR.z0 - 0.01, x + o * 0.3, GROUND + 0.02, STAIR.z1); world.box(x, Y - 0.5, STAIR.z0, x + o * 0.3, GROUND + 3, STAIR.z1 - 0.1); }
    // Handrails follow the flights.
    for (const x of [xa + 0.1, (xa + xb) / 2, xb - 0.1]) {
      const pts: [number, number][] = [[STAIR.z0 - 0.3, Y], [STAIR.z0, Y], [zb, Y + 2.7], [zc, Y + 2.7], [STAIR.z1, GROUND], [STAIR.z1 + 0.35, GROUND]];
      if (x < xa + 1 || x > xb - 1) { const wx = x < xa + 1 ? xa + 0.02 : xb - 0.02; for (let i = 1; i < 4; i++) b.tube(strip, [wx, pts[i][1] + 1.75, pts[i][0]], [wx, pts[i + 1][1] + 1.75, pts[i + 1][0]], 0.03, 6); }
      for (let i = 0; i < pts.length - 1; i++) b.tube(st, [x, pts[i][1] + 0.92, pts[i][0]], [x, pts[i + 1][1] + 0.92, pts[i + 1][0]], 0.026, 8);
      if (x > xa + 1 && x < xb - 1) { for (const [q, h] of pts.slice(1, 5)) b.tube(st, [x, h, q], [x, h + 0.92, q], 0.024, 8); world.box(x - 0.04, Y, STAIR.z0, x + 0.04, GROUND + 1, STAIR.z1); }
    }
    // Lid over the lower flight up to the opening.
    b.sweep(white, [[xa, p.top], [xb, p.top]], STAIR.z0, STAIR.hole); b.span(side, xa - 0.3, p.top, STAIR.hole, xb + 0.3, GROUND + 0.2, STAIR.hole + 0.25);
    b.box(lamp(0xf4f8ff, 3), (xa + xb) / 2, p.top - 0.03, STAIR.z0 + 0.7, 2.4, 0.05, 0.2);
  }
}

/** Passage between the two platforms of the interchange. */
export function buildTransfer(b: Builder, group: THREE.Group, world: World, info: StationInfo, dx: number, clad: THREE.Material, frame: THREE.Material) {
  const TY = 5.4, zA = 42, z0 = 45, F = 5.58, z1 = z0 + F * 2 + 1.3, Z = z1 + 6, H = 3.2, white = M('plaster', 0xf4f2ed, { rough: 0.75 });
  const fl = M('granite', 0xb6babd, { rough: 0.3, mirror: 0.6 }), step = M('stone', 0xb4b8bb, { rough: 0.6 });
  const add = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; group.add(o); };
  const box = (x0: number, y0: number, za: number, x1: number, y1: number, zb: number, m: THREE.Material) => { b.span(m, x0, y0, za, x1, y1, zb); world.box(x0, y0, za, x1, y1, zb); };
  for (const [ox, line] of [[0, info.lines[1]], [dx, info.lines[0]]] as const) {
    b.floor(fl, ox - 3.7, zA, ox + 3.7, z0, 0); world.floor(ox - 3.7, zA - 0.1, ox + 3.7, z0, 0);
    let z = z0, y = 0;
    for (let f = 0; f < 2; f++) { for (let i = 0; i < 18; i++) { y += 0.15; b.span(step, ox - 3.7, y - 0.4, z, ox + 3.7, y, z + 0.32); b.span(M(null, 0xd8c13c, { rough: 0.7 }), ox - 3.5, y, z, ox + 3.5, y + 0.003, z + 0.04); z += 0.31; } if (!f) { b.span(step, ox - 3.7, y - 0.4, z, ox + 3.7, y, z + 1.3); z += 1.3; } }
    world.floor(ox - 3.7, z0, ox + 3.7, z0 + F, 0, { y1: 2.7 }); world.floor(ox - 3.7, z0 + F, ox + 3.7, z0 + F + 1.3, 2.7); world.floor(ox - 3.7, z0 + F + 1.3, ox + 3.7, z1 + 0.05, 2.7, { y1: TY });
    // Vault rises with the stairs.
    const up = LOBBY.map(([x, q]): P2 => [x + ox, q + TY]), lo = LOBBY.map(([x, q]): P2 => [x + ox, q]);
    b.sweep(white, lo, zA, z0, { smooth: true }); b.sweep(white, lo, z0, z1, { smooth: true, pts1: up, segs: 8 });
    for (const s of SIDES) { world.box(ox + s * 3.62, 0, zA, ox + s * 4.2, 9, z1); b.tube(lamp(0xfff0da, 4), [ox + s * 2.75, 3.42, zA + 0.1], [ox + s * 2.75, 3.42, z0], 0.045, 8); b.tube(lamp(0xfff0da, 4), [ox + s * 2.75, 3.42, z0], [ox + s * 2.75, 3.3 + TY, z1], 0.045, 8); }
    const pts: [number, number][] = [[z0 - 0.3, 0], [z0, 0], [z0 + F, 2.7], [z0 + F + 1.3, 2.7], [z1, TY], [z1 + 0.3, TY]];
    for (const x of [ox - 3.55, ox, ox + 3.55]) { for (let i = 0; i < pts.length - 1; i++) b.tube(steel(), [x, pts[i][1] + 0.92, pts[i][0]], [x, pts[i + 1][1] + 0.92, pts[i + 1][0]], 0.026, 8); if (x === ox) { for (const [q, h] of pts.slice(1, 5)) b.tube(steel(), [x, h, q], [x, h + 0.92, q], 0.024, 8); world.box(x - 0.04, 0, z0, x + 0.04, TY + 1, z1); } }
    add(textSign(3.6, 0.5, LINES[line].name, { sub: 'Переход', badge: line, arrow: ox ? Math.PI : 0, glow: 1.2 }), ox, TY + 2.4, Z - 0.05, Math.PI);
  }
  // Corridor
  const a = -3.7, e = dx + 3.7;
  b.floor(fl, a, z1, e, Z, TY); world.floor(a, z1, e, Z, TY); b.sweep(white, [[a, TY + H + 0.7], [e, TY + H + 0.7]], z1, Z);
  box(a, TY, Z, e, TY + H + 0.7, Z + 0.3, clad); box(a - 0.3, TY, z1, a, TY + H + 0.7, Z, clad); box(e, TY, z1, e + 0.3, TY + H + 0.7, Z, clad); box(3.69, TY, z1 - 0.3, dx - 3.69, TY + H + 0.7, z1, clad);
  b.span(frame, a, TY + 1.0, Z - 0.02, e, TY + 1.12, Z); b.span(frame, 3.7, TY + 1.0, z1, dx - 3.7, TY + 1.12, z1 + 0.02);
  for (let x = 0; x <= dx; x += 4) b.box(lamp(0xfff2de, 3), x, TY + H + 0.66, (z1 + Z) / 2, 0.3, 0.05, 4.4);
  for (let i = 0; i < 6; i++) add(poster(i + 2, 1.05, 1.55, 1), 9 + i * 6, TY + 1.95, Z - 0.03, Math.PI);
  return { TY, z1, Z };
}
