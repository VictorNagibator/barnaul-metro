/** Escalators between the platform level and the ticket hall. Lanes, finishes and lamps come from the station. */
import * as THREE from 'three';
import { Builder, type P2 } from '../gfx/Builder';
import { M, lamp, steel, rubber, darkSteel } from '../gfx/materials';
import { poster, textSign } from '../gfx/signs';
import type { World } from '../core/Physics';
import { rng } from '../core/math';
import { SIDES, foliage } from './parts';
import { LOBBY } from './Hall';
import { ESC_Z0, ESC_Z1, RISE, escalatorY, type Layout } from './layout';

const FLAT = 1.9, TREAD = 0.4, TILT = Math.PI / 6, LANE = 0.52;

/** Middle of the moving step under z; belt is the speed of the lane, t the time given to update(). */
const centre = (z: number, belt: number, t: number) => { const o = ESC_Z0 + FLAT - TREAD / 2 + t * belt; return o + Math.round((z - o) / TREAD) * TREAD; };
/** Height of the moving step under z. */
export const stepHeight = Object.assign((z: number, belt: number, t: number) => escalatorY(centre(z, belt, t)), { centre });

export interface EscStyle {
  vault: THREE.Material; clad: THREE.Material; deck: THREE.Material; side: THREE.Material;
  /** Light lines along the vault. */
  line?: THREE.Material;
  lamps: 'torch' | 'globe' | 'stick' | 'lantern' | 'none'; metal: THREE.Material; glow: THREE.Material;
  /** Arches across the vault. */
  ribs?: { mat: THREE.Material; step: number; depth: number; width: number };
  walls: 'posters' | 'relief' | 'waves' | 'stripes' | 'green' | 'lamella' | 'none'; accent?: THREE.Material;
}

export class Escalators {
  private steps: THREE.InstancedMesh[] = [];
  private n: number;
  private m = new THREE.Matrix4();

  constructor(group: THREE.Group, b: Builder, world: World, private layout: Layout, look: EscStyle, seed: number) {
    const top = ESC_Z1, r = rng(seed + 5), { lanes, stair } = layout;
    // Shaft: walls and vault follow the slope; flat pieces at both ends.
    const at = (dy: number, k = 0): P2[] => LOBBY.map(([x, y], i): P2 => { if (!k) return [x, y + dy]; const a = LOBBY[Math.max(0, i - 1)], c = LOBBY[Math.min(LOBBY.length - 1, i + 1)], ex = c[0] - a[0], ey = c[1] - a[1], l = Math.hypot(ex, ey) || 1; return [x + (ey / l) * k, y - (ex / l) * k + dy]; });
    b.sweep(look.vault, at(RISE), top, ESC_Z0, { smooth: true, pts1: LOBBY, segs: 12 });
    b.sweep(look.vault, LOBBY, ESC_Z0, -42, { smooth: true });
    // The wall of the ticket hall is 0.3 m thick and lines the first part of the opening itself.
    b.sweep(look.vault, at(RISE), -72, top, { smooth: true });
    if (look.ribs) {
      const { mat, step, depth, width } = look.ribs;
      for (let z = -44; z > -72; z -= step) {
        const za = z - width / 2, zb = z + width / 2, pa = at(escalatorY(za), depth), pb = at(escalatorY(zb), depth), oa = at(escalatorY(za)), ob = at(escalatorY(zb));
        b.sweep(mat, pa, za, zb, { smooth: true, pts1: pb });
        for (let i = 0; i < pa.length - 1; i++) { b.quad(mat, [pb[i][0], pb[i][1], zb], [pb[i + 1][0], pb[i + 1][1], zb], [ob[i + 1][0], ob[i + 1][1], zb], [ob[i][0], ob[i][1], zb]); b.quad(mat, [pa[i + 1][0], pa[i + 1][1], za], [pa[i][0], pa[i][1], za], [oa[i][0], oa[i][1], za], [oa[i + 1][0], oa[i + 1][1], za]); }
      }
    }
    for (const s of SIDES) {
      world.box(s * 3.62, 0, -42, s * 4.2, 16, -72.3);
      if (look.line) { const w = s * 2.75, h = 3.42; b.tube(look.line, [w, h, ESC_Z0], [w, h + RISE, top], 0.045, 8); b.tube(look.line, [w, h, -42.2], [w, h, ESC_Z0], 0.045, 8); b.tube(look.line, [w, h + RISE, top], [w, h + RISE, -72.2], 0.045, 8); }
      b.span(look.clad, s * 3.66, 0, ESC_Z0, s * 3.7, 1.1, -42); b.span(look.clad, s * 3.66, RISE, -72.3, s * 3.7, RISE + 1.1, top);
      // Everything on the walls leans with the slope: x is the way down, y points away from the steps.
      const onWall = (z: number, up: number, w: number, h: number, d: number, m: THREE.Material, bevel = 0) => b.box(m, s * (3.7 - d / 2), escalatorY(z) + up, z, d, h, w, { rx: TILT, bevel });
      if (look.walls === 'posters') for (let i = 0; i < 6; i++) {
        const z = -52.4 - i * 2.75, p = poster(seed + i * 3 + (s > 0 ? 1 : 0), 0.7, 1.04, 1.05), y = escalatorY(z) + 1.62;
        p.rotation.set(0, (-s * Math.PI) / 2, -s * TILT, 'YXZ'); p.position.set(s * 3.638, y, z); group.add(p); onWall(z, 1.62, 0.8, 1.14, 0.05, steel(), 0.01);
      } else if (look.walls === 'relief') for (let i = 0; i < 7; i++) {
        const z = -52 - i * 2.4; onWall(z, 1.62, 1.5, 0.9, 0.05, look.clad, 0.02); onWall(z, 1.62, 1.3, 0.7, 0.065, look.accent!, 0.02); onWall(z, 1.62, 1.16, 0.56, 0.075, look.clad, 0.01);
        const y = escalatorY(z) + 1.62; b.torus(look.accent!, s * 3.62, y, z, 0.19, 0.02, 24, { ry: Math.PI / 2 }); b.sphere(look.accent!, s * 3.625, y, z, 0.07, 12); for (const q of [-0.4, 0.4]) b.sphere(look.accent!, s * 3.625, y - q * Math.tan(TILT), z + q, 0.035, 10);
      } else if (look.walls === 'waves') for (const [o, a] of [[1.25, 0.09], [1.5, 0.13], [1.78, 0.1]] as const) for (let z = ESC_Z0; z > top; z -= 0.5) { const f = (q: number) => escalatorY(q) + o + a * Math.sin(q * 1.3 + o * 4); b.tube(look.accent!, [s * 3.68, f(z), z], [s * 3.68, f(Math.max(top, z - 0.5)), Math.max(top, z - 0.5)], 0.016, 5); }
      else if (look.walls === 'stripes') for (let i = 0; i < 12; i++) { const z = -51 - i * 1.5; b.box(i % 3 ? look.accent! : darkSteel(), s * 3.685, escalatorY(z) + 1.65, z, 0.03, 1.25 - (i % 3) * 0.2, 0.22, { rx: -0.25 }); }
      else if (look.walls === 'green') for (let z = ESC_Z0 - 0.4; z > top + 0.4; z -= 0.42) { onWall(z, 1.5, 0.5, 1.05, 0.05, M(null, 0x24563a, { rough: 0.9 })); foliage(b, [M(null, 0x3f8b45, { rough: 0.75, double: true, glow: 0.12 }), M(null, 0x6cb35a, { rough: 0.75, double: true, glow: 0.12 }), M(null, 0x2f6e3a, { rough: 0.75, double: true, glow: 0.12 })], s * 3.62, escalatorY(z) + 1.55 + (r() - 0.5) * 0.4, z, 0.07, 0.44, 0.32, 90, 0.085, r); }
      else if (look.walls === 'lamella') for (let z = ESC_Z0 + 6; z > top - 2; z -= 0.3) b.box(look.accent!, s * 3.67, escalatorY(z) + 1.66, z, 0.06, 1.46, 0.09, { bevel: 0.01 });
    }
    const flat = M('granite', 0x9ea3a6, { rough: 0.3, mirror: 0.6 });
    b.floor(flat, -3.7, ESC_Z0 + FLAT, 3.7, -42, 0); b.floor(flat, -3.7, -72.3, 3.7, top - FLAT, RISE);
    world.floor(-3.7, ESC_Z0, 3.7, -41.9, 0); world.floor(-3.7, -72.4, 3.7, top, RISE);

    // Balustrades fill whatever the lanes and the stairs leave free.
    const path: P2[] = [[ESC_Z0 + FLAT, 0], [ESC_Z0, 0], [top, RISE], [top - FLAT, RISE]], H = 0.92;
    const gaps = [...lanes.map((l): P2 => [l.x - LANE, l.x + LANE]), ...(stair ? [stair] : [])].sort((p, q) => p[0] - q[0]), decks: P2[] = [];
    let edge = -3.7; for (const [x0, x1] of gaps) { decks.push([edge, x0]); edge = x1; } decks.push([edge, 3.7]);
    for (const [x0, x1] of decks) {
      for (let i = 0; i < 3; i++) {
        const [za, ya] = path[i], [zb, yb] = path[i + 1];
        b.quad(look.deck, [x0, ya + H, za], [x1, ya + H, za], [x1, yb + H, zb], [x0, yb + H, zb]);
        for (const [x, dir] of [[x0, -1], [x1, 1]] as const) {
          if (Math.abs(x) > 3.6) continue;
          if (dir > 0) b.quad(look.side, [x, ya - 0.3, za], [x, yb - 0.3, zb], [x, yb + H, zb], [x, ya + H, za]); else b.quad(look.side, [x, yb - 0.3, zb], [x, ya - 0.3, za], [x, ya + H, za], [x, yb + H, zb]);
          const hx = x - dir * 0.05;
          b.tube(rubber(), [hx, ya + H + 0.05, za], [hx, yb + H + 0.05, zb], 0.04, 8); b.sphere(rubber(), hx, yb + H + 0.05, zb, 0.041, 8);
          b.tube(lamp(0x9fe8c4, 0.7), [x + dir * 0.006, ya + 0.1, za], [x + dir * 0.006, yb + 0.1, zb], 0.008, 4);
        }
      }
      // End faces and newels.
      for (const [z, y, e] of [[path[0][0], 0, 1], [path[3][0], RISE, -1]] as const) {
        b.box(look.side, (x0 + x1) / 2, y + H / 2, z + e * 0.02, x1 - x0, H, 0.05);
        for (const x of [x0, x1]) if (Math.abs(x) < 3.6) { const hx = x + (x === x0 ? 0.05 : -0.05); b.torus(rubber(), hx, y + H / 2 + 0.03, z, H / 2 + 0.02, 0.04, 16, { ry: (-e * Math.PI) / 2, rz: -Math.PI / 2 }, Math.PI); }
      }
      // Lamps stand on the decks between the lanes; a lone pair of wide side decks carries them otherwise.
      const cx = (x0 + x1) / 2, inner = Math.abs(cx) < 2.4 && x1 - x0 < 1.2;
      if (inner && look.lamps !== 'none') for (let z = ESC_Z0 - 1.6; z > top; z -= look.lamps === 'stick' ? 2.4 : 3.2) this.lampOn(b, look, cx, escalatorY(z) + H, z);
      // Colliders follow the slope in short pieces.
      world.box(x0, -0.5, path[0][0], x1, H + 0.1, ESC_Z0); world.box(x0, RISE - 0.5, top, x1, RISE + H + 0.1, path[3][0]);
      for (let z = ESC_Z0; z > top; z -= 1) world.box(x0, escalatorY(z) - 1, z, x1, escalatorY(z - 1) + H, Math.max(top, z - 1));
    }
    for (const l of lanes) {
      world.floor(l.x - 0.55, top, l.x + 0.55, ESC_Z0, RISE, { y0: RISE, y1: 0, belt: l.belt, surface: 'metal' });
      for (const [z, y] of [[ESC_Z0 + FLAT + 0.25, 0], [top - FLAT - 0.25, RISE]]) { b.box(M('ribbed', 0xaab0b4, { rough: 0.4, metal: 0.8 }), l.x, y + 0.004, z, 1.06, 0.012, 0.6); b.box(M(null, 0xf0c22c, { rough: 0.6 }), l.x, y + 0.01, z + (y ? 0.32 : -0.32), 1.06, 0.012, 0.06); }
    }
    if (stair) {
      const n = 66, h = RISE / n, d = (ESC_Z0 - top) / n, st = M('stone', 0xb4b8bb, { rough: 0.6 }), nose = M(null, 0xd8c13c, { rough: 0.7 }), [a, c] = stair;
      for (let i = 0; i < n; i++) { b.span(st, a, i * h - 0.3, ESC_Z0 - i * d - d - 0.02, c, (i + 1) * h, ESC_Z0 - i * d); b.span(nose, a + 0.06, (i + 1) * h, ESC_Z0 - i * d - 0.04, c - 0.06, (i + 1) * h + 0.004, ESC_Z0 - i * d); }
      b.floor(flat, a, ESC_Z0, c, ESC_Z0 + FLAT, 0); b.floor(flat, a, top - FLAT, c, top, RISE); world.floor(a, top, c, ESC_Z0, RISE, { y0: RISE, y1: 0 });
    }
    b.box(darkSteel(), 0, -0.55, (ESC_Z0 + FLAT + ESC_Z0) / 2, 7, 0.1, FLAT);

    // Lane signs.
    const go = (x: number, y: number, z: number, ok: boolean, ry: number) => { const s = textSign(0.62, 0.3, ok ? 'Вход' : 'Нет входа', { bg: ok ? '#1f8a4c' : '#b3261e', glow: 1.3, align: 'center' }); s.position.set(x, y, z); s.rotation.y = ry; group.add(s); };
    for (const l of lanes) { go(l.x, 2.75, -48.0, l.belt < 0, 0); go(l.x, RISE + 2.6, -71.6, l.belt > 0, Math.PI); }
    const half = Math.max(...lanes.map((l) => l.x)) + 0.5;
    for (const [y, z] of [[2.75, -48.03], [RISE + 2.6, -71.57]]) { b.box(darkSteel(), 0, y, z, half * 2, 0.36, 0.05, { bevel: 0.01 }); for (const s of SIDES) b.tube(darkSteel(), [s * (half - 0.1), y, z], [s * 3.4, y + 0.35, z], 0.02, 6); }

    // Moving steps.
    const sb = new Builder(), sg = new THREE.Group();
    sb.box(M('ribbed', 0x8d9499, { rough: 0.45, metal: 0.75, glow: 0.04 }), 0, -0.13, 0, 1.02, 0.26, TREAD - 0.004);
    for (const s of SIDES) sb.box(M(null, 0xe8b71d, { rough: 0.6 }), s * 0.485, 0.001, 0, 0.045, 0.004, TREAD - 0.01);
    this.n = Math.floor((ESC_Z0 - top + FLAT * 2) / TREAD);
    for (const m of sb.build(sg)) {
      const im = new THREE.InstancedMesh(m.geometry, m.material as THREE.Material, this.n * lanes.length);
      im.frustumCulled = false; im.matrixAutoUpdate = false; this.steps.push(im); group.add(im);
    }
    this.update(0);
  }

  private lampOn(b: Builder, { lamps, metal, glow }: EscStyle, x: number, y: number, z: number) {
    if (lamps === 'torch') { b.cyl(metal, x, y + 0.05, z, 0.1, 0.06, 0.12, 14); b.cyl(metal, x, y + 0.42, z, 0.03, 0.02, 0.7, 10); b.lathe(metal, x, y + 0.74, z, [[0.02, 0], [0.06, 0.04], [0.16, 0.16], [0.17, 0.2]], 18); b.sphere(glow, x, y + 0.94, z, 0.15, 16, 0.8); }
    else if (lamps === 'globe') { b.cyl(metal, x, y + 0.03, z, 0.1, 0.08, 0.06, 16); b.cyl(metal, x, y + 0.3, z, 0.022, 0.022, 0.55, 8); b.sphere(glow, x, y + 0.7, z, 0.17, 18); b.torus(metal, x, y + 0.7, z, 0.175, 0.012, 24, { rx: Math.PI / 2 }); }
    else if (lamps === 'stick') { b.box(metal, x, y + 0.04, z, 0.16, 0.08, 0.16, { bevel: 0.015 }); b.box(glow, x, y + 0.6, z, 0.055, 1.05, 0.055); }
    else { b.cyl(metal, x, y + 0.4, z, 0.03, 0.022, 0.8, 8); b.cyl(glow, x, y + 0.98, z, 0.09, 0.13, 0.3, 6); b.cyl(metal, x, y + 0.81, z, 0.05, 0.1, 0.05, 6); b.cyl(metal, x, y + 1.18, z, 0.17, 0.02, 0.13, 6); }
  }

  update(t: number) {
    const L = this.n * TREAD; let i = 0;
    for (const l of this.layout.lanes) for (let k = 0; k < this.n; k++) {
      const p = (((k * TREAD - t * l.belt) % L) + L) % L, z = ESC_Z0 + FLAT - p - TREAD / 2;
      // Round the knees so steps emerge smoothly.
      const raw = escalatorY(z), y = raw < 0.4 ? Math.max(0, escalatorY(z - 0.12) - 0.07) : raw > RISE - 0.3 ? Math.min(RISE, escalatorY(z + 0.1) + 0.06) : raw;
      this.m.makeTranslation(l.x, y + 0.002, z);
      for (const s of this.steps) s.setMatrixAt(i, this.m);
      i++;
    }
    for (const s of this.steps) s.instanceMatrix.needsUpdate = true;
  }
}
