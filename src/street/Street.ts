/** The surface around a station: avenue, blocks, entrances, plaza with a local landmark, weather. */
import * as THREE from 'three';
import { Builder, type P2 } from '../gfx/Builder';
import { M, lamp, steel, darkSteel, glass, blackMat } from '../gfx/materials';
import { glowTexture } from '../gfx/textures';
import { logo, mapPoster, panel, poster, textSign } from '../gfx/signs';
import type { StationInfo } from '../data/network';
import type { World } from '../core/Physics';
import { hashStr, rng, pick, type Rng } from '../core/math';
import { GROUND, STAIR } from '../world/layout';
import { setWindowGlow, type FacadeStyle } from './facades';
import { izba, raise, type Look } from './blocks';
import { frame, inside, place, type Block, type BlockKind, type Place } from './places';
import { Forest, Sky, Snowfall, smoke, snowRidge, type TreeKind } from './nature';
import { Traffic, lengthOf, parkedCars } from './Traffic';
import { PLANS } from './landmarks';
import type { Rig } from '../gfx/LightRig';
import { noRect } from '../gfx/LightRig';

export type DayTime = 'day' | 'dusk' | 'night';
const G = GROUND;
export const ROAD = 12.5, WALK = 31, ROW = 34, MID = -80;
const Z0 = -176, Z1 = 16;

export interface StreetCtx {
  b: Builder; g: THREE.Group; world: World; r: Rng; st: StationInfo; lampMat: THREE.Material;
  add(o: THREE.Object3D, x: number, y: number, z: number, ry?: number): void;
  solid(x0: number, z0: number, x1: number, z1: number, h?: number): void;
  tree(kind: TreeKind, x: number, z: number, s?: number): void;
  lampPost(x: number, z: number, h?: number): void;
  halo(x: number, y: number, z: number, color: number, size: number): void;
  smoke(x: number, y: number, z: number, size: number, h: number): void;
  tick: ((t: number, dt: number) => void)[];
  /** Spots strolling people can walk to. */
  walk: P2[];
  /** Real outlines around the station; landmarks look themselves up by name. */
  place: Place; find(name: string): Block;
  /** Nothing built, no road and no rails within r metres. */
  free(x: number, z: number, r?: number): boolean;
  /** Keep trees and cars off a rectangle. */
  claim(x0: number, z0: number, x1: number, z1: number): void;
  pave(x0: number, z0: number, x1: number, z1: number, mat?: THREE.Material): void;
  car(x: number, z: number, ry: number): void;
}
export interface StreetPlan {
  bus: string; cars: number; trees: TreeKind; yard: TreeKind[]; yardTrees?: number;
  shops: string[]; village?: boolean; lamps?: 'globes';
  /** How far people can walk to the left and to the right of the avenue. */
  limit?: [number, number];
  /** Where the player appears and what they look at. */
  spawn: [number, number, number, number];
  looks: Partial<Record<BlockKind, Look | Look[]>>;
  /** Named blocks that landmarks build on their own. */
  own?: string[];
  /** Individual looks for the block nearest to a point; zero floors leave the block out. */
  special?: [number, number, Partial<Look> & { floors?: number }][];
  horizon?: FacadeStyle | 'pine';
  /** Rectangles kept free of mapped blocks, because a landmark stands there. */
  empty?: [number, number, number, number][];
  /** Preferred places of the coffee kiosk along the avenue. */
  kiosk?: number[];
  /** Where the avenue stops, for streets that end at the river. */
  roadEnd?: number;
  build(c: StreetCtx): void;
}

const S = (style: FacadeStyle, colors: string[], o: Partial<Look> = {}): Look[] => colors.map((color) => ({ style, color, ...o }));
const LOOKS: Record<BlockKind, Look[]> = {
  stalin: S('stalin', ['#d9b77e', '#d8c79a', '#cfa27a', '#c9a88c'], { roof: 'hip', balconies: 'iron' }), brick: S('brick', ['#a86a4f', '#9c5a45', '#b9a890'], { roof: 'hip', fh: 3.1 }),
  block: [...S('silicate', ['#c9c2b0', '#d3cfc4', '#b98a6c'], { roof: 'low', balconies: 'box' }), ...S('panel', ['#bcc3c6', '#cfc6b8'], { roof: 'flat', balconies: 'box' })],
  panel: S('panel', ['#c8cbca', '#bcc3c6', '#cfc6b8', '#b7c2bd'], { roof: 'flat' }), tower: S('tower', ['#d08a4a', '#7f98a8', '#c2b8a6', '#a9564a'], { roof: 'flat' }),
  office: S('office', ['#b9bcbc', '#a9b2b6', '#c9c2b4'], { roof: 'flat', fh: 3.3 }), mall: S('mall', ['#c9ced1', '#b8a58c', '#8f9aa2'], { roof: 'flat', fh: 4.2 }), plant: S('plant', ['#9a5a48', '#a9a296'], { roof: 'flat', fh: 4 }),
  izba: S('izba', ['#7d5f45', '#5f4a38', '#6f7a66', '#8d6a48'], { roof: 'hip', fh: 2.9 }), shed: S('garage', ['#8f8f88', '#a98a72', '#7f8a8c'], { roof: 'flat', fh: 2.7 }), church: S('brick', ['#a8553a'], { roof: 'hip', fh: 4 }),
};
interface Preset { rig: Omit<Rig, 'rects' | 'points'>; sky: Parameters<Sky['set']>[0]; windows: number; lamps: number; snow: number; smoke: number }
export const PRESETS: Record<DayTime, Preset> = {
  day: { rig: { sky: 0xc9dcf2, ground: 0xd4dce6, hemi: 1.25, sun: 2.5, sunColor: 0xfff0d8, sunDir: [0.62, 0.48, 0.42], fog: 0xcad8e6, fogD: 0.0036, env: 0.5, exposure: 0.86, bloom: 0.05, ao: 1 }, sky: { top: 0x3f7cc0, mid: 0x86b3dd, horizon: 0xd3e2ee, glow: 0xfff0d0, stars: 0, cloud: 0xf4f8fb }, windows: 0.1, lamps: 0, snow: 0xffffff, smoke: 0xe9eef2 },
  dusk: { rig: { sky: 0x7f97cf, ground: 0x9a93ac, hemi: 0.78, sun: 0.85, sunColor: 0xff9a62, sunDir: [0.78, 0.17, 0.6], fog: 0x7c86ab, fogD: 0.0052, env: 0.32, exposure: 1.12, bloom: 0.13, ao: 1 }, sky: { top: 0x16264f, mid: 0x4b5f9a, horizon: 0xd99a80, glow: 0xff8a4a, stars: 0.35, cloud: 0x6d6c94 }, windows: 1.15, lamps: 1, snow: 0xd3dcf2, smoke: 0xb3a8bd },
  night: { rig: { sky: 0x3d5284, ground: 0x5a6184, hemi: 1.0, sun: 0.42, sunColor: 0x9db8ff, sunDir: [-0.4, 0.6, 0.45], fog: 0x1b2440, fogD: 0.0068, env: 0.24, exposure: 1.42, bloom: 0.16, ao: 1 }, sky: { top: 0x050914, mid: 0x0d1730, horizon: 0x2c3658, glow: 0x24304e, stars: 1.2, cloud: 0x1a2340 }, windows: 1.2, lamps: 1.15, snow: 0xaebbe0, smoke: 0x59607e },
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
  private forest!: Forest;
  time: DayTime = 'dusk';
  spawn: [number, number, number, number] = [17.8, -56, 30, -86];
  /** Coffee kiosk by the main exit, if the plan has room for it. */
  kiosk: P2 | null = null;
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
    const { world } = this, r = rng(hashStr(this.info.id) + 9), plan = PLANS[this.info.id], b = new Builder(), g = this.group, pl = place(this.info.id);
    this.pool.userData.order = 3; this.spawn = plan.spawn;
    const trees: { x: number; z: number; kind: TreeKind; s: number; y: number }[] = [], cars: { x: number; z: number; ry: number }[] = [];
    const add = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); };
    const snow = M('snow', 0xf1f5fa, { rough: 0.9 }), pave = M('paving', 0xdfe3e8, { rough: 0.9 }), road = M('road', 0xffffff, { rough: 0.8 }), kerb = M('stone', 0xb9bdc0, { rough: 0.8, snow: 0.6 }), [LL, LR] = plan.limit ?? [96, 96];

    // ---- what is taken: one cell per metre
    const GX = 190, GZ0 = -300, GZ1 = 150, W = GX * 2, taken = new Uint8Array(W * (GZ1 - GZ0)), mark1 = (x: number, z: number) => { const i = Math.floor(x + GX), k = Math.floor(z - GZ0); if (i >= 0 && i < W && k >= 0 && k < GZ1 - GZ0) taken[k * W + i] = 1; };
    const claim: StreetCtx['claim'] = (x0, z0, x1, z1) => { for (let x = Math.max(-GX, x0); x < Math.min(GX, x1); x++) for (let z = Math.max(GZ0, z0); z < Math.min(GZ1, z1); z++) mark1(x, z); };
    const line = (p: P2[], w: number) => { for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az)); for (let k = 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; for (let u = -w; u <= w; u++) for (let v = -w; v <= w; v++) mark1(x + u, z + v); } } };
    claim(-WALK, GZ0, WALK, GZ1); for (const q of pl.roads) line(q.p, Math.ceil(q.w / 2)); for (const q of [...pl.trams, ...pl.tracks]) line(q, 2);
    for (const q of pl.blocks) { const xs = q.p.map((p) => p[0]), zs = q.p.map((p) => p[1]); for (let x = Math.max(-GX, Math.min(...xs)); x <= Math.min(GX, Math.max(...xs)); x++) for (let z = Math.max(GZ0, Math.min(...zs)); z <= Math.min(GZ1, Math.max(...zs)); z++) if (inside(x, z, q.p)) mark1(x, z); }
    const free: StreetCtx['free'] = (x, z, d = 1) => { for (let u = -d; u <= d; u++) for (let v = -d; v <= d; v++) { const i = Math.floor(x + u + GX), k = Math.floor(z + v - GZ0); if (i < 0 || i >= W || k < 0 || k >= GZ1 - GZ0 || taken[k * W + i]) return false; } return true; };

    // ---- cross streets break the pavement, kerbs and lamp rows
    const gaps: Record<string, [number, number][]> = { '1': [], '-1': [] };
    for (const q of pl.roads) if (!q.foot) for (const e of [0, 1]) {
      const a = e ? q.p[q.p.length - 1] : q.p[0], c = e ? q.p[q.p.length - 2] : q.p[1]; if (Math.abs(a[0]) > 20) continue;
      // Carry the street on to the carriageway.
      const s = Math.sign(a[0]), k = Math.abs(a[0] - c[0]) < 0.5 ? 0 : (a[1] - c[1]) / (a[0] - c[0]), z = a[1] + (s * (ROAD - 0.6) - a[0]) * Math.max(-1, Math.min(1, k)); if (e) q.p.push([s * (ROAD - 0.6), z]); else q.p.unshift([s * (ROAD - 0.6), z]);
      gaps[s].push([Math.min(z, a[1]) - q.w / 2 - 1.2, Math.max(z, a[1]) + q.w / 2 + 1.2]);
    }
    const clear = (s: number, z: number, m = 0) => !gaps[s].some(([a, c]) => z + m > a && z - m < c);
    const runs = (s: number, z0: number, z1: number): [number, number][] => { let list: [number, number][] = [[z0, z1]]; for (const [a, c] of gaps[s]) list = list.flatMap(([p, q]): [number, number][] => (c <= p || a >= q ? [[p, q]] : [[p, Math.min(q, a)], [Math.max(p, c), q]])).filter(([p, q]) => q - p > 0.5); return list; };

    // ---- ground
    const rects: [number, number, number, number][] = [];
    for (const s of [1, -1]) rects.push(...around(Math.min(s * ROAD, s * WALK), Z0 - 40, Math.max(s * ROAD, s * WALK), Z1 + 40, [Math.min(s * STAIR.x0, s * STAIR.x1), STAIR.hole, Math.max(s * STAIR.x0, s * STAIR.x1), STAIR.z1]));
    for (const [x0, z0, x1, z1] of rects) { b.floor(plan.village ? snow : pave, x0, z0, x1, z1, G); world.floor(x0, z0, x1, z1, G, { surface: 'snow' }); }
    b.floor(road, -ROAD, -420, ROAD, plan.roadEnd ?? 280, G - 0.1); if (plan.roadEnd) b.floor(snow, -ROAD, plan.roadEnd, ROAD, 290, G - 0.02); world.floor(-ROAD, Z0 - 40, ROAD, Z1 + 40, G - 0.1, { surface: 'snow' });
    for (const [x0, x1] of [[-420, -WALK], [WALK, 420]]) b.floor(snow, x0, -430, x1, 290, G - 0.015); for (const [z0, z1] of [[-430, Z0 - 40], [Z1 + 40, 290]]) for (const s of [1, -1]) b.floor(snow, Math.min(s * ROAD, s * WALK), z0, Math.max(s * ROAD, s * WALK), z1, G);
    world.floor(-LL - 4, Z0 - 40, -WALK, Z1 + 40, G, { surface: 'snow' }); world.floor(WALK, Z0 - 40, LR + 4, Z1 + 40, G, { surface: 'snow' });
    for (const s of [1, -1]) {
      for (const [a, c] of runs(s, Z0 - 40, Z1 + 40)) b.span(kerb, s * ROAD, G - 0.25, a, s * (ROAD + 0.22), G + 0.03, c);
      for (const [a, c] of [[Z0, -133], [-127, -63], [-57, Z1]]) for (const [p, q] of runs(s, a, c)) if (q - p > 3) snowRidge(b, snow, s * (ROAD + 1.05), p, q, 1.7, 0.42, G, r);
    }
    for (const q of pl.roads) b.ribbon(q.foot ? pave : road, q.p, q.w, G + (q.foot ? 0.008 : 0.016));
    for (const q of pl.water) b.poly(M(null, 0xa9c6d8, { rough: 0.18, env: 1.3, snow: 0.3 }), q, G - 0.004);
    // Lane marks, zebra crossings.
    const mark = M(null, 0xdfe3e6, { rough: 0.8 }), rail = pl.trams.some((t) => t.filter((p) => Math.abs(p[0]) < 5 && p[1] > -190 && p[1] < 30).length > 1);
    if (!plan.village) for (let z = -300; z < 160; z += 6) for (const x of [-6.2, 6.2]) b.floor(mark, x - 0.07, z, x + 0.07, z + 2.6, G - 0.094);
    for (const z of [-60, -130]) for (let x = -11.6; x < 12; x += 1.25) b.floor(M(null, 0xe9ecee, { rough: 0.8 }), x, z - 2, x + 0.6, z + 2, G - 0.092);
    if (!rail && !plan.village) for (const x of [-0.18, 0.18]) b.floor(mark, x - 0.06, -300, x + 0.06, 160, G - 0.094);
    // Rails: metal on a dark groove, level with the road or with the snow.
    const steelRail = M('metal', 0x9aa1a7, { rough: 0.35, metal: 0.9 }), groove = M(null, 0x2f3135, { rough: 0.9 });
    const shift = (p: P2[], d: number): P2[] => p.map((q, i) => { const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [q[0] - ((c[1] - a[1]) / l) * d, q[1] + ((c[0] - a[0]) / l) * d]; });
    const lay = (p: P2[], train: boolean) => {
      const f: P2[] = [p[0]]; for (let i = 1; i < p.length; i++) { const n = Math.ceil(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / 4); for (let k = 1; k <= n; k++) f.push([p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / n, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / n]); }
      let run: P2[] = [], on = Math.abs(f[0][0]) < ROAD; const flush = () => { if (run.length > 1) { const y = on ? G - 0.1 : G + 0.022; if (train) b.ribbon(M('concrete', 0x6f6c68, { rough: 0.95, snow: 0.5 }), run, 3, y); for (const s of [-0.76, 0.76]) { const q = shift(run, s); b.ribbon(groove, q, 0.24, y + 0.014); b.ribbon(steelRail, q, 0.08, y + (train ? 0.09 : 0.024)); } } };
      for (const q of f) { const o = Math.abs(q[0]) < ROAD; run.push(q); if (o !== on) { flush(); run = [q]; on = o; } } flush();
    };
    for (const p of pl.trams) lay(p, false); for (const p of pl.tracks) lay(p, true);
    await breathe();

    // ---- helpers for the plan
    const solid: StreetCtx['solid'] = (x0, z0, x1, z1, h = 4) => { world.box(x0, G - 1, z0, x1, G + h, z1); };
    const lampPost: StreetCtx['lampPost'] = (x, z, h = 8.4) => {
      const old = plan.lamps === 'globes' && h > 6, pole = M('metal', old ? 0x1d1f22 : 0x4a5056, { rough: 0.5, metal: 0.6, snow: old ? 0.2 : 0.7 }), e = Math.sign(x) || 1, tall = h > 6 && !old; if (old) h = 4.6;
      b.cyl(pole, x, G + h / 2, z, tall ? 0.1 : 0.06, tall ? 0.06 : 0.045, h, 9); b.cyl(pole, x, G + 0.25, z, 0.17, 0.13, 0.5, 10);
      if (old) { // cast-iron post with five globes
        b.lathe(pole, x, G, z, [[0.36, 0], [0.36, 0.12], [0.22, 0.3], [0.26, 0.7], [0.13, 1.0], [0.1, 1.6], [0.13, 1.7], [0.08, 1.85], [0.07, 3.9], [0.14, 4.1], [0.06, 4.3]], 12);
        for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, cx = Math.cos(a), cz = Math.sin(a); b.tube(pole, [x, G + 4.0, z], [x + cx * 0.4, G + 3.95, z + cz * 0.4], 0.03, 6); b.tube(pole, [x + cx * 0.4, G + 3.95, z + cz * 0.4], [x + cx * 0.62, G + 4.2, z + cz * 0.62], 0.03, 6); b.sphere(this.lampMat, x + cx * 0.62, G + 4.4, z + cz * 0.62, 0.2, 14); } b.sphere(this.lampMat, x, G + 4.82, z, 0.23, 14);
        this.lamps.push({ x, y: G + 4.6, z }); this.halos.push({ x, y: G + 4.55, z, c: new THREE.Color(1, 0.86, 0.62), s: 4.4 }); this.poolAt(b, x, z, 6, 0.36);
      } else if (tall) { b.tube(pole, [x, G + h - 0.1, z], [x - e * 2.2, G + h + 0.45, z], 0.045, 7); b.box(pole, x - e * 2.45, G + h + 0.46, z, 0.75, 0.09, 0.26, { bevel: 0.03 }); b.box(this.lampMat, x - e * 2.45, G + h + 0.405, z, 0.62, 0.02, 0.2); this.lamps.push({ x: x - e * 2.45, y: G + h + 0.3, z }); this.halos.push({ x: x - e * 2.45, y: G + h + 0.33, z, c: new THREE.Color(1, 0.74, 0.42), s: 3.4 }); this.poolAt(b, x - e * 2.9, z, 7.5, 0.34); }
      else { b.sphere(this.lampMat, x, G + h + 0.16, z, 0.19, 14); this.lamps.push({ x, y: G + h + 0.1, z }); this.halos.push({ x, y: G + h + 0.16, z, c: new THREE.Color(1, 0.84, 0.6), s: 2.2 }); this.poolAt(b, x, z, 4.6, 0.3); }
      solid(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 3);
    };
    const ctx: StreetCtx = {
      b, g, world, r, st: this.info, add, solid, lampPost, lampMat: this.lampMat, tick: this.tick, walk: this.walk, place: pl, free, claim,
      find: (name) => pl.blocks.find((q) => q.name === name)!,
      tree: (kind, x, z, s = 1) => { trees.push({ kind, x, z, s, y: G - 0.02 }); if (Math.abs(x) < Math.max(LL, LR)) solid(x - 0.18 * s, z - 0.18 * s, x + 0.18 * s, z + 0.18 * s, 3); },
      halo: (x, y, z, color, size) => { this.halos.push({ x, y, z, c: new THREE.Color(color), s: size }); },
      smoke: (x, y, z, size, h) => { g.add(smoke(x, y, z, size, h, this.su)); },
      pave: (x0, z0, x1, z1, m = pave) => { b.floor(m, x0, z0, x1, z1, G + 0.004); claim(x0, z0, x1, z1); },
      car: (x, z, ry) => { cars.push({ x, z, ry }); const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hx = 2.15 * s + 0.9 * c, hz = 2.15 * c + 0.9 * s; claim(x - hx, z - hz, x + hx, z + hz); solid(x - hx, z - hz, x + hx, z + hz, 1.5); },
    };

    // ---- blocks from the map
    const near = (q: Block) => q.p.some(([x, z]) => x > -LL - 14 && x < LR + 14 && z > Z0 - 8 && z < Z1 + 12), special = new Map((plan.special ?? []).map(([x, z, o]) => [pl.blocks.reduce((a, c) => (Math.hypot(c.cx - x, c.cz - z) < Math.hypot(a.cx - x, a.cz - z) ? c : a)), o]));
    let slice = 0;
    for (const q of pl.blocks) {
      if ((q.name && plan.own?.includes(q.name)) || special.get(q)?.floors === 0 || plan.empty?.some(([x0, z0, x1, z1]) => q.cx > x0 && q.cx < x1 && q.cz > z0 && q.cz < z1)) continue; const n = near(q), set = plan.looks[q.kind] ?? LOOKS[q.kind], list = Array.isArray(set) ? set : [set], look: Look = { shops: ['stalin', 'block', 'panel', 'tower', 'office', 'brick'].includes(q.kind) ? plan.shops : undefined, ...list[hashStr(`${q.cx | 0}${q.cz | 0}`) % list.length], ...special.get(q) }, fl = special.get(q)?.floors;
      if (q.kind === 'izba' && n && q.area < 260) izba(ctx, frame(q.p), q.floors, r); else raise(ctx, fl ? { ...q, floors: fl } : q, look, n);
      if (n && ++slice % 12 === 0) await breathe();
    }
    await breathe();
    this.entrances(ctx); this.furniture(ctx, plan, clear);
    await breathe();
    plan.build(ctx);
    await breathe();

    // Village streets are lined with solid fences and gates.
    const homes = pl.blocks.filter((q) => q.kind === 'izba' && Math.abs(q.cx) < 62);
    if (homes.length) for (const s of [1, -1]) {
      let col = 0, left = 0, m = M('wood', 0x4d7a72, { rough: 0.85, snow: 0.6 });
      for (let z = Z0 + 4; z < Z1 - 2; z += 2.4) {
        if (left-- <= 0) { left = 5 + Math.floor(r() * 5); col = pick(r, [0x4d7a72, 0x6b5a48, 0x2f7f78, 0x7a4a38, 0x5d7a55, 0x6e7478]); m = M('wood', col, { rough: 0.85, snow: 0.6 }); }
        const x = s * 33.4; if (!clear(s, z, 1.3) || !free(s * 34.5, z, 1) || !homes.some((q) => Math.sign(q.cx) === s && Math.abs(q.cz - z) < 15)) continue; const gate = left === 2, h = gate ? 2.3 : 1.85; b.box(m, x, G + h / 2, z, gate ? 0.09 : 0.05, h, 2.38); if (gate) { for (const e of [-1.2, 1.2]) b.box(m, x, G + 1.35, z + e, 0.2, 2.7, 0.2); b.box(M('metal', 0x5a4a44, { snow: 1 }), x, G + 2.75, z, 0.8, 0.08, 3.0); } solid(x - 0.1, z - 1.2, x + 0.1, z + 1.2, 2);
      }
    }
    // Yards: trees wherever the ground is free.
    const kinds = plan.yard, want = plan.yardTrees ?? 170; for (let i = 0, n = 0; i < want * 6 && n < want; i++) { const x = (34 + r() * 135) * (r() < 0.5 ? 1 : -1), z = -270 + r() * 380; if (!free(x, z, 2)) continue; ctx.tree(pick(r, kinds), x, z, 0.7 + r() * 0.5); claim(x - 2, z - 2, x + 2, z + 2); n++; }
    for (const w of pl.woods) for (let i = 0; i < 90; i++) { const f = frame(w), x = f.x + (r() - 0.5) * Math.max(f.w, f.d), z = f.z + (r() - 0.5) * Math.max(f.w, f.d); if (inside(x, z, w) && free(x, z, 2)) { ctx.tree('pine', x, z, 0.7 + r() * 0.5); claim(x - 2, z - 2, x + 2, z + 2); } }
    // Skyline beyond the mapped blocks.
    if (plan.horizon === 'pine') for (let i = 0; i < 260; i++) { const a = r() * 6.283, d = 210 + r() * 90; ctx.tree('pine', Math.cos(a) * d, -80 + Math.sin(a) * d, 1 + r() * 0.6); }
    else for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.283 + r() * 0.1, d = 330 + r() * 50, x = Math.cos(a) * d, z = -80 + Math.sin(a) * d; if (Math.abs(x) < 26) continue; const w = 14 + r() * 40, l = 13 + r() * 10, st = plan.horizon ?? 'panel'; raise(ctx, { p: [[x - w / 2, z - l / 2], [x - w / 2, z + l / 2], [x + w / 2, z + l / 2], [x + w / 2, z - l / 2]], kind: 'panel', floors: 5 + Math.floor(r() * (st === 'tower' ? 14 : 5)), cx: x, cz: z, area: w * l }, { style: st as FacadeStyle, color: pick(r, LOOKS[st === 'tower' ? 'tower' : 'panel']).color }, false); }

    // World edges: a gentle stop where the detailed part ends.
    for (const [x, s] of [[-LL, -1], [LR, 1]]) { world.box(x, G - 2, Z0 - 40, x + s * 3, G + 30, Z1 + 40); for (let z = Z0; z < Z1; z += 8) if (free(x + s, z + 4, 4)) snowRidge(b, snow, x + s, z, z + 8.4, 3.2, 1.1, G, r); }
    for (const z of [Z0 + 6, Z1 - 6]) {
      world.box(-LL, G - 2, z - 0.4, LR, G + 5, z + 0.4);
      for (const s of [1, -1]) for (let x = ROAD + 0.8; x < 30; x += 2.4) b.box(M(null, Math.round(x * 5) % 2 ? 0xe0352b : 0xf1f1ee, { rough: 0.6, snow: 0.8 }), s * x, G + 0.5, z, 2.3, 0.28, 0.08); for (const s of [1, -1]) for (let x = ROAD + 0.8; x < 30; x += 4.8) b.box(darkSteel(), s * x, G + 0.33, z, 0.08, 0.7, 0.4);
      for (const s of [1, -1]) for (let x = 32; x < (s > 0 ? LR : LL); x += 8) if (free(s * (x + 4), z, 4)) b.at(s * (x + 4), 0, z, Math.PI / 2, () => snowRidge(b, snow, 0, -4.2, 4.2, 2.6, 0.9, G, r));
    }

    this.forest = new Forest(g, trees, r);
    b.build(g, { cast: true, receive: true });
    if (cars.length) g.add(parkedCars(cars, r));
    await breathe();

    // Lamp halos as size-varied points.
    const hp = new Float32Array(this.halos.length * 3), hc = new Float32Array(this.halos.length * 3), hs = new Float32Array(this.halos.length);
    this.halos.forEach((h, i) => { hp.set([h.x, h.y, h.z], i * 3); hc.set([h.c.r, h.c.g, h.c.b], i * 3); hs[i] = h.s; });
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.BufferAttribute(hc, 3)); hg.setAttribute('hs', new THREE.BufferAttribute(hs, 1));
    this.haloMat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float hs;\nvoid main() {').replace('gl_PointSize = size;', 'gl_PointSize = hs;'); };
    const hpts = new THREE.Points(hg, this.haloMat); hpts.frustumCulled = false; hpts.renderOrder = 7; g.add(hpts);

    const lanes: { x: number; dir: 1 | -1 }[] = plan.village ? [{ x: -4, dir: 1 }, { x: 4, dir: -1 }] : rail ? [{ x: -9.6, dir: 1 }, { x: 9.6, dir: -1 }, { x: -6, dir: 1 }, { x: 6, dir: -1 }] : [{ x: -9.2, dir: 1 }, { x: 9.2, dir: -1 }, { x: -3.6, dir: 1 }, { x: 3.6, dir: -1 }];
    this.traffic = new Traffic({ lanes, cars: plan.cars, bus: plan.bus, trams: pl.trams.filter((t) => t.length > 1 && lengthOf(t) > 120), tramText: plan.bus, z0: -290, z1: 150, y: G - 0.1 }, r);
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
  private furniture(c: StreetCtx, plan: StreetPlan, clear: (s: number, z: number, m?: number) => boolean) {
    const { b, add, r, solid } = c, st = steel(), dk = darkSteel();
    for (const s of [1, -1]) {
      for (let z = Z0 + 14; z < Z1 - 8; z += 24) { const q = z + (s > 0 ? 0 : 12); if (clear(s, q)) c.lampPost(s * 14.4, q); }
      const stop = (s > 0 ? [-46, -36, -24, -150] : [-112, -122, -146, -30, -40]).find((q) => clear(s, q, 4)) ?? -160;
      for (let z = Z0 + 10; z < Z1 - 8; z += 8.5) { if (Math.abs(z + 90) < 9 || Math.abs(z + 60) < 4 || Math.abs(z + 130) < 4 || Math.abs(z - stop) < 8 || !clear(s, z, 2.5)) continue; c.tree(plan.trees, s * (16.3 + (r() - 0.5) * 0.6), z + r() * 2, 0.8 + r() * 0.45); }
      // Bus stop
      const z = stop, x = s * 15.6;
      b.box(M(null, 0x2f3a42, { rough: 0.5, snow: 0.9 }), x, G + 2.55, z, 2.0, 0.12, 5.2, { bevel: 0.03 }); for (const q of [-2.4, 0, 2.4]) b.box(st, x + s * 0.85, G + 1.28, z + q, 0.08, 2.5, 0.08); b.span(glass(0xb9d6de, 0.22), x + s * 0.85, G + 0.3, z - 2.4, x + s * 0.87, G + 2.4, z + 2.4);
      b.box(M('wood', 0xa9754a, { rough: 0.7, snow: 0.5 }), x + s * 0.5, G + 0.48, z, 0.42, 0.06, 3); for (const q of [-1.2, 1.2]) b.box(dk, x + s * 0.5, G + 0.23, z + q, 0.36, 0.46, 0.06); b.box(this.lampMat, x, G + 2.47, z, 0.1, 0.03, 4.4); this.poolAt(b, x, z, 4, 0.36);
      add(poster(hashStr(this.info.id) % 8, 1.1, 1.65, 1.1), x, G + 1.35, z + 2.49, Math.PI); add(poster(1 + (hashStr(this.info.id) % 8), 1.1, 1.65, 1.1), x, G + 1.35, z + 2.55, 0); b.box(dk, x, G + 1.35, z + 2.52, 1.24, 1.8, 0.05); solid(x + s * 0.3, z - 2.6, x + s * 0.95, z + 2.6); solid(x - 0.6, z + 2.4, x + 0.6, z + 2.65);
      add(textSign(2.6, 0.34, 'Остановка', { sub: this.info.exits[s > 0 ? 0 : 1], bg: '#1d5fae', glow: 1.1 }), x - s * 1.02, G + 2.75, z, (-s * Math.PI) / 2);
      // Benches and bins facing the walkway.
      for (const q of [-72, -104, -30, -142]) { if (!clear(s, q, 2)) continue; const bx = s * 29.6; b.box(M('wood', 0xa9754a, { rough: 0.7, snow: 0.8 }), bx, G + 0.46, q, 0.5, 0.07, 1.9); b.box(M('wood', 0xa9754a, { rough: 0.7 }), bx + s * 0.27, G + 0.82, q, 0.06, 0.42, 1.9, { rz: -s * 0.15 }); for (const e of [-0.75, 0.75]) b.box(dk, bx, G + 0.22, q + e, 0.46, 0.44, 0.07); b.cyl(dk, bx, G + 0.35, q + 1.5, 0.2, 0.23, 0.7, 12); solid(bx - 0.3, q - 1, bx + 0.35, q + 1.7, 0.9); }
      // Traffic lights at the zebra.
      for (const q of [-63, -57]) { b.cyl(dk, s * 13.3, G + 1.6, q, 0.06, 0.05, 3.2, 8); b.box(blackMat(), s * 13.3, G + 3.3, q, 0.3, 0.85, 0.28, { bevel: 0.03 }); b.cyl(lamp(0x36ff7a, 4), s * 13.3, G + 3.05, q + Math.sign(q + 60) * 0.15, 0.09, 0.09, 0.03, 14, { rx: Math.PI / 2 }); }
      const sign = panel(0.62, 0.62, 200, (g, W) => { g.fillStyle = '#1d5fae'; g.fillRect(0, 0, W, W); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W / 2, W * 0.1); g.lineTo(W * 0.92, W * 0.86); g.lineTo(W * 0.08, W * 0.86); g.fill(); g.fillStyle = '#111'; for (let i = 0; i < 4; i++) g.fillRect(W * (0.26 + i * 0.13), W * 0.72, W * 0.07, W * 0.1); g.beginPath(); g.arc(W * 0.52, W * 0.34, W * 0.05, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = W * 0.05; g.beginPath(); g.moveTo(W * 0.5, W * 0.4); g.lineTo(W * 0.49, W * 0.54); g.lineTo(W * 0.4, W * 0.68); g.moveTo(W * 0.49, W * 0.54); g.lineTo(W * 0.6, W * 0.68); g.stroke(); }, { glow: 0.9, double: true }); add(sign, s * 13.3, G + 2.45, -56.7);
    }
    // Coffee kiosk near the main exit.
    const kz = (plan.kiosk ?? [-64, -50, -74, -34]).find((q) => clear(1, q, 2.4)); if (!plan.village && kz !== undefined) {
      const x = 28.2, z = kz, wood = M('wood', 0x7a4a2c, { rough: 0.6 }); b.box(wood, x, G + 1.3, z, 2.6, 2.6, 3.6, { bevel: 0.04 }); b.box(M(null, 0x22282c, { rough: 0.5, snow: 1 }), x, G + 2.72, z, 3.2, 0.2, 4.3, { bevel: 0.05 }); b.box(lamp(0xffd9a0, 1.5), x - 1.31, G + 1.62, z, 0.02, 1.0, 2.3); b.box(M('wood', 0xc99a62), x - 1.5, G + 1.05, z, 0.5, 0.07, 2.6); add(textSign(2.6, 0.42, 'Кофе и пирожки', { bg: '#22282c', fg: '#ffd9a0', glow: 1.5, align: 'center' }), x - 1.62, G + 2.5, z, -Math.PI / 2); this.poolAt(b, x - 2.6, z, 3.6, 0.5); solid(x - 1.4, z - 1.9, x + 1.4, z + 1.9);
    }
    this.kiosk = !plan.village && kz !== undefined ? [27, kz] : null;
    // Overhead wires and their posts along the tram lines.
    for (const [i, p] of c.place.trams.entries()) {
      for (let k = 0; k < p.length - 1; k++) b.tube(blackMat(), [p[k][0], G + 5.35, p[k][1]], [p[k + 1][0], G + 5.35, p[k + 1][1]], 0.014, 4); if (i % 2) continue;
      let run = 0; for (let k = 0; k < p.length - 1; k++) { const [ax, az] = p[k], [bx, bz] = p[k + 1], l = Math.hypot(bx - ax, bz - az); for (; run < l; run += 30) { const t = run / l, x = ax + (bx - ax) * t, z = az + (bz - az) * t, nx = -(bz - az) / l, nz = (bx - ax) / l; if (Math.abs(x) < 14) { b.tube(blackMat(), [-14.4, G + 6.6, z], [14.4, G + 6.6, z], 0.01, 4); continue; } for (const s of [3, -3]) { const px = x + nx * s, pz = z + nz * s; if (Math.abs(px) < 12.6 || Math.abs(px) > 18 && Math.abs(px) < 30 && pz < -80 && pz > -101) continue; b.cyl(dk, px, G + 3.3, pz, 0.12, 0.09, 6.6, 8); b.tube(dk, [px, G + 6.2, pz], [x, G + 5.8, z], 0.03, 5); solid(px - 0.12, pz - 0.12, px + 0.12, pz + 0.12, 3); break; } } run -= l; }
    }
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

  update(t: number, dt: number, camera: THREE.PerspectiveCamera, px: number, pz: number) {
    const cam = camera.position; this.forest.update(camera);
    this.su.t.value = t; this.sky.m.uniforms.t.value = t; this.sky.mesh.position.copy(cam);
    this.snow.update(t, cam, this.snowColor);
    this.traffic.update(dt, px, pz, Math.abs(pz + 60) < 5 && Math.abs(px) < 15);
    for (const f of this.tick) f(t, dt);
  }
  dispose() { this.lampMat.dispose(); this.pool.dispose(); this.haloMat.dispose(); }
}
