/** Street traffic: instanced cars plus a couple of buses and trams. Everyone brakes for people on the road. */
import * as THREE from 'three';
import { Builder, type P2 } from '../gfx/Builder';
import { M, lamp } from '../gfx/materials';
import { canvas, canvasTexture } from '../gfx/textures';
import { TEXT } from '../gfx/signs';
import { pick, type Rng } from '../core/math';
import type { Box } from '../core/Physics';
import { GROUND } from '../world/layout';

interface Car { kind: number; slot: number; x: number; z: number; dir: 1 | -1; v: number; cruise: number; len: number; stop: number; box: Box }
const PAINT = [0xe8eaec, 0xb9bfc4, 0x23272b, 0x7d1f22, 0x1f3f66, 0x5b6470, 0xc9c2b2, 0x2f4a3a, 0x101214, 0xa8431f];

function carBody(suv: boolean): THREE.Mesh[] {
  const b = new Builder(), g = new THREE.Group(), h = suv ? 0.18 : 0;
  const paint = M(null, 0xffffff, { rough: 0.28, metal: 0.25, env: 1.3, snow: 0.75 }), dark = M(null, 0x0e1216, { rough: 0.1, metal: 0.3, env: 1.6 }), tyre = M(null, 0x121314, { rough: 0.9 });
  // Side silhouettes in (z, y) are extruded across the width; front looks at +z.
  const across = (mat: THREE.Material, pts: P2[], w: number, bevel: number) => b.shape(mat, pts.map(([z, y]): P2 => [-z, y]), w - bevel * 2, -w / 2 + bevel, 0, 0, { ry: Math.PI / 2, bevel });
  across(paint, [[-2.12, 0.34], [-2.16, 0.8 + h], [-1.95, 0.93 + h], [1.2, 0.95 + h], [2.05, 0.78 + h], [2.16, 0.6], [2.12, 0.32]], 1.76, 0.06);
  across(dark, suv ? [[-2.0, 0.95 + h], [-1.8, 1.5 + h], [0.35, 1.52 + h], [1.15, 0.95 + h]] : [[-1.7, 0.93], [-1.05, 1.4], [0.25, 1.42], [1.1, 0.93]], 1.6, 0.05);
  across(paint, suv ? [[-1.84, 1.47 + h], [-1.78, 1.56 + h], [0.3, 1.57 + h], [0.42, 1.47 + h]] : [[-1.12, 1.36], [-0.95, 1.45], [0.18, 1.46], [0.36, 1.36]], 1.56, 0.05);
  for (const s of [-1, 1]) {
    for (const z of [-1.35, 1.36]) { b.cyl(tyre, s * 0.8, 0.33, z, 0.33, 0.33, 0.22, 18, { rz: Math.PI / 2 }); b.cyl(M('metal', 0x9aa1a6, { rough: 0.4, metal: 0.8 }), s * 0.9, 0.33, z, 0.19, 0.19, 0.05, 12, { rz: Math.PI / 2 }); }
    b.box(lamp(0xfff2dc, 6), s * 0.62, 0.68 + h * 0.6, 2.17, 0.36, 0.11, 0.05); b.box(lamp(0xff1d10, 3), s * 0.68, 0.78 + h, -2.17, 0.3, 0.1, 0.05); b.box(paint, s * 0.98, 1.0 + h, 0.85, 0.16, 0.1, 0.08, { bevel: 0.03 });
  }
  b.box(M(null, 0xf4f4f0, { rough: 0.5 }), 0, 0.5, 2.21, 0.5, 0.11, 0.02); b.box(M(null, 0xf4f4f0, { rough: 0.5 }), 0, 0.56, -2.21, 0.5, 0.11, 0.02); b.box(tyre, 0, 0.62, 2.2, 0.8, 0.12, 0.02);
  return b.build(g);
}

/** Bus or tram: a long saloon with a lit window band. */
function saloon(len: number, color: number, tram: boolean, text: string): THREE.Mesh[] {
  const b = new Builder(), g = new THREE.Group(), w = 2.5, h = 2.95;
  const paint = M(null, color, { rough: 0.35, metal: 0.1, env: 1.2, snow: 0.8 }), white = M(null, 0xf1f2f1, { rough: 0.35, snow: 0.8 }), dark = M(null, 0x0f1418, { rough: 0.12, env: 1.5 });
  b.span(paint, -w / 2, 0.35, -len / 2, w / 2, 1.2, len / 2, { bevel: 0.1 }); b.span(white, -w / 2, 1.16, -len / 2, w / 2, h, len / 2, { bevel: 0.14 });
  const win = lamp(0xffe6bd, 0.95);
  const n = Math.round(len / 1.5);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const z = -len / 2 + 0.75 + (i * (len - 1.5)) / (n - 1); b.box(dark, s * (w / 2 + 0.002), 1.78, z, 0.02, 1.06, 1.36, { bevel: 0.005 }); b.box(win, s * (w / 2 + 0.01), 1.8, z, 0.012, 0.84, 1.16); b.sphere(dark, s * (w / 2 - 0.12), 1.62, z + 0.2, 0.17, 8, 1.4); }
  b.box(dark, 0, 1.75, len / 2 + 0.01, 2.2, 1.35, 0.04, { bevel: 0.01 }); b.box(dark, 0, 1.85, -len / 2 - 0.01, 2.0, 0.9, 0.04, { bevel: 0.01 });
  for (const s of [-1, 1]) { b.box(lamp(0xfff2dc, 6), s * 0.9, 0.72, len / 2 + 0.02, 0.32, 0.16, 0.04); b.box(lamp(0xff1d10, 3), s * 0.95, 0.85, -len / 2 - 0.02, 0.2, 0.24, 0.04); }
  if (tram) { b.box(M('metal', 0x5c6166, { rough: 0.6, metal: 0.5, snow: 0.8 }), 0, 3.08, 0, 1.7, 0.24, len * 0.5); for (const s of [-1, 1]) { b.tube(M(null, 0x2a2d30), [s * 0.5, 3.2, -1], [s * 0.5, 4.2, 0.4], 0.03, 5); b.tube(M(null, 0x2a2d30), [s * 0.5, 4.2, 0.4], [s * 0.6, 5.1, -0.4], 0.025, 5); } b.box(M(null, 0x2a2d30), 0, 5.1, -0.4, 1.5, 0.04, 0.1); }
  for (const z of [-len / 2 + 2, len / 2 - 2]) for (const s of [-1, 1]) b.cyl(M(null, 0x121314, { rough: 0.9 }), s * (w / 2 - 0.16), 0.42, z, tram ? 0.3 : 0.44, tram ? 0.3 : 0.44, 0.28, 18, { rz: Math.PI / 2 });
  const [c, q] = canvas(512, 72); q.fillStyle = '#080808'; q.fillRect(0, 0, 512, 72); q.fillStyle = '#ffb23e'; q.font = `700 46px ${TEXT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(text, 256, 39, 490);
  const m = new THREE.MeshBasicMaterial({ map: canvasTexture(c), color: new THREE.Color(1.8, 1.8, 1.8), vertexColors: true });
  b.quad(m, [-0.95, 2.52, len / 2 + 0.03], [0.95, 2.52, len / 2 + 0.03], [0.95, 2.79, len / 2 + 0.03], [-0.95, 2.79, len / 2 + 0.03], 'unit');
  return b.build(g);
}

export const lengthOf = (p: P2[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
/** Standing cars, one instanced batch. */
export function parkedCars(list: { x: number; z: number; ry: number }[], r: Rng): THREE.Group {
  const g = new THREE.Group(), m = new THREE.Matrix4();
  for (const k of [0, 1]) { const own = list.filter((_, i) => i % 2 === k); if (!own.length) continue; const cols = own.map(() => new THREE.Color(pick(r, PAINT))); for (const q of carBody(k > 0)) { const mt = q.material as THREE.MeshStandardMaterial; if (mt.userData.lamp || (mt as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial) continue; const im = new THREE.InstancedMesh(q.geometry, mt, own.length); own.forEach((c, i) => { im.setMatrixAt(i, m.makeRotationY(c.ry).setPosition(c.x, GROUND, c.z)); im.setColorAt(i, mt.color?.getHex() === 0xffffff ? cols[i] : new THREE.Color(1, 1, 1)); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im); } }
  return g;
}
interface Tram { p: P2[]; s: number; v: number; total: number; boxes: Box[]; slot: number; x: number; z: number; dx: number; dz: number }

export interface TrafficPlan { lanes: { x: number; dir: 1 | -1 }[]; cars: number; bus?: string; trams?: P2[][]; tramText?: string; z0: number; z1: number; y: number }

export class Traffic {
  readonly group = new THREE.Group();
  readonly boxes: Box[] = [];
  private kinds: { im: THREE.InstancedMesh[]; n: number; len: number }[] = [];
  cars: Car[] = [];
  private trams: Tram[] = [];
  private tramKind = -1;
  private m = new THREE.Matrix4();

  constructor(private plan: TrafficPlan, r: Rng) {
    const add = (meshes: THREE.Mesh[], cap: number, len: number, color: boolean) => {
      const im = meshes.map((m) => { const q = new THREE.InstancedMesh(m.geometry, m.material as THREE.Material, cap); q.frustumCulled = false; q.matrixAutoUpdate = false; q.castShadow = !(m.material as THREE.MeshBasicMaterial).isMeshBasicMaterial; this.group.add(q); return q; });
      if (color) for (let i = 0; i < cap; i++) { const c = new THREE.Color(pick(r, PAINT)); im.forEach((q) => q.setColorAt(i, (q.material as THREE.MeshStandardMaterial).color?.getHex() === 0xffffff && (q.material as THREE.MeshStandardMaterial).isMeshStandardMaterial ? c : new THREE.Color(1, 1, 1))); }
      this.kinds.push({ im, n: 0, len }); return this.kinds.length - 1;
    };
    const L = plan.z1 - plan.z0, half = Math.ceil(plan.cars / 2);
    const put = (kind: number, x: number, dir: 1 | -1, z: number, v: number) => {
      const k = this.kinds[kind], box: Box = { x0: 0, y0: plan.y, z0: 0, x1: 0, y1: plan.y + 1.5, z1: 0, on: true };
      this.cars.push({ kind, slot: k.n++, x, z, dir, v, cruise: v, len: k.len, stop: 0, box }); this.boxes.push(box);
    };
    const a = add(carBody(false), half, 4.4, true), s = add(carBody(true), half, 4.5, true);
    for (let i = 0; i < plan.cars; i++) { const lane = plan.lanes[i % plan.lanes.length]; put(i % 2 ? s : a, lane.x, lane.dir, plan.z0 + ((i * 0.618 + r() * 0.08) % 1) * L, 8.5 + r() * 3.5); }
    if (plan.bus) { const k = add(saloon(11.5, 0x2a6bb5, false, plan.bus), 2, 11.6, false); const l = plan.lanes.filter((q) => Math.abs(q.x) === Math.max(...plan.lanes.map((w) => Math.abs(w.x)))); l.slice(0, 2).forEach((q, i) => put(k, q.x, q.dir, plan.z0 + L * (0.2 + 0.45 * i), 8)); }
    if (plan.trams?.length) {
      const list = plan.trams.slice(0, 4); this.tramKind = add(saloon(14.6, 0xc2352b, true, plan.tramText ?? ''), list.length, 14.7, false); this.kinds[this.tramKind].n = list.length;
      list.forEach((p, i) => { const total = lengthOf(p), boxes = [0, 1, 2].map((): Box => ({ x0: 0, y0: plan.y, z0: 0, x1: 0, y1: plan.y + 3, z1: 0, on: true })); this.boxes.push(...boxes); this.trams.push({ p, s: total * (0.25 + 0.4 * (i % 2)), v: 7, total, boxes, slot: i, x: 0, z: 0, dx: 0, dz: 1 }); });
    }
  }
  private on(t: Tram, s: number): [number, number] { let d = Math.max(0, Math.min(t.total - 0.01, s)); for (let i = 1; i < t.p.length; i++) { const [ax, az] = t.p[i - 1], [bx, bz] = t.p[i], l = Math.hypot(bx - ax, bz - az); if (d <= l) return [ax + ((bx - ax) * d) / l, az + ((bz - az) * d) / l]; d -= l; } return t.p[t.p.length - 1]; }

  update(dt: number, px: number, pz: number, crossing: boolean) {
    const { z0, z1, y } = this.plan;
    for (const t of this.trams) {
      const ahead = this.on(t, t.s + 13), side = Math.hypot(px - ahead[0], pz - ahead[1]), blocked = side < 4.5 || this.cars.some((c) => Math.abs(c.x - ahead[0]) < 2 && Math.abs(c.z - ahead[1]) < c.len / 2 + 3);
      t.v += Math.max(-4 * dt, Math.min(1.6 * dt, (blocked ? 0 : 7.5) - t.v)); t.s += t.v * dt; if (t.s > t.total - 7.5) t.s = 7.5;
      // Two bogies give the heading on curves.
      const f = this.on(t, t.s + 5), k = this.on(t, t.s - 5), l = Math.hypot(f[0] - k[0], f[1] - k[1]) || 1; t.dx = (f[0] - k[0]) / l; t.dz = (f[1] - k[1]) / l; t.x = (f[0] + k[0]) / 2; t.z = (f[1] + k[1]) / 2;
      this.m.makeRotationY(Math.atan2(t.dx, t.dz)).setPosition(t.x, Math.abs(t.x) < 12.5 ? y : y + 0.12, t.z); for (const i of this.kinds[this.tramKind].im) i.setMatrixAt(t.slot, this.m);
      t.boxes.forEach((b, i) => { const o = (i - 1) * 4.9, cx = t.x + t.dx * o, cz = t.z + t.dz * o, hx = 1.25 * Math.abs(t.dz) + 2.45 * Math.abs(t.dx), hz = 1.25 * Math.abs(t.dx) + 2.45 * Math.abs(t.dz); b.x0 = cx - hx; b.x1 = cx + hx; b.z0 = cz - hz; b.z1 = cz + hz; });
    }
    for (const c of this.cars) {
      let gap = 99;
      for (const t of this.trams) { if (Math.abs(t.x - c.x) > 9) continue; for (const b of t.boxes) if (b.x0 < c.x + 1 && b.x1 > c.x - 1) { const d = c.dir > 0 ? b.z0 - c.z - c.len / 2 : c.z - c.len / 2 - b.z1; if (d > -1 && d < 40) gap = Math.min(gap, d); } }
      for (const o of this.cars) if (o !== c && o.x === c.x) { const d = (o.z - c.z) * c.dir - (o.len + c.len) / 2; if (d > -2 && d < gap) gap = d; }
      if (Math.abs(px - c.x) < 1.9) { const d = (pz - c.z) * c.dir - c.len / 2; if (d > -0.5 && d < 30) gap = Math.min(gap, d - 1.5); }
      // Zebra: give way while the light is red for cars.
      if (crossing) { const d = (-60 - c.dir * 3.2 - c.z) * c.dir - c.len / 2; if (d > -1 && d < 26) gap = Math.min(gap, d); }
      const want = gap < 2 ? 0 : Math.min(c.cruise, Math.sqrt(2 * 3.4 * Math.max(0, gap - 1.6)));
      c.v += Math.max(-7 * dt, Math.min(2.2 * dt, want - c.v)); c.z += c.v * c.dir * dt;
      if (c.z > z1) c.z -= z1 - z0; else if (c.z < z0) c.z += z1 - z0;
      this.m.makeRotationY(c.dir > 0 ? 0 : Math.PI).setPosition(c.x, y, c.z);
      for (const i of this.kinds[c.kind].im) i.setMatrixAt(c.slot, this.m);
      const w = c.len > 6 ? 1.25 : 0.9; c.box.x0 = c.x - w; c.box.x1 = c.x + w; c.box.z0 = c.z - c.len / 2; c.box.z1 = c.z + c.len / 2;
    }
    for (const k of this.kinds) for (const i of k.im) { i.count = k.n; i.instanceMatrix.needsUpdate = true; }
  }
  /** Distance to the nearest moving vehicle, for the sound mix. */
  nearest(x: number, z: number): { d: number; v: number } {
    let d = 999, v = 0;
    for (const c of [...this.cars, ...this.trams]) { const q = Math.hypot(c.x - x, c.z - z); if (q < d) { d = q; v = c.v; } }
    return { d, v };
  }
}
