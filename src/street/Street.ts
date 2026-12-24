/** The surface around a station: avenue, blocks, entrances, plaza with a local landmark, weather. */
import * as THREE from 'three';
import { Builder, type P2 } from '../gfx/Builder';
import { M, lamp, steel, darkSteel, glass, blackMat } from '../gfx/materials';
import { glowTexture } from '../gfx/textures';
import { logo, mapPoster, panel, poster, textSign } from '../gfx/signs';
import type { StationInfo } from '../data/network';
import type { World } from '../core/Physics';
import { hashStr, rng, pick, type Rng } from '../core/math';
import { GROUND, STAIR } from '../world/Vestibule';
import { CELL, facade, facadeBox, setWindowGlow, shopFront, type FacadeStyle } from './facades';
import { Sky, Snowfall, plantTrees, smoke, snowRidge, type TreeKind } from './nature';
import { Traffic } from './Traffic';
import { PLANS } from './landmarks';
import type { Rig } from '../gfx/LightRig';
import { noRect } from '../gfx/LightRig';

export type DayTime = 'day' | 'dusk' | 'night';
const G = GROUND;
export const ROAD = 12.5, WALK = 31, ROW = 34, MID = -80;
const Z0 = -176, Z1 = 16;

export interface BuildingSpec {
  x: number; z: number;
  /** Depth along x and length along z, in window cells. */
  d: number; l: number; floors: number;
  style: FacadeStyle; color: string;
  shops?: string[]; roof?: 'flat' | 'hip'; roofColor?: number;
  /** Side facing the avenue. */
  face?: 1 | -1;
}
export interface StreetCtx {
  b: Builder; g: THREE.Group; world: World; r: Rng; st: StationInfo;
  add(o: THREE.Object3D, x: number, y: number, z: number, ry?: number): void;
  solid(x0: number, z0: number, x1: number, z1: number, h?: number): void;
  building(s: BuildingSpec): void;
  tree(kind: TreeKind, x: number, z: number, s?: number): void;
  lampPost(x: number, z: number, h?: number): void;
  halo(x: number, y: number, z: number, color: number, size: number): void;
  smoke(x: number, y: number, z: number, size: number, h: number): void;
  tick: ((t: number, dt: number) => void)[];
  /** Spots strolling people can walk to. */
  walk: P2[];
}
export interface StreetPlan {
  /** Free plaza depth on the +x side; the landmark goes there. */
  plaza: number;
  tram?: boolean; bus: string; cars: number;
  west: FacadeStyle[]; east: FacadeStyle[]; floors: [number, number];
  trees: TreeKind; backdrop: FacadeStyle; backFloors: [number, number];
  shops: string[];
  village?: boolean;
  build(c: StreetCtx): void;
}

const PALETTE: Record<FacadeStyle, string[]> = {
  stalin: ['#d9b77e', '#cfa27a', '#d8c79a', '#c9a88c', '#b9b48e'], brick: ['#a86a4f', '#c9b79a', '#9c5a45', '#b9a890'], panel: ['#c8cbca', '#bcc3c6', '#cfc6b8', '#b7c2bd'],
  office: ['#b9bcbc', '#a9b2b6'], glass: ['#4d7488'], classic: ['#e0bd62', '#d9a95a', '#c9d3c2'], tower: ['#d08a4a', '#7f98a8', '#c2b8a6', '#a9564a'],
};
interface Preset { rig: Omit<Rig, 'rects' | 'points'>; sky: Parameters<Sky['set']>[0]; windows: number; lamps: number; snow: number; smoke: number }
export const PRESETS: Record<DayTime, Preset> = {
  day: { rig: { sky: 0xc9dcf2, ground: 0xd4dce6, hemi: 1.25, sun: 2.5, sunColor: 0xfff0d8, sunDir: [0.62, 0.48, 0.42], fog: 0xcad8e6, fogD: 0.0052, env: 0.5, exposure: 0.86, bloom: 0.05, ao: 1 }, sky: { top: 0x3f7cc0, mid: 0x86b3dd, horizon: 0xd3e2ee, glow: 0xfff0d0, stars: 0, cloud: 0xf4f8fb }, windows: 0.1, lamps: 0, snow: 0xffffff, smoke: 0xe9eef2 },
  dusk: { rig: { sky: 0x7f97cf, ground: 0x9a93ac, hemi: 0.78, sun: 0.85, sunColor: 0xff9a62, sunDir: [0.78, 0.17, 0.6], fog: 0x7c86ab, fogD: 0.0072, env: 0.32, exposure: 1.12, bloom: 0.13, ao: 1 }, sky: { top: 0x16264f, mid: 0x4b5f9a, horizon: 0xd99a80, glow: 0xff8a4a, stars: 0.35, cloud: 0x6d6c94 }, windows: 1.15, lamps: 1, snow: 0xd3dcf2, smoke: 0xb3a8bd },
  night: { rig: { sky: 0x33456f, ground: 0x4c5270, hemi: 0.62, sun: 0.22, sunColor: 0x9db8ff, sunDir: [-0.4, 0.6, 0.45], fog: 0x1b2440, fogD: 0.0085, env: 0.2, exposure: 1.3, bloom: 0.16, ao: 1 }, sky: { top: 0x050914, mid: 0x0d1730, horizon: 0x2c3658, glow: 0x24304e, stars: 1.2, cloud: 0x1a2340 }, windows: 1.2, lamps: 1.15, snow: 0xaebbe0, smoke: 0x59607e },
};

/** Cut a rectangle with a hole into plain rectangles. */
function around(x0: number, z0: number, x1: number, z1: number, h: [number, number, number, number]): [number, number, number, number][] {
  const [a, c, d, e] = h;
  return ([[x0, z0, x1, c], [x0, e, x1, z1], [x0, c, a, e], [d, c, x1, e]] as [number, number, number, number][]).filter((q) => q[2] - q[0] > 0.01 && q[3] - q[1] > 0.01);
}

export class Street {
  readonly group = new THREE.Group();
  traffic!: Traffic;
  tick: ((t: number, dt: number) => void)[] = [];
  walk: P2[] = [];
  time: DayTime = 'dusk';
  private lamps: { x: number; y: number; z: number }[] = [];
  private su = { t: { value: 0 }, col: { value: new THREE.Color() } };
  private snow = new Snowfall();
  private sky = new Sky();
  private lampMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  private pool = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true, fog: false });
  private haloMat = new THREE.PointsMaterial({ map: glowTexture(), size: 3.4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true, fog: false });
  private halos: { x: number; y: number; z: number; c: THREE.Color; s: number }[] = [];

  constructor(readonly info: StationInfo, private world: World) {}

  /** Built in slices; yields let the train ride stay smooth. */
  async build(breathe: () => Promise<void>) {
    const { world } = this, r = rng(hashStr(this.info.id) + 9), plan = PLANS[this.info.id], b = new Builder(), g = this.group;
    this.pool.userData.order = 3;
    const trees: { x: number; z: number; kind: TreeKind; s: number; y: number }[] = [];
    const add = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); };
    const snow = M('snow', 0xf1f5fa, { rough: 0.9 }), pave = M('paving', 0xdfe3e8, { rough: 0.9 }), road = M('road', 0xffffff, { rough: 0.8 }), kerb = M('stone', 0xb9bdc0, { rough: 0.8, snow: 0.6 });

    // ---- ground
    const rects: [number, number, number, number][] = [];
    for (const s of [1, -1]) rects.push(...around(Math.min(s * ROAD, s * WALK), Z0 - 40, Math.max(s * ROAD, s * WALK), Z1 + 40, [Math.min(s * STAIR.x0, s * STAIR.x1), STAIR.hole, Math.max(s * STAIR.x0, s * STAIR.x1), STAIR.z1]));
    for (const [x0, z0, x1, z1] of rects) { b.floor(plan.village ? snow : pave, x0, z0, x1, z1, G); world.floor(x0, z0, x1, z1, G, { surface: 'snow' }); }
    b.floor(road, -ROAD, Z0 - 60, ROAD, Z1 + 60, G - 0.1); world.floor(-ROAD, Z0 - 40, ROAD, Z1 + 40, G - 0.1, { surface: 'snow' });
    const PX = WALK + plan.plaza;
    for (const [x0, x1] of [[-230, -WALK], [WALK, 230]]) b.floor(snow, x0, Z0 - 60, x1, Z1 + 60, G - 0.015);
    if (plan.plaza) { b.floor(plan.village ? snow : pave, WALK, -124, PX, -36, G); world.floor(WALK - 0.01, -124, PX + 2, -36, G, { surface: 'snow' }); }
    world.floor(-60, Z0 - 40, -WALK, Z1 + 40, G, { surface: 'snow' }); world.floor(WALK, Z0 - 40, 60, Z1 + 40, G, { surface: 'snow' });
    for (const s of [1, -1]) {
      b.span(kerb, s * ROAD, G - 0.25, Z0 - 40, s * (ROAD + 0.22), G + 0.03, Z1 + 40);
      for (const [a, c] of [[Z0, -133], [-127, -63], [-57, Z1]]) snowRidge(b, snow, s * (ROAD + 1.05), a, c, 1.7, 0.42, G, r);
    }
    // Lane marks, zebra crossings.
    const mark = M(null, 0xdfe3e6, { rough: 0.8 });
    if (!plan.village) for (let z = Z0; z < Z1; z += 6) for (const x of [-6.2, 6.2]) b.floor(mark, x - 0.07, z, x + 0.07, z + 2.6, G - 0.094);
    for (const z of [-60, -130]) for (let x = -11.6; x < 12; x += 1.25) b.floor(M(null, 0xe9ecee, { rough: 0.8 }), x, z - 2, x + 0.6, z + 2, G - 0.092);
    if (plan.tram) for (const x of [-2.9, -1.4, 1.4, 2.9]) { b.span(M('metal', 0x9aa1a7, { rough: 0.35, metal: 0.9 }), x - 0.04, G - 0.12, Z0 - 40, x + 0.04, G - 0.085, Z1 + 40); b.floor(M(null, 0x24262a, { rough: 0.8 }), x - 0.14, Z0 - 40, x + 0.14, Z1 + 40, G - 0.096); }
    else if (!plan.village) for (const x of [-0.18, 0.18]) b.floor(mark, x - 0.06, Z0, x + 0.06, Z1, G - 0.094);
    await breathe();

    // ---- helpers for the plan
    const solid: StreetCtx['solid'] = (x0, z0, x1, z1, h = 4) => { world.box(x0, G - 1, z0, x1, G + h, z1); };
    const lampPost: StreetCtx['lampPost'] = (x, z, h = 8.4) => {
      const pole = M('metal', 0x4a5056, { rough: 0.5, metal: 0.6, snow: 0.7 }), e = Math.sign(x) || 1, tall = h > 6;
      b.cyl(pole, x, G + h / 2, z, tall ? 0.1 : 0.06, tall ? 0.06 : 0.045, h, 9); b.cyl(pole, x, G + 0.25, z, 0.17, 0.13, 0.5, 10);
      if (tall) { b.tube(pole, [x, G + h - 0.1, z], [x - e * 2.2, G + h + 0.45, z], 0.045, 7); b.box(pole, x - e * 2.45, G + h + 0.46, z, 0.75, 0.09, 0.26, { bevel: 0.03 }); b.box(this.lampMat, x - e * 2.45, G + h + 0.405, z, 0.62, 0.02, 0.2); this.lamps.push({ x: x - e * 2.45, y: G + h + 0.3, z }); this.halos.push({ x: x - e * 2.45, y: G + h + 0.33, z, c: new THREE.Color(1, 0.74, 0.42), s: 3.4 }); this.poolAt(b, x - e * 2.9, z, 7.5, 0.34); }
      else { b.sphere(this.lampMat, x, G + h + 0.16, z, 0.19, 14); this.lamps.push({ x, y: G + h + 0.1, z }); this.halos.push({ x, y: G + h + 0.16, z, c: new THREE.Color(1, 0.84, 0.6), s: 2.2 }); this.poolAt(b, x, z, 4.6, 0.3); }
      solid(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 3);
    };
    const building: StreetCtx['building'] = (s) => {
      const w = s.d * CELL, l = s.l * CELL, base = s.shops ? 4 : 0.8, H = s.floors * CELL, face = s.face ?? (s.x > 0 ? -1 : 1), mat = facade(s.style, s.color);
      const trim = M('plaster', s.style === 'panel' || s.style === 'tower' ? 0xb9bdbd : 0xefe9da, { rough: 0.85, snow: 0.9 }), dark = M('stone', 0x5b5e60, { rough: 0.8 });
      // Origin at a corner keeps the window grid aligned.
      b.at(s.x - w / 2, G + base, s.z - l / 2, 0, () => facadeBox(b, mat, w, H, l));
      b.box(dark, s.x, G + base / 2 - 0.1, s.z, w + 0.1, base + 0.2, l + 0.1);
      const top = G + base + H;
      if (s.roof === 'hip') {
        const rc = M('metal', s.roofColor ?? 0x6d3a30, { rough: 0.7, metal: 0.2, snow: 0.95 }), hh = Math.min(w, l) * 0.24, e = 0.7, W2 = w / 2 + e, L2 = l / 2 + e, rr = Math.max(0, L2 - W2);
        b.box(trim, s.x, top + 0.15, s.z, w + 0.9, 0.42, l + 0.9, { bevel: 0.08 }); b.at(s.x, top + 0.34, s.z, 0, () => { b.quad(rc, [W2, 0, L2], [W2, 0, -L2], [0, hh, -rr], [0, hh, rr]); b.quad(rc, [-W2, 0, -L2], [-W2, 0, L2], [0, hh, rr], [0, hh, -rr]); b.quad(rc, [-W2, 0, L2], [W2, 0, L2], [0.001, hh, rr], [-0.001, hh, rr]); b.quad(rc, [W2, 0, -L2], [-W2, 0, -L2], [-0.001, hh, -rr], [0.001, hh, -rr]); });
        for (let i = 0; i < Math.max(1, s.l / 5); i++) b.box(M('brick', 0x9a5a48, { snow: 0.9 }), s.x + w * 0.2, top + hh * 0.75, s.z - l * 0.35 + i * 13, 0.7, 2, 1.1);
      } else {
        for (const q of [-1, 1]) { b.box(trim, s.x + q * (w / 2), top + 0.35, s.z, 0.35, 0.9, l + 0.3); b.box(trim, s.x, top + 0.35, s.z + q * (l / 2), w + 0.3, 0.9, 0.35); }
        b.floor(snow, s.x - w / 2, s.z - l / 2, s.x + w / 2, s.z + l / 2, top + 0.35); b.box(dark, s.x, top + 1.3, s.z + l * 0.2, 3.2, 2, 4.2);
      }
      const fx = s.x + face * (w / 2 + 0.06);
      if (s.shops) {
        const u = l / 12.8, sf = shopFront(), y0 = G + 0.35, y1 = G + 3.35, za = s.z - l / 2, zb = s.z + l / 2;
        // Shop windows repeat every 12.8 m.
        for (let i = 0; i < Math.round(u); i++) { const p = za + ((zb - za) * i) / Math.round(u), q = za + ((zb - za) * (i + 1)) / Math.round(u); if (face > 0) b.quad(sf, [fx, y0, q], [fx, y0, p], [fx, y1, p], [fx, y1, q], 'unit'); else b.quad(sf, [fx, y0, p], [fx, y0, q], [fx, y1, q], [fx, y1, p], 'unit'); }
        b.box(trim, fx, G + 3.85, s.z, 0.5, 0.28, l + 0.4, { bevel: 0.05 });
        s.shops.forEach((t, i) => { const col = ['#d9372c', '#1f8a4c', '#1d6fd1', '#e39a1f', '#7a3fa0'][hashStr(t) % 5], sg = textSign(4.6, 0.62, t, { bg: 'rgba(0,0,0,0)', fg: '#fff', glow: 1.7, align: 'center' }), bd = M(null, col, { rough: 0.5, glow: 0.35 }), z = za + (l * (i + 0.5)) / s.shops!.length; b.box(bd, fx + face * 0.1, G + 3.5, z, 0.12, 0.66, 4.8, { bevel: 0.02 }); (sg.material as THREE.Material).transparent = true; add(sg, fx + face * 0.17, G + 3.5, z, (face * Math.PI) / 2); });
      } else for (let i = 0; i < Math.max(1, Math.floor(s.l / 4)); i++) {
        const z = s.z - l / 2 + (i + 0.5) * (l / Math.max(1, Math.floor(s.l / 4))); b.box(dark, fx + face * 0.7, G + 0.15, z, 1.5, 0.3, 2.6); b.box(M(null, 0x3b2f29, { rough: 0.7 }), fx + face * 0.02, G + 1.45, z, 0.1, 2.3, 1.5); b.box(trim, fx + face * 0.75, G + 2.95, z, 1.7, 0.14, 2.8); b.box(this.lampMat, fx + face * 0.4, G + 2.85, z, 0.3, 0.05, 0.3); this.poolAt(b, fx + face * 1.8, z, 2.4, 0.26);
      }
      if (s.style === 'stalin' || s.style === 'classic') b.box(trim, s.x, G + base + 0.1, s.z, w + 0.35, 0.3, l + 0.35, { bevel: 0.05 });
      if (s.style === 'stalin') for (let i = 0; i < s.l; i += 3) for (let f = 1; f < s.floors; f += 2) { const z = s.z - l / 2 + (i + 0.5) * CELL, y = G + base + f * CELL + 0.45; b.box(trim, fx + face * 0.5, y, z, 1.0, 0.16, 2.4, { bevel: 0.03 }); for (let k = 0; k < 7; k++) b.box(trim, fx + face * 0.95, y + 0.5, z - 1.08 + k * 0.36, 0.08, 0.85, 0.09); b.box(trim, fx + face * 0.95, y + 0.96, z, 0.14, 0.1, 2.4); }
      solid(s.x - w / 2 - 0.1, s.z - l / 2 - 0.1, s.x + w / 2 + 0.1, s.z + l / 2 + 0.1, 30);
    };
    const ctx: StreetCtx = {
      b, g, world, r, st: this.info, add, solid, building, lampPost, tick: this.tick, walk: this.walk,
      tree: (kind, x, z, s = 1) => { trees.push({ kind, x, z, s, y: G - 0.02 }); if (Math.abs(x) < 80) solid(x - 0.18 * s, z - 0.18 * s, x + 0.18 * s, z + 0.18 * s, 3); },
      halo: (x, y, z, color, size) => { this.halos.push({ x, y, z, c: new THREE.Color(color), s: size }); },
      smoke: (x, y, z, size, h) => { g.add(smoke(x, y, z, size, h, this.su)); },
    };

    // ---- blocks along the avenue
    const row = (side: 1 | -1, za: number, zb: number, styles: FacadeStyle[]) => {
      let z = za, i = 0;
      while (z < zb - 14) {
        const style = styles[(i + (side > 0 ? 1 : 0)) % styles.length], l = Math.min(4 * (2 + Math.floor(r() * 3)), Math.floor((zb - z) / CELL)), d = 4 + Math.floor(r() * 2), fl = style === 'classic' ? 2 : style === 'brick' ? 5 : plan.floors[0] + Math.floor(r() * (plan.floors[1] - plan.floors[0] + 1));
        building({ x: side * (ROW + (d * CELL) / 2), z: z + (l * CELL) / 2, d, l, floors: fl, style, color: pick(r, PALETTE[style]), shops: style === 'panel' && r() < 0.5 ? undefined : Array.from({ length: Math.max(1, Math.round(l / 4)) }, () => pick(r, plan.shops)), roof: style === 'stalin' || style === 'classic' || style === 'brick' ? 'hip' : 'flat', roofColor: pick(r, [0x6d3a30, 0x4d5a5a, 0x5a4a44]) });
        z += l * CELL + 5 + r() * 5; i++;
      }
    };
    if (!plan.village) {
      row(-1, Z0 - 8, Z1 + 12, plan.west); row(1, Z0 - 8, plan.plaza ? -128 : Z1, plan.east); if (plan.plaza) row(1, -32, Z1 + 12, plan.east);
      // Taller silhouettes behind the first row.
      for (const s of [1, -1]) for (let z = Z0 - 20; z < Z1 + 30; z += 26 + r() * 12) { if (s > 0 && plan.plaza && z > -130 && z < -36) continue; const f = plan.backFloors[0] + Math.floor(r() * (plan.backFloors[1] - plan.backFloors[0])); building({ x: s * (74 + r() * 22), z, d: 5, l: 5 + Math.floor(r() * 3), floors: f, style: plan.backdrop, color: pick(r, PALETTE[plan.backdrop]) }); }
    }
    await breathe();
    this.entrances(ctx); this.furniture(ctx, plan);
    await breathe();
    plan.build(ctx);
    await breathe();

    // World edges: a gentle stop where the detailed part ends.
    world.box(-ROW - 0.5, G - 2, Z0 - 40, -ROW + 0.4, G + 30, Z1 + 40);
    if (plan.plaza) { world.box(ROW - 0.4, G - 2, Z0, ROW + 1, G + 30, -124); world.box(ROW - 0.4, G - 2, -36, ROW + 1, G + 30, Z1); world.box(PX - 0.4, G - 2, -126, PX + 3, G + 30, -34); world.box(WALK, G - 2, -126, PX, G + 30, -123.6); world.box(WALK, G - 2, -36.4, PX, G + 30, -34); }
    else world.box(ROW - 0.4, G - 2, Z0 - 40, ROW + 1, G + 30, Z1 + 40);
    for (const z of [Z0 + 6, Z1 - 6]) {
      world.box(-ROW, G - 2, z - 0.4, ROW, G + 5, z + 0.4);
      for (const s of [1, -1]) for (let x = ROAD + 0.8; x < 30; x += 2.4) b.box(M(null, Math.round(x * 5) % 2 ? 0xe0352b : 0xf1f1ee, { rough: 0.6, snow: 0.8 }), s * x, G + 0.5, z, 2.3, 0.28, 0.08); for (const s of [1, -1]) for (let x = ROAD + 0.8; x < 30; x += 4.8) b.box(darkSteel(), s * x, G + 0.33, z, 0.08, 0.7, 0.4);
    }

    plantTrees(g, trees, r);
    b.build(g, { cast: true, receive: true });
    await breathe();

    // Lamp halos as size-varied points.
    const hp = new Float32Array(this.halos.length * 3), hc = new Float32Array(this.halos.length * 3), hs = new Float32Array(this.halos.length);
    this.halos.forEach((h, i) => { hp.set([h.x, h.y, h.z], i * 3); hc.set([h.c.r, h.c.g, h.c.b], i * 3); hs[i] = h.s; });
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.BufferAttribute(hc, 3)); hg.setAttribute('hs', new THREE.BufferAttribute(hs, 1));
    this.haloMat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float hs;\nvoid main() {').replace('gl_PointSize = size;', 'gl_PointSize = hs;'); };
    const hpts = new THREE.Points(hg, this.haloMat); hpts.frustumCulled = false; hpts.renderOrder = 7; g.add(hpts);

    const lanes: { x: number; dir: 1 | -1 }[] = plan.village ? [{ x: -4, dir: 1 }, { x: 4, dir: -1 }] : plan.tram ? [{ x: -8.6, dir: 1 }, { x: 8.6, dir: -1 }, { x: -5, dir: 1 }, { x: 5, dir: -1 }] : [{ x: -9.2, dir: 1 }, { x: 9.2, dir: -1 }, { x: -3.6, dir: 1 }, { x: 3.6, dir: -1 }];
    this.traffic = new Traffic({ lanes, cars: plan.cars, bus: plan.bus, tram: plan.tram ? { x: [-2.15, 2.15], text: plan.bus } : undefined, z0: Z0 - 30, z1: Z1 + 30, y: G - 0.1 }, r);
    g.add(this.traffic.group, this.snow.points, this.sky.mesh); world.dynamic.push(this.traffic.boxes);
    this.walk.push([16.5, -20], [16.5, -150], [-16.5, -20], [-16.5, -150], [18, -70], [-18, -70], [18, -112], [-18, -112], [29.5, -75], [-29.5, -75], [29.5, -105], [-29.5, -105]);
    this.setTime(this.time);
  }

  private poolAt(b: Builder, x: number, z: number, R: number, k: number) {
    // Light pools are drawn as separate quads with their own brightness.
    const y = Math.abs(x) < ROAD ? G - 0.085 : G + 0.03;
    b.quad(this.pool, [x - R, y, z + R], [x + R, y, z + R], [x + R, y, z - R], [x - R, y, z - R], 'unit', k);
  }

  /** Glass pavilions over the stairs and the M pylons. */
  private entrances(c: StreetCtx) {
    const { b, add, solid } = c, st = steel(), red = M(null, 0xd9372c, { rough: 0.35, snow: 0.8 });
    for (const s of [1, -1]) {
      const xa = Math.min(s * STAIR.x0, s * STAIR.x1) - 0.3, xb = Math.max(s * STAIR.x0, s * STAIR.x1) + 0.3, za = STAIR.hole - 0.2, zb = STAIR.z1 - 0.2, H = 3.1;
      const low = M('stone', 0x8f959a, { rough: 0.6, snow: 0.8 });
      b.span(low, xa - 0.12, G - 0.1, za - 0.25, xa + 0.12, G + 0.55, zb); b.span(low, xb - 0.12, G - 0.1, za - 0.25, xb + 0.12, G + 0.55, zb); b.span(low, xa, G - 0.1, za - 0.25, xb, G + 0.55, za);
      const gl = glass(0xb9d6de, 0.2);
      b.span(gl, xa - 0.02, G + 0.55, za, xa + 0.02, G + H, zb); b.span(gl, xb - 0.02, G + 0.55, za, xb + 0.02, G + H, zb); b.span(gl, xa, G + 0.55, za - 0.12, xb, G + H, za - 0.08);
      for (let i = 0; i <= 5; i++) { const z = za + ((zb - za) * i) / 5; for (const x of [xa, xb]) b.box(st, x, G + H / 2 + 0.2, z, 0.09, H - 0.4, 0.09); b.box(st, (xa + xb) / 2, G + H, z, xb - xa, 0.14, 0.09); }
      for (const x of [xa, xb]) { b.span(st, x - 0.05, G + H - 0.08, za, x + 0.05, G + H + 0.06, zb + 0.5); world4(solid, x, za, zb); }
      b.box(st, (xa + xb) / 2, G + H / 2 + 0.2, za - 0.1, 0.08, H - 0.4, 0.08); solid(xa, za - 0.35, xb, za + 0.05);
      // Tilted roof slab, red fascia, light strips under it.
      b.box(red, (xa + xb) / 2, G + H + 0.2, (za + zb) / 2 + 0.45, xb - xa + 1.0, 0.28, zb - za + 1.9, { bevel: 0.05 });
      for (const x of [xa + 1.2, xb - 1.2]) b.box(this.lampMat, x, G + H + 0.045, (za + zb) / 2 + 0.3, 0.14, 0.03, zb - za);
      this.poolAt(b, (xa + xb) / 2, zb + 2.4, 5.4, 0.42);
      add(textSign(5.6, 0.62, this.info.name, { bg: '#d9372c', glow: 1.35, align: 'center' }), (xa + xb) / 2, G + H + 0.72, zb + 0.9); b.box(red, (xa + xb) / 2, G + H + 0.72, zb + 0.84, 5.8, 0.72, 0.1, { bevel: 0.02 });
      // Pylon with the logo on four sides.
      const px = s * 18.6, pz = STAIR.z1 + 2.2; b.box(st, px, G + 2.2, pz, 0.2, 4.4, 0.2, { bevel: 0.02 }); b.box(red, px, G + 5.05, pz, 1.42, 1.42, 1.42, { bevel: 0.1 });
      for (let k = 0; k < 4; k++) { const f = panel(1.2, 1.2, 160, (g, W) => logo(g, W / 2, W / 2, W, '#e0352b'), { glow: 1.9, alpha: true }), a = (k * Math.PI) / 2; add(f, px + Math.sin(a) * 0.72, G + 5.05, pz + Math.cos(a) * 0.72, a); }
      this.halos.push({ x: px, y: G + 5.05, z: pz, c: new THREE.Color(0.8, 0.1, 0.06), s: 5 }); solid(px - 0.2, pz - 0.2, px + 0.2, pz + 0.2);
      // Map by the entrance.
      add(mapPoster(this.info.id, 1.5, 1.05), s * 18.6, G + 1.55, -90 + 0.05, 0); b.box(st, s * 18.6, G + 1.5, -90, 1.6, 1.2, 0.07, { bevel: 0.01 }); for (const q of [-0.76, 0.76]) b.box(st, s * 18.6 + q, G + 1.05, -90, 0.07, 2.1, 0.08); solid(s * 18.6 - 0.85, -90.1, s * 18.6 + 0.85, -89.9, 2);
      this.walk.push([s * 24, STAIR.z1 + 3]);
    }
    function world4(f: StreetCtx['solid'], x: number, z0: number, z1: number) { f(x - 0.16, z0, x + 0.16, z1); }
  }

  /** Lamps, trees, stops, benches, kiosks, traffic lights. */
  private furniture(c: StreetCtx, plan: StreetPlan) {
    const { b, add, r, solid } = c, st = steel(), dk = darkSteel();
    for (const s of [1, -1]) {
      for (let z = Z0 + 14; z < Z1 - 8; z += 24) c.lampPost(s * 14.4, z + (s > 0 ? 0 : 12));
      for (let z = Z0 + 10; z < Z1 - 8; z += 8.5) { if (Math.abs(z + 90) < 9 || Math.abs(z + 60) < 4 || Math.abs(z + 130) < 4 || Math.abs(z - (s > 0 ? -46 : -112)) < 8) continue; c.tree(plan.trees, s * (16.3 + (r() - 0.5) * 0.6), z + r() * 2, 0.8 + r() * 0.45); }
      // Bus stop
      const z = s > 0 ? -46 : -112, x = s * 15.6;
      b.box(M(null, 0x2f3a42, { rough: 0.5, snow: 0.9 }), x, G + 2.55, z, 2.0, 0.12, 5.2, { bevel: 0.03 }); for (const q of [-2.4, 0, 2.4]) b.box(st, x + s * 0.85, G + 1.28, z + q, 0.08, 2.5, 0.08); b.span(glass(0xb9d6de, 0.22), x + s * 0.85, G + 0.3, z - 2.4, x + s * 0.87, G + 2.4, z + 2.4);
      b.box(M('wood', 0xa9754a, { rough: 0.7, snow: 0.5 }), x + s * 0.5, G + 0.48, z, 0.42, 0.06, 3); for (const q of [-1.2, 1.2]) b.box(dk, x + s * 0.5, G + 0.23, z + q, 0.36, 0.46, 0.06); b.box(this.lampMat, x, G + 2.47, z, 0.1, 0.03, 4.4); this.poolAt(b, x, z, 4, 0.36);
      add(poster(hashStr(this.info.id) % 8, 1.1, 1.65, 1.1), x, G + 1.35, z + 2.49, Math.PI); add(poster(1 + (hashStr(this.info.id) % 8), 1.1, 1.65, 1.1), x, G + 1.35, z + 2.55, 0); b.box(dk, x, G + 1.35, z + 2.52, 1.24, 1.8, 0.05); solid(x + s * 0.3, z - 2.6, x + s * 0.95, z + 2.6); solid(x - 0.6, z + 2.4, x + 0.6, z + 2.65);
      add(textSign(2.6, 0.34, 'Остановка', { sub: this.info.exits[s > 0 ? 0 : 1], bg: '#1d5fae', glow: 1.1 }), x - s * 1.02, G + 2.75, z, (-s * Math.PI) / 2);
      // Benches and bins facing the walkway.
      for (const q of [-72, -104, -30, -142]) { const bx = s * 29.6; b.box(M('wood', 0xa9754a, { rough: 0.7, snow: 0.8 }), bx, G + 0.46, q, 0.5, 0.07, 1.9); b.box(M('wood', 0xa9754a, { rough: 0.7 }), bx + s * 0.27, G + 0.82, q, 0.06, 0.42, 1.9, { rz: -s * 0.15 }); for (const e of [-0.75, 0.75]) b.box(dk, bx, G + 0.22, q + e, 0.46, 0.44, 0.07); b.cyl(dk, bx, G + 0.35, q + 1.5, 0.2, 0.23, 0.7, 12); solid(bx - 0.3, q - 1, bx + 0.35, q + 1.7, 0.9); }
      // Traffic lights at the zebra.
      for (const q of [-63, -57]) { b.cyl(dk, s * 13.3, G + 1.6, q, 0.06, 0.05, 3.2, 8); b.box(blackMat(), s * 13.3, G + 3.3, q, 0.3, 0.85, 0.28, { bevel: 0.03 }); b.cyl(lamp(0x36ff7a, 4), s * 13.3, G + 3.05, q + Math.sign(q + 60) * 0.15, 0.09, 0.09, 0.03, 14, { rx: Math.PI / 2 }); }
      const sign = panel(0.62, 0.62, 200, (g, W) => { g.fillStyle = '#1d5fae'; g.fillRect(0, 0, W, W); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W / 2, W * 0.1); g.lineTo(W * 0.92, W * 0.86); g.lineTo(W * 0.08, W * 0.86); g.fill(); g.fillStyle = '#111'; for (let i = 0; i < 4; i++) g.fillRect(W * (0.26 + i * 0.13), W * 0.72, W * 0.07, W * 0.1); g.beginPath(); g.arc(W * 0.52, W * 0.34, W * 0.05, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = W * 0.05; g.beginPath(); g.moveTo(W * 0.5, W * 0.4); g.lineTo(W * 0.49, W * 0.54); g.lineTo(W * 0.4, W * 0.68); g.moveTo(W * 0.49, W * 0.54); g.lineTo(W * 0.6, W * 0.68); g.stroke(); }, { glow: 0.9, double: true }); add(sign, s * 13.3, G + 2.45, -56.7);
    }
    // Coffee kiosk near the main exit.
    if (!plan.village) {
      const x = 28.2, z = -64, wood = M('wood', 0x7a4a2c, { rough: 0.6 }); b.box(wood, x, G + 1.3, z, 2.6, 2.6, 3.6, { bevel: 0.04 }); b.box(M(null, 0x22282c, { rough: 0.5, snow: 1 }), x, G + 2.72, z, 3.2, 0.2, 4.3, { bevel: 0.05 }); b.box(lamp(0xffd9a0, 1.5), x - 1.31, G + 1.62, z, 0.02, 1.0, 2.3); b.box(M('wood', 0xc99a62), x - 1.5, G + 1.05, z, 0.5, 0.07, 2.6); add(textSign(2.6, 0.42, 'Кофе и пирожки', { bg: '#22282c', fg: '#ffd9a0', glow: 1.5, align: 'center' }), x - 1.62, G + 2.5, z, -Math.PI / 2); this.poolAt(b, x - 2.6, z, 3.6, 0.5); solid(x - 1.4, z - 1.9, x + 1.4, z + 1.9);
    }
    // Overhead wires for trams.
    if (plan.tram) { for (const x of [-2.15, 2.15]) b.tube(blackMat(), [x, G + 5.35, Z0 - 30], [x, G + 5.35, Z1 + 30], 0.014, 4); for (let z = Z0 + 14; z < Z1; z += 24) b.tube(blackMat(), [-14.4, G + 6.6, z + 12], [14.4, G + 6.6, z], 0.01, 4); }

  }

  setTime(t: DayTime) {
    this.time = t; const p = PRESETS[t];
    this.sky.set(p.sky, p.rig.sunDir); setWindowGlow(p.windows);
    const on = p.lamps > 0; this.lampMat.color.setRGB(on ? 6 : 0.5, on ? 4.6 : 0.5, on ? 3.1 : 0.48);
    this.pool.color.setRGB(1 * p.lamps, 0.7 * p.lamps, 0.4 * p.lamps); this.haloMat.color.setScalar(p.lamps * 0.8); this.haloMat.visible = on; this.pool.visible = on;
    this.su.col.value.setHex(p.smoke); this.snowColor.setHex(p.snow);
  }
  private snowColor = new THREE.Color();

  /** Street light preset; the two point lights sit in the nearest lamp posts. */
  rig(px: number, pz: number): Rig {
    const p = PRESETS[this.time], near = [...this.lamps].sort((a, c) => (a.x - px) ** 2 + (a.z - pz) ** 2 - (c.x - px) ** 2 - (c.z - pz) ** 2);
    const pt = (i: number) => { const l = near[i], d = l ? Math.hypot(l.x - px, l.z - pz) : 99; return { x: l?.x ?? 0, y: l?.y ?? 0, z: l?.z ?? 0, color: 0xffb870, k: p.lamps * 90 * Math.max(0, 1 - d / 26), dist: 24 }; };
    return { ...p.rig, rects: [noRect(), noRect()], points: [pt(0), pt(1)] };
  }

  update(t: number, dt: number, cam: THREE.Vector3, px: number, pz: number) {
    this.su.t.value = t; this.sky.m.uniforms.t.value = t; this.sky.mesh.position.copy(cam);
    this.snow.update(t, cam, this.snowColor);
    this.traffic.update(dt, px, pz, Math.abs(pz + 60) < 5 && Math.abs(px) < 15);
    for (const f of this.tick) f(t, dt);
  }
  dispose() { this.lampMat.dispose(); this.pool.dispose(); this.haloMat.dispose(); }
}
