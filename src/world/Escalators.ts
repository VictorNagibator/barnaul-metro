/** Three-lane escalator between the platform level and the ticket hall. */
import * as THREE from 'three';
import { Builder } from '../gfx/Builder';
import { M, lamp, steel, rubber, darkSteel } from '../gfx/materials';
import { poster, textSign } from '../gfx/signs';
import type { World } from '../core/Physics';
import { SIDES } from './parts';
import { LOBBY } from './Hall';

export const RISE = 11;
export const ESC_Z0 = -50;
export const ESC_Z1 = -50 - RISE / Math.tan(Math.PI / 6);
export const BELT = 0.85;
export const LANES = [{ x: -1.65, belt: BELT }, { x: 0, belt: -BELT }, { x: 1.65, belt: -BELT }];
const FLAT = 1.9, TREAD = 0.4;

export const escalatorY = (z: number) => Math.max(0, Math.min(RISE, (ESC_Z0 - z) * Math.tan(Math.PI / 6)));

export class Escalators {
  private steps: THREE.InstancedMesh[] = [];
  private n: number;
  private m = new THREE.Matrix4();

  constructor(group: THREE.Group, b: Builder, world: World, cladding: THREE.Material, accent: THREE.Material, seed: number) {
    const top = ESC_Z1, white = M('plaster', 0xf3f1ec, { rough: 0.7 });
    // Shaft: walls and vault follow the slope; flat pieces at both ends.
    const up = LOBBY.map(([x, y]): [number, number] => [x, y + RISE]);
    b.sweep(white, up, top, ESC_Z0, { smooth: true, pts1: LOBBY, segs: 12 });
    b.sweep(white, LOBBY, ESC_Z0, -42, { smooth: true });
    b.sweep(white, up, -72.3, top, { smooth: true });
    for (const s of SIDES) {
      world.box(s * 3.62, 0, -42, s * 4.2, 16, -72.3);
      // Light lines along the vault.
      const w = s * 2.75, h = 3.42;
      b.tube(lamp(0xfff0da, 4), [w, h, ESC_Z0], [w, h + RISE, top], 0.045, 8); b.tube(lamp(0xfff0da, 4), [w, h, -42.2], [w, h, ESC_Z0], 0.045, 8); b.tube(lamp(0xfff0da, 4), [w, h + RISE, top], [w, h + RISE, -72.2], 0.045, 8);
      b.span(cladding, s * 3.66, 0, ESC_Z0, s * 3.7, 1.1, -42);
      for (let i = 0; i < 5; i++) {
        const z = -52.2 - i * 3.6, p = poster(seed + i * 3 + (s > 0 ? 1 : 0), 0.95, 1.4, 1.05);
        p.position.set(s * 3.64, escalatorY(z) + 1.95, z); p.rotation.y = -s * Math.PI / 2; group.add(p);
        b.box(steel(), s * 3.68, escalatorY(z) + 1.95, z, 0.05, 1.5, 1.05, { bevel: 0.01 });
      }
    }
    b.floor(M('granite', 0x9ea3a6, { rough: 0.3, mirror: 0.6 }), -3.7, ESC_Z0 + FLAT, 3.7, -42, 0);
    b.floor(M('granite', 0x9ea3a6, { rough: 0.3, mirror: 0.6 }), -3.7, -72.3, 3.7, top - FLAT, RISE);
    world.floor(-3.7, ESC_Z0, 3.7, -41.9, 0);
    world.floor(-3.7, -72.4, 3.7, top, RISE);

    // Balustrades: a deck between the lanes and wide side decks by the walls.
    const path: [number, number][] = [[ESC_Z0 + FLAT, 0], [ESC_Z0, 0], [top, RISE], [top - FLAT, RISE]];
    const decks: [number, number][] = [[-3.7, -2.17], [-1.13, -0.52], [0.52, 1.13], [2.17, 3.7]];
    const side = M('metal', 0xb9bec2, { rough: 0.4, metal: 0.85 }), H = 0.92;
    for (const [x0, x1] of decks) {
      for (let i = 0; i < 3; i++) {
        const [za, ya] = path[i], [zb, yb] = path[i + 1];
        b.quad(accent, [x0, ya + H, za], [x1, ya + H, za], [x1, yb + H, zb], [x0, yb + H, zb]);
        for (const [x, dir] of [[x0, -1], [x1, 1]] as const) {
          if (Math.abs(x) > 3.6) continue;
          if (dir > 0) b.quad(side, [x, ya - 0.3, za], [x, yb - 0.3, zb], [x, yb + H, zb], [x, ya + H, za]); else b.quad(side, [x, yb - 0.3, zb], [x, ya - 0.3, za], [x, ya + H, za], [x, yb + H, zb]);
          const hx = x - dir * 0.05;
          b.tube(rubber(), [hx, ya + H + 0.05, za], [hx, yb + H + 0.05, zb], 0.04, 8); b.sphere(rubber(), hx, yb + H + 0.05, zb, 0.041, 8);
          b.tube(lamp(0x9fe8c4, 0.7), [x + dir * 0.006, ya + 0.1, za], [x + dir * 0.006, yb + 0.1, zb], 0.008, 4);
        }
      }
      // End faces and newels.
      for (const [z, y, e] of [[path[0][0], 0, 1], [path[3][0], RISE, -1]] as const) {
        const w = Math.min(Math.abs(x1 - x0), 1.6), c = (x0 + x1) / 2;
        b.box(side, c, y + H / 2, z + e * 0.02, w, H, 0.05);
        for (const x of [x0, x1]) if (Math.abs(x) < 3.6) { const hx = x + (x === x0 ? 0.05 : -0.05); b.torus(rubber(), hx, y + H / 2 + 0.03, z, H / 2 + 0.02, 0.04, 16, { ry: (-e * Math.PI) / 2, rz: -Math.PI / 2 }, Math.PI); }
      }
      // Torch lamps on the decks, a nod to the deep stations of the fifties.
      const cx = (x0 + x1) / 2;
      if (Math.abs(cx) < 2) for (let z = ESC_Z0 - 1.6; z > top; z -= 3.2) {
        const y = escalatorY(z) + H;
        b.cyl(steel(), cx, y + 0.05, z, 0.09, 0.06, 0.12, 14); b.cyl(steel(), cx, y + 0.45, z, 0.025, 0.02, 0.75, 10); b.lathe(steel(), cx, y + 0.8, z, [[0.02, 0], [0.09, 0.06], [0.1, 0.08]], 16); b.sphere(lamp(0xffe9c9, 3.6), cx, y + 0.98, z, 0.13, 16);
      }
      // Colliders follow the slope in short pieces.
      world.box(x0, -0.5, path[0][0], x1, H + 0.1, ESC_Z0); world.box(x0, RISE - 0.5, top, x1, RISE + H + 0.1, path[3][0]);
      for (let z = ESC_Z0; z > top; z -= 1) world.box(x0, escalatorY(z) - 1, z, x1, escalatorY(z - 1) + H, Math.max(top, z - 1));
    }
    for (const l of LANES) {
      world.floor(l.x - 0.55, top, l.x + 0.55, ESC_Z0, RISE, { y0: RISE, y1: 0, belt: l.belt, surface: 'metal' });
      for (const [z, y] of [[ESC_Z0 + FLAT + 0.25, 0], [top - FLAT - 0.25, RISE]]) { b.box(M('ribbed', 0xaab0b4, { rough: 0.4, metal: 0.8 }), l.x, y + 0.004, z, 1.06, 0.012, 0.6); b.box(M(null, 0xf0c22c, { rough: 0.6 }), l.x, y + 0.01, z + (y ? 0.32 : -0.32), 1.06, 0.012, 0.06); }
    }
    b.box(darkSteel(), 0, -0.55, (ESC_Z0 + FLAT + ESC_Z0) / 2, 4.4, 0.1, FLAT);

    // Lane signs.
    const go = (x: number, y: number, z: number, ok: boolean, ry: number) => { const s = textSign(0.62, 0.3, ok ? 'Вход' : 'Нет входа', { bg: ok ? '#1f8a4c' : '#b3261e', glow: 1.3, align: 'center' }); s.position.set(x, y, z); s.rotation.y = ry; group.add(s); };
    for (const l of LANES) { go(l.x, 2.75, -48.0, l.belt < 0, 0); go(l.x, RISE + 2.6, -71.6, l.belt > 0, Math.PI); }
    for (const [y, z] of [[2.75, -48.03], [RISE + 2.6, -71.57]]) b.box(darkSteel(), 0, y, z, 4.4, 0.36, 0.05, { bevel: 0.01 });
    for (const [y, z] of [[2.75, -48.03], [RISE + 2.6, -71.57]]) for (const s of SIDES) b.tube(darkSteel(), [s * 2.1, y, z], [s * 3.3, y + 0.5, z], 0.02, 6);

    // Moving steps.
    const sb = new Builder(), sg = new THREE.Group();
    sb.box(M('ribbed', 0x8d9499, { rough: 0.45, metal: 0.75, glow: 0.04 }), 0, -0.13, 0, 1.02, 0.26, TREAD - 0.004);
    for (const s of SIDES) sb.box(M(null, 0xe8b71d, { rough: 0.6 }), s * 0.485, 0.001, 0, 0.045, 0.004, TREAD - 0.01);
    const len = ESC_Z0 - top + FLAT * 2;
    this.n = Math.floor(len / TREAD);
    for (const m of sb.build(sg)) {
      const im = new THREE.InstancedMesh(m.geometry, m.material as THREE.Material, this.n * 3);
      im.frustumCulled = false; im.matrixAutoUpdate = false; this.steps.push(im); group.add(im);
    }
    this.update(0);
  }

  update(t: number) {
    const L = this.n * TREAD; let i = 0;
    for (const l of LANES) for (let k = 0; k < this.n; k++) {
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
