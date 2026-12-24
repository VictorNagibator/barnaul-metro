/** Ticket hall, underpass and stairs to the street. */
import * as THREE from 'three';
import { Builder, type P2 } from '../gfx/Builder';
import { M, lamp, steel, darkSteel, glass, blackMat } from '../gfx/materials';
import { TEXT, DISPLAY, logo, mapPoster, panel, poster, textSign } from '../gfx/signs';
import type { StationInfo } from '../data/network';
import type { World } from '../core/Physics';
import type { HallSpec } from './parts';
import { SIDES, along } from './parts';
import { RISE } from './Escalators';
import { LOBBY } from './Hall';

export const GROUND = 16.4;
export const ROOM = { z0: -97, z1: -72.3, x: 12, top: RISE + 4.1 };
export const PASS = { z0: -103, z1: -97.3, x: 27, top: RISE + 3.1 };
/** Street stairs: x range on each side, bottom and top z. */
export const STAIR = { x0: 21, x1: 27, z0: -97, z1: -84.54, hole: -95.3 };
export const MACHINES = [-87.2, -89.7, -92.2];
export const CASH_Z = -89.6;

/** Stair profile height at z. */
export function stairY(z: number): number {
  const f = 5.58, d = z - STAIR.z0;
  if (d <= 0) return RISE; if (d < f) return RISE + (2.7 * d) / f; if (d < f + 1.3) return RISE + 2.7;
  if (d < f * 2 + 1.3) return RISE + 2.7 + (2.7 * (d - f - 1.3)) / f; return GROUND;
}

export function machineScreen(g: CanvasRenderingContext2D, W: number, H: number) {
  g.fillStyle = '#0f5fb8'; g.fillRect(0, 0, W, H); logo(g, W * 0.16, H * 0.13, H * 0.17, '#fff', '#e0352b');
  g.fillStyle = '#fff'; g.font = `700 ${H * 0.085}px ${DISPLAY}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('Билеты', W * 0.33, H * 0.135);
  ['Разовый билет', 'Карта «Алтын»', 'Пополнить карту'].forEach((t, i) => { g.fillStyle = i ? '#fff' : '#ffd23f'; g.beginPath(); g.roundRect(W * 0.07, H * (0.29 + i * 0.21), W * 0.86, H * 0.17, H * 0.03); g.fill(); g.fillStyle = '#12222f'; g.font = `700 ${H * 0.075}px ${TEXT}`; g.fillText(t, W * 0.13, H * (0.38 + i * 0.21)); });
}

export function buildVestibule(group: THREE.Group, b: Builder, world: World, info: StationInfo, spec: HallSpec, seed: number) {
  const add = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; group.add(o); return o; };
  const Y = RISE, { z0, z1, x: X, top: T } = ROOM;
  const white = M('plaster', 0xf4f2ed, { rough: 0.75 }), floorM = M('granite', 0xb6babd, { rough: 0.3, mirror: 0.6 }), st = steel(), plinth = M('stone', 0x3c4044, { rough: 0.4 });

  // Room shell
  b.floor(floorM, -X, z0, X, z1, Y); world.floor(-X, z0 - 0.3, X, z1, Y);
  const wall = (x0: number, za: number, x1: number, zb: number, y1 = T, mat: THREE.Material = spec.end) => { b.span(mat, x0, Y, za, x1, y1, zb); world.box(x0, Y - 0.5, za, x1, y1, zb); };
  wall(-X - 0.3, z0, -X, z1); wall(X, z0, X + 0.3, z1);
  for (const s of SIDES) { b.span(plinth, s * X, Y, z0, s * (X - 0.04), Y + 0.22, z1); b.span(lamp(0xfff1dd, 3), s * (X - 0.03), T - 0.32, z0 + 0.2, s * (X - 0.1), T - 0.28, z1 - 0.2); b.span(white, s * X, T - 0.28, z0, s * (X - 0.35), T, z1); }
  // Escalator side: wall with a vaulted opening.
  const op: P2[] = LOBBY.map(([x, y]) => [x, y + Y + (y === 0 ? 0.004 : 0)]);
  b.shape(spec.end, [[-X, Y], [X, Y], [X, T], [-X, T]], 0.3, 0, 0, z1, {}, [op]);
  for (let i = 0; i < op.length - 1; i++) b.tube(spec.frame, [op[i][0], op[i][1], z1 - 0.02], [op[i + 1][0], op[i + 1][1], z1 - 0.02], 0.06, 8);
  for (const s of SIDES) world.box(s * 3.65, Y, z1, s * X, T, z1 + 0.4);
  // Doors to the underpass.
  for (const s of SIDES) wall(s * 5, z0 - 0.3, s * X, z0);
  b.span(spec.end, -5, Y + 2.75, z0 - 0.3, 5, T, z0);
  for (const x of [-5, -3, -1, 1, 3, 5]) { b.box(st, x, Y + 1.375, z0 - 0.15, 0.08, 2.75, 0.12); if (Math.abs(x) > 1) world.box(x - 0.04, Y, z0 - 0.21, x + 0.04, Y + 2.7, z0 - 0.09); }
  b.span(st, -5, Y + 2.3, z0 - 0.21, 5, Y + 2.38, z0 - 0.09); b.span(glass(), -5, Y + 2.38, z0 - 0.16, 5, Y + 2.75, z0 - 0.14);
  // Glass leaves standing open.
  for (const x of [-4.92, -3.08, -2.92, -1.08, 1.08, 2.92, 3.08, 4.92]) { b.box(glass(0xc7dde2, 0.2), x, Y + 1.15, z0 + 0.42, 0.02, 2.2, 0.86); b.box(st, x, Y + 1.15, z0 + 0.84, 0.045, 2.2, 0.045); b.box(st, x, Y + 1.05, z0 + 0.72, 0.09, 0.5, 0.03, { bevel: 0.012 }); }

  // Ceiling: coffers with light panels and a coloured beam rhythm.
  b.sweep(white, [[-X, T], [X, T]], z0, z1);
  along(4.1, (q) => { const z = (z0 + z1) / 2 + q; b.box(white, 0, T - 0.16, z, X * 2, 0.32, 0.42); for (const x of [-9, -4.5, 0, 4.5, 9]) b.box(lamp(0xfff4e4, 2.6), x, T - 0.05, z + 2.05, 2.6, 0.04, 0.5); }, 11);
  for (const x of [-6.8, 6.8]) for (const z of [-77.5, -90]) {
    b.cyl(spec.end, x, Y + 2.05, z, 0.42, 0.42, 4.1, 28); b.cyl(plinth, x, Y + 0.12, z, 0.47, 0.47, 0.24, 28); b.torus(spec.frame, x, Y + 0.26, z, 0.43, 0.025, 36, { rx: Math.PI / 2 }); b.torus(spec.frame, x, T - 0.4, z, 0.43, 0.03, 36, { rx: Math.PI / 2 });
    world.box(x - 0.38, Y, z - 0.38, x + 0.38, T, z + 0.38);
  }
  // Floor guide line to the escalators.
  for (const s of SIDES) b.floor(M('tactile', 0xf0c22c, { rough: 0.7 }), s * 4.3 - 0.15, -96.5, s * 4.3 + 0.15, -85, Y + 0.003);

  // Attendant's booth between the gate groups.
  b.box(M(null, 0xe7ebed, { rough: 0.4 }), 0, Y + 0.5, -83, 2.9, 1.0, 2.3, { bevel: 0.05 }); b.box(glass(0xc4dbe0, 0.22), 0, Y + 1.55, -83, 2.8, 1.1, 2.2); b.box(M(null, 0xe0352b, { rough: 0.4 }), 0, Y + 2.2, -83, 3.0, 0.2, 2.4, { bevel: 0.04 });
  for (const x of [-1.38, 1.38]) for (const z of [-84.08, -81.92]) b.box(st, x, Y + 1.6, z, 0.06, 1.2, 0.06);
  b.box(lamp(0xfff2e0, 2.4), 0, Y + 2.08, -83, 1.6, 0.03, 0.4); world.box(-1.5, Y, -84.2, 1.5, Y + 2.3, -81.8);
  add(textSign(2.2, 0.2, 'Дежурная по станции', { bg: '#e0352b', align: 'center', glow: 1.1 }), 0, Y + 2.2, -84.21, Math.PI); add(textSign(2.2, 0.2, 'Дежурная по станции', { bg: '#e0352b', align: 'center', glow: 1.1 }), 0, Y + 2.2, -81.79);

  // Signs above the gates, readable from both sides.
  const over = (x: number, front: string, fbg: string, back: string, bbg: string) => {
    b.box(blackMat(), x, Y + 2.95, -83, 3.9, 0.54, 0.08, { bevel: 0.01 });
    add(textSign(3.8, 0.46, front, { bg: fbg, align: 'center', glow: 1.25 }), x, Y + 2.95, -83.05, Math.PI); add(textSign(3.8, 0.46, back, { bg: bbg, align: 'center', glow: 1.25 }), x, Y + 2.95, -82.95);
    for (const s of SIDES) b.tube(darkSteel(), [x + s * 1.5, Y + 3.2, -83], [x + s * 1.5, T, -83], 0.015, 6);
  };
  over(-4.27, 'Вход. Приложите билет', '#1f8a4c', 'Нет выхода', '#b3261e'); over(4.27, 'Нет входа', '#b3261e', 'Выход в город', '#1f8a4c');

  // Ticket machines on the left.
  for (const z of MACHINES) {
    const x = -X + 0.42;
    b.box(M(null, 0xd9372c, { rough: 0.35 }), x, Y + 1.0, z, 0.76, 2.0, 1.15, { bevel: 0.05 }); b.box(M(null, 0xeef1f3, { rough: 0.35 }), x + 0.33, Y + 1.12, z, 0.14, 1.5, 0.98, { bevel: 0.03 });
    const scr = panel(0.72, 0.62, 620, machineScreen, { glow: 1.15 }); add(scr, x + 0.405, Y + 1.42, z, Math.PI / 2);
    b.box(blackMat(), x + 0.4, Y + 0.92, z + 0.22, 0.02, 0.05, 0.3); b.box(lamp(0x5dffa0, 2), x + 0.41, Y + 0.97, z + 0.22, 0.01, 0.012, 0.3); b.box(blackMat(), x + 0.4, Y + 0.95, z - 0.24, 0.03, 0.17, 0.13, { bevel: 0.01 }); b.box(blackMat(), x + 0.36, Y + 0.56, z, 0.1, 0.16, 0.5, { bevel: 0.02 });
    world.box(-X, Y, z - 0.6, -X + 0.85, Y + 2, z + 0.6);
  }
  const head = textSign(6.6, 0.42, 'Билетные автоматы', { bg: '#d9372c', glow: 1.15, align: 'center' }); add(head, -X + 0.06, Y + 2.62, -89.7, Math.PI / 2);

  // Cash desk on the right: counter, glazing, lit back wall.
  b.span(M('wood', 0xc4935f, { rough: 0.5 }), X - 0.75, Y, -93.4, X, Y + 1.0, -85.8); b.span(M('stone', 0xe5e8ea, { rough: 0.3 }), X - 0.9, Y + 1.0, -93.5, X, Y + 1.06, -85.7);
  b.span(lamp(0xffecd0, 1.05), X - 0.02, Y + 1.06, -93.4, X, Y + 2.5, -85.8); b.span(M(null, 0xd9372c, { rough: 0.4 }), X - 0.9, Y + 2.5, -93.5, X, Y + 2.95, -85.7);
  b.span(glass(0xd2e6ea, 0.14), X - 0.72, Y + 1.24, -93.4, X - 0.7, Y + 2.5, -85.8); for (const z of [-93.4, -89.6, -85.8]) b.box(st, X - 0.71, Y + 1.78, z, 0.06, 1.44, 0.06);
  world.box(X - 0.95, Y, -93.5, X, Y + 3, -85.7); add(textSign(5, 0.36, 'Касса', { bg: '#d9372c', glow: 1.2, align: 'center', font: DISPLAY }), X - 0.91, Y + 2.72, -89.6, -Math.PI / 2);
  for (const z of [-91.5, -87.7]) { b.box(blackMat(), X - 0.5, Y + 1.25, z + 0.5, 0.05, 0.36, 0.5, { bevel: 0.01, ry: 0.25 }); b.box(M(null, 0xffffff, { rough: 0.4 }), X - 0.85, Y + 1.09, z, 0.18, 0.05, 0.3, { bevel: 0.01 }); }

  // Security frames by the doors.
  for (const x of [-4, 4]) { for (const s of SIDES) { b.box(M(null, 0xdfe3e6, { rough: 0.35 }), x + s * 0.5, Y + 1.1, -94.6, 0.1, 2.2, 0.55, { bevel: 0.02 }); world.box(x + s * 0.5 - 0.05, Y, -94.87, x + s * 0.5 + 0.05, Y + 2.2, -94.33); b.box(lamp(0x45ff8c, 2.2), x + s * 0.5, Y + 1.5, -94.88, 0.03, 0.9, 0.01); } b.box(M(null, 0xdfe3e6, { rough: 0.35 }), x, Y + 2.26, -94.6, 1.1, 0.16, 0.55, { bevel: 0.02 }); }

  // Posters, maps, clock
  add(mapPoster(info.id, 2.6, 1.8), -X + 0.05, Y + 1.75, -79, Math.PI / 2); b.box(st, -X + 0.02, Y + 1.75, -79, 0.05, 1.92, 2.72, { bevel: 0.01 });
  for (const [i, z] of [-76, -81.4].entries()) { add(poster(seed + i, 1.05, 1.55, 1), X - 0.05, Y + 1.7, z, -Math.PI / 2); b.box(st, X - 0.02, Y + 1.7, z, 0.05, 1.67, 1.17, { bevel: 0.01 }); }
  for (const s of SIDES) { add(poster(seed + 4 + s, 1.05, 1.55, 1), s * 8.4, Y + 1.75, z0 + 0.03); b.box(st, s * 8.4, Y + 1.75, z0 + 0.01, 1.17, 1.67, 0.03, { bevel: 0.01 }); }

  // Underpass
  const p = PASS, tile = M('metroTile', 0xe9ede9, { rough: 0.25 }), band = M('metroTile', info.lines[0] === 1 ? 0xb8362c : 0x2a63ab, { rough: 0.25 });
  b.floor(floorM, -p.x, p.z0, p.x, STAIR.z0, Y); world.floor(-p.x, p.z0, p.x, STAIR.z0 + 0.05, Y);
  b.sweep(white, [[-p.x, p.top], [p.x, p.top]], p.z0, STAIR.z0);
  const tiled = (x0: number, za: number, x1: number, zb: number) => { b.span(tile, x0, Y, za, x1, p.top, zb); world.box(x0, Y - 0.5, za, x1, p.top, zb); };
  tiled(-p.x, p.z0 - 0.3, p.x, p.z0); for (const s of SIDES) { tiled(s * 5, p.z1, s * STAIR.x0, p.z1 + 0.02); tiled(s * p.x, p.z0, s * (p.x + 0.3), STAIR.z0); }
  b.span(tile, -5, Y + 2.75, p.z1, 5, p.top, p.z1 - 0.004);
  b.span(band, -p.x, Y + 1.1, p.z0, p.x, Y + 1.3, p.z0 + 0.012); for (const s of SIDES) b.span(band, s * 5, Y + 1.1, p.z1, s * STAIR.x0, Y + 1.3, p.z1 - 0.012);
  for (let x = -25; x <= 25; x += 5) b.box(lamp(0xf4f8ff, 3), x, p.top - 0.03, -100, 2.4, 0.05, 0.22);
  for (let i = 0; i < 6; i++) { const x = [-18, -14.5, -11, 11, 14.5, 18][i]; add(poster(seed + 2 + i, 1.05, 1.55, 1), x, Y + 1.7, p.z0 + 0.03); b.box(st, x, Y + 1.7, p.z0 + 0.012, 1.17, 1.67, 0.03, { bevel: 0.01 }); }
  add(textSign(3.4, 0.5, info.exits[0], { sub: 'Выход 1', arrow: 0, bg: '#12304a', glow: 1.2 }), -2.1, Y + 2.35, p.z0 + 0.03); add(textSign(3.4, 0.5, info.exits[1], { sub: 'Выход 2', arrow: Math.PI, bg: '#12304a', glow: 1.2 }), 2.1, Y + 2.35, p.z0 + 0.03);
  for (const s of SIDES) { const t = textSign(3.2, 0.5, `Метро «${info.name}»`, { bg: '#d9372c', glow: 1.2, arrow: s > 0 ? 0 : Math.PI }); add(t, s * 9.2, Y + 2.35, p.z1 - 0.03, Math.PI); }

  // Stairs to the street
  const step = M('stone', 0xa9adb0, { rough: 0.75 }), side = M('stone', 0xc3c8cb, { rough: 0.6 }), strip = lamp(0xfff0da, 3.4);
  for (const s of SIDES) {
    const xa = Math.min(s * STAIR.x0, s * STAIR.x1), xb = Math.max(s * STAIR.x0, s * STAIR.x1);
    let z = STAIR.z0, y = Y;
    for (let f = 0; f < 2; f++) {
      for (let i = 0; i < 18; i++) { y += 0.15; const snowy = y > 14.2; b.span(step, xa, y - 0.5, z, xb, y, z + 0.33); b.span(snowy ? M(null, 0xe8edf2, { rough: 0.9 }) : M(null, 0xd8c13c, { rough: 0.7 }), xa + 0.3, y + 0.001, z, xb - 0.3, y + (snowy ? 0.012 : 0.003), z + (snowy ? 0.12 : 0.04)); z += 0.31; }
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
export function buildTransfer(b: Builder, group: THREE.Group, world: World, dx: number, clad: THREE.Material, frame: THREE.Material) {
  const TY = 5.4, zA = 42, z0 = 45, F = 5.58, z1 = z0 + F * 2 + 1.3, Z = z1 + 6, H = 3.2, white = M('plaster', 0xf4f2ed, { rough: 0.75 });
  const fl = M('granite', 0xb6babd, { rough: 0.3, mirror: 0.6 }), step = M('stone', 0xb4b8bb, { rough: 0.6 });
  const add = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; group.add(o); };
  const box = (x0: number, y0: number, za: number, x1: number, y1: number, zb: number, m: THREE.Material) => { b.span(m, x0, y0, za, x1, y1, zb); world.box(x0, y0, za, x1, y1, zb); };
  for (const [ox, line] of [[0, 2], [dx, 1]] as const) {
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
    add(textSign(3.6, 0.5, line === 2 ? 'Павловская линия' : 'Ленинская линия', { sub: 'Переход', badge: line, arrow: ox ? Math.PI : 0, glow: 1.2 }), ox, TY + 2.4, Z - 0.05, Math.PI);
  }
  // Corridor
  const a = -3.7, e = dx + 3.7;
  b.floor(fl, a, z1, e, Z, TY); world.floor(a, z1, e, Z, TY); b.sweep(white, [[a, TY + H + 0.7], [e, TY + H + 0.7]], z1, Z);
  box(a, TY, Z, e, TY + H + 0.7, Z + 0.3, clad); box(a - 0.3, TY, z1, a, TY + H + 0.7, Z, clad); box(e, TY, z1, e + 0.3, TY + H + 0.7, Z, clad); box(3.7, TY, z1 - 0.3, dx - 3.7, TY + H + 0.7, z1, clad);
  b.span(frame, a, TY + 1.0, Z - 0.02, e, TY + 1.12, Z); b.span(frame, 3.7, TY + 1.0, z1, dx - 3.7, TY + 1.12, z1 + 0.02);
  for (let x = 0; x <= dx; x += 4) b.box(lamp(0xfff2de, 3), x, TY + H + 0.66, (z1 + Z) / 2, 0.3, 0.05, 4.4);
  for (let i = 0; i < 6; i++) add(poster(i + 2, 1.05, 1.55, 1), 9 + i * 6, TY + 1.95, Z - 0.03, Math.PI);
  return { TY, z1, Z };
}
