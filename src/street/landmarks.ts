/** What stands above each station. Shapes are stylised, not surveyed copies of the real places. */
import * as THREE from 'three';
import { archPts, type P2 } from '../gfx/Builder';
import { M, lamp, steel, darkSteel, bronze, gold, glass, blackMat } from '../gfx/materials';
import { panel, textSign, DISPLAY } from '../gfx/signs';
import type { StationId } from '../data/network';
import { rng } from '../core/math';
import { GROUND as G } from '../world/Vestibule';
import type { StreetCtx, StreetPlan } from './Street';
import { CELL, facade, facadeBox } from './facades';

const SHOPS = ['Продукты', 'Аптека', 'Пекарня', 'Книги', 'Цветы', 'Кофейня', 'Пельменная', 'Хозтовары', 'Парикмахерская', 'Алтайский мёд', 'Ремонт обуви', 'Столовая'];
const stone = () => M('stone', 0x8d9094, { rough: 0.6, snow: 0.9 });

/** Free-standing letters with a frame behind them. */
function letters(c: StreetCtx, text: string, x: number, y: number, z: number, w: number, h: number, ry: number, color = '#ff4a38', glow = 2.2) {
  c.add(panel(w, h, Math.min(120, 1900 / w), (g, W, H) => { g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = H * 0.95; g.font = `800 ${s}px ${DISPLAY}`; s *= Math.min(1, (W * 0.98) / g.measureText(text).width); g.font = `800 ${s}px ${DISPLAY}`; g.fillText(text, W / 2, H * 0.54); }, { glow, alpha: true, double: true }), x, y, z, ry);
}
function columns(c: StreetCtx, x: number, z0: number, z1: number, n: number, y0: number, h: number, r: number, m: THREE.Material) {
  for (let i = 0; i < n; i++) { const z = z0 + ((z1 - z0) * i) / (n - 1); c.b.lathe(m, x, y0, z, [[r * 1.3, 0], [r * 1.3, r * 0.5], [r, r * 0.7], [r * 0.98, h * 0.4], [r * 0.82, h - r * 1.1], [r * 1.25, h - r * 0.5], [r * 1.3, h]], 18); c.b.box(m, x, y0 + h, z, r * 2.9, r * 0.5, r * 2.9); }
}
function figure(c: StreetCtx, x: number, y: number, z: number, s: number, m: THREE.Material, ry: number, arm: boolean) {
  const { b } = c;
  b.at(x, y, z, ry, () => {
    b.lathe(m, 0, 0, 0, [[0.34, 0], [0.33, 0.3], [0.3, 0.9], [0.27, 1.25], [0.3, 1.5], [0.22, 1.66], [0.08, 1.7]], 14); b.sphere(m, 0, 1.9, 0.02, 0.15, 14, 1.25);
    b.tube(m, [-0.3, 1.55, 0], [-0.36, 1.1, 0.14], 0.085, 8); b.tube(m, [-0.36, 1.1, 0.14], [-0.2, 1.15, 0.34], 0.07, 8);
    if (arm) { b.tube(m, [0.3, 1.55, 0], [0.5, 1.5, 0.4], 0.085, 8); b.tube(m, [0.5, 1.5, 0.4], [0.55, 1.68, 0.8], 0.07, 8); } else { b.tube(m, [0.3, 1.55, 0], [0.37, 1.1, 0.08], 0.085, 8); b.tube(m, [0.37, 1.1, 0.08], [0.33, 0.8, 0.2], 0.07, 8); }
    for (const q of [-0.13, 0.13]) b.box(m, q, 0.05, 0.12, 0.2, 0.1, 0.42, { bevel: 0.03 });
  }, s);
}
const fence = (c: StreetCtx, x0: number, z0: number, x1: number, z1: number, h = 1.1) => {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.35), m = darkSteel();
  for (let i = 0; i <= n; i++) { const t = i / n; c.b.box(m, x0 + (x1 - x0) * t, G + h / 2, z0 + (z1 - z0) * t, 0.03, h, 0.03); }
  for (const y of [0.15, h - 0.08]) c.b.tube(m, [x0, G + y, z0], [x1, G + y, z1], 0.025, 5);
  c.solid(Math.min(x0, x1) - 0.08, Math.min(z0, z1) - 0.08, Math.max(x0, x1) + 0.08, Math.max(z0, z1) + 0.08, h);
};
/** Lit New Year tree with twinkling garlands. */
function newYearTree(c: StreetCtx, x: number, z: number, h: number) {
  const { b } = c, green = M('snow', 0x1d4a30, { rough: 0.95, snow: 0.45 });
  b.cyl(M('wood', 0x5a4030), x, G + 0.8, z, 0.4, 0.36, 1.6, 10);
  for (let i = 0; i < 12; i++) { const t = i / 12, R = (1 - t) * h * 0.24 + 0.25; b.cyl(green, x, G + 1.2 + t * (h - 2) + 0.7, z, R, R * 0.42, h * 0.13, 22); }
  const n = 620, p = new Float32Array(n * 3), k = new Float32Array(n * 3), r = rng(31), pal = [[1, 0.75, 0.3], [1, 0.25, 0.15], [0.3, 0.7, 1], [0.4, 1, 0.5], [1, 0.95, 0.85]];
  for (let i = 0; i < n; i++) { const t = i / n, a = t * 64 + r() * 0.2, R = (1 - t) * h * 0.245 + 0.3; p.set([x + Math.cos(a) * R, G + 1.5 + t * (h - 2.2), z + Math.sin(a) * R], i * 3); k.set(pal[i % 5], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('col', new THREE.BufferAttribute(k, 3));
  const m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 col; uniform float t; varying vec3 v; void main(){ v = col * (0.5 + 0.5 * step(0.35, fract(position.y * 0.37 + position.x * 0.71 - t * 0.35))); vec4 q = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(26.0, 190.0 / -q.z); gl_Position = projectionMatrix * q; }',
    fragmentShader: 'varying vec3 v; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(v * 4.0, smoothstep(0.5, 0.0, d)); }' });
  m.userData.own = true; c.g.add(new THREE.Points(g, m)); c.tick.push((t) => { m.uniforms.t.value = t; });
  const star: P2[] = Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 0.34 : 0.85; return [Math.cos(a) * q, Math.sin(a) * q]; });
  b.shape(lamp(0xff3322, 4), star, 0.2, x - 0.1, G + h + 0.6, z, { ry: Math.PI / 2 }); c.halo(x, G + h + 0.6, z, 0xff5030, 7); c.halo(x, G + h * 0.4, z, 0x7a5a2a, 22);
  c.solid(x - h * 0.2, z - h * 0.2, x + h * 0.2, z + h * 0.2, 4);
}
const ice = () => M('stone', 0xa9d4ea, { rough: 0.08, env: 1.6, glow: 0.12 });
const plazaLamps = (c: StreetCtx, pts: P2[]) => { for (const [x, z] of pts) c.lampPost(x, z, 4.4); };

const BUILT = {
  rechnoy: {
    plaza: 26, bus: 'Речной вокзал', cars: 8, west: ['stalin', 'brick'], east: ['brick', 'stalin'], floors: [3, 5], trees: 'bare', backdrop: 'panel', backFloors: [5, 9], shops: ['Рыба', 'Чай', ...SHOPS],
    build(c) {
      const { b, r } = c;
      // Embankment, frozen Ob and the far bank.
      b.span(M('stone', 0x9da3a8, { rough: 0.7, snow: 0.8 }), 57, G - 6, -200, 57.8, G + 0.3, 40);
      b.floor(M('snow', 0xdfe9f3, { rough: 0.75 }), 57.8, -260, 330, 120, G - 4);
      for (let i = 0; i < 46; i++) { const x = 64 + r() * 120, z = -210 + r() * 260, s = 2 + r() * 9; b.at(x, G - 3.98, z, r() * 3, () => b.floor(M(null, 0x8fb0c6, { rough: 0.12, env: 1.4 }), -s, -s * 0.35, s, s * 0.35, 0)); }
      for (let i = 0; i < 90; i++) c.tree('bare', 190 + r() * 30, -240 + i * 3.6, 0.7 + r() * 0.5);
      for (let z = -121; z < -38; z += 2) { b.box(M('stone', 0xd8dcdf, { snow: 0.9 }), 56.4, G + 0.55, z, 0.22, 0.9, 0.22); } b.box(M('stone', 0xd8dcdf, { snow: 0.9 }), 56.4, G + 1.05, -80, 0.4, 0.16, 86); c.solid(56, -124, 57.5, -36, 1.4);
      // Terminal building.
      const white = M('plaster', 0xeef1f1, { rough: 0.7, snow: 0.9 }), w0 = -121.5, w1 = -96, x0 = 37, x1 = 49;
      b.at(x0, G + 0.6, w0, 0, () => facadeBox(b, facade('office', '#dfe5e8'), x1 - x0, 6.4, w1 - w0)); b.box(white, 43, G + 7.25, (w0 + w1) / 2, 14.5, 0.5, w1 - w0 + 2.6, { bevel: 0.1 }); b.box(stone(), 43, G + 0.3, (w0 + w1) / 2, 14, 0.6, w1 - w0 + 2);
      for (const z of [w0, w1]) b.box(white, 43, G + 3.8, z, 12.1, 6.4, 0.2); for (let z = w0; z <= w1 + 0.1; z += 4.25) b.cyl(white, 36.3, G + 3.8, z, 0.22, 0.22, 6.6, 14);
      b.box(white, 45, G + 11, w1 - 5, 4.2, 8, 4.2, { bevel: 0.05 }); b.box(glass(0x9fc4d6, 0.6), 45, G + 13.4, w1 - 5, 4.4, 2, 4.4); b.cyl(white, 45, G + 20.5, w1 - 5, 0.2, 0.05, 11, 10); b.torus(gold(), 45, G + 17.4, w1 - 5, 0.8, 0.09, 26); c.solid(36.5, w0 - 0.6, 49.5, w1 + 0.6, 12);
      letters(c, 'РЕЧНОЙ ВОКЗАЛ', 35.7, G + 8.5, (w0 + w1) / 2, 19, 1.7, -Math.PI / 2, '#5fc0ff', 2);
      // Motor ship frozen in for the winter.
      b.at(72, G - 4, -72, 0.06, () => {
        const hull: P2[] = [[-3.4, 2.6], [-3.0, 0.2], [3.0, 0.2], [3.4, 2.6]]; const bow: P2[] = [[-0.1, 3.4], [-0.08, 0.2], [0.08, 0.2], [0.1, 3.4]]; const hm = M(null, 0x1f4166, { rough: 0.4 }), wm = M(null, 0xf0f3f4, { rough: 0.4, snow: 0.9 });
        b.sweep(hm, [...hull].reverse(), -18, 14, { flip: false, pts1: [...hull].reverse() }); b.sweep(hm, [...hull].reverse(), 14, 22, { pts1: [...bow].reverse() }); b.quad(hm, [-3.4, 2.6, -18], [3.4, 2.6, -18], [3, 0.2, -18], [-3, 0.2, -18]); b.floor(M('snow', 0xffffff), -3.3, -18, 3.3, 15, 2.55);
        b.at(-2.6, 2.6, -14, 0, () => facadeBox(b, facade('office', '#eef2f3'), 5.2, 3.2, 24)); b.box(wm, 0, 4.35, -2, 5.8, 3.4, 24.02); b.box(wm, 0, 6.1, -2, 6.4, 0.25, 25.5); b.box(wm, 0, 7.3, 3, 4.4, 2.4, 11, { bevel: 0.1 }); b.box(blackMat(), 0, 7.6, 8.45, 4.0, 0.9, 0.1); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { b.box(lamp(0xffd49a, 1.6), s * 2.93, 4.5, -12 + i * 3, 0.03, 0.9, 1.3); }
        b.cyl(M(null, 0xc8352a, { snow: 0.6 }), 0, 9.6, -3, 0.9, 0.8, 2.6, 20); b.cyl(steel(), 0, 11, 6, 0.09, 0.05, 5.4, 8);
      });
      // Nagorny park slope with the city name across the avenue.
      const hill = M('snow', 0xf0f4f9, { rough: 0.9 }), H: P2[] = [[-150, G + 27], [-118, G + 26], [-98, G + 21], [-78, G + 11], [-63, G + 3], [-54, G - 0.1]];
      b.sweep(hill, H, -210, 60, { flip: true, smooth: true, segs: 24, shade: (i, z) => 0.95 + 0.05 * Math.sin(z * 0.2 + i) }); letters(c, 'БАРНАУЛ', -96, G + 25.4, -84, 46, 7.6, Math.PI / 2, '#fff4e6', 1.7); for (let z = -106; z <= -62; z += 4) b.box(darkSteel(), -97, G + 23, z, 0.2, 7, 0.2);
      for (let i = 0; i < 46; i++) { const z = -205 + r() * 250; if (Math.abs(z + 84) < 32) continue; const t = r(); b.cyl(M('wood', 0x4d443d, { snow: 0.6 }), -70 - t * 40, G + 9 + t * 16, z, 0.2, 0.05, 9, 6); }
      plazaLamps(c, [[36, -90], [36, -72], [36, -54], [53, -92], [53, -74], [53, -56]]); for (const z of [-88, -78, -66, -56, -46]) c.tree('spruce', 44 + r() * 2, z, 0.7 + r() * 0.4); c.walk.push([50, -60], [50, -88], [38, -76]);
    },
  },

  demidovskaya: {
    plaza: 44, bus: 'Старый базар', cars: 8, west: ['classic', 'stalin'], east: ['classic'], floors: [3, 4], trees: 'bare', backdrop: 'brick', backFloors: [4, 6], shops: ['Музей', 'Чайная', 'Букинист', ...SHOPS],
    build(c) {
      const { b } = c, gr = M('stone', 0x9b8f86, { rough: 0.4, snow: 0.9 }), X = 53, Z = -80;
      // Obelisk: stepped base, die, tapering shaft.
      [[8, 0.3], [6.6, 0.3], [5.4, 0.3]].forEach(([w, h], i) => b.box(gr, X, G + 0.15 + i * 0.3, Z, w, h, w, { bevel: 0.04 })); b.box(gr, X, G + 2.1, Z, 3.4, 2.5, 3.4, { bevel: 0.06 }); b.box(gr, X, G + 3.5, Z, 3.9, 0.3, 3.9, { bevel: 0.08 });
      b.cyl(gr, X, G + 9.6, Z, 1.55, 1.0, 12, 4, { ry: Math.PI / 4 }); b.cyl(gr, X, G + 16.2, Z, 1.0, 0.02, 1.2, 4, { ry: Math.PI / 4 }); for (const s of [-1, 1]) for (const q of [-1, 1]) { b.sphere(bronze(), X + s * 1.2, G + 3.85, Z + q * 1.2, 0.26, 12); }
      b.torus(bronze(), X - 1.42, G + 7, Z, 0.5, 0.1, 24, { ry: Math.PI / 2 }); b.box(bronze(), X - 1.74, G + 2.1, Z, 0.08, 1.2, 2.2, { bevel: 0.02 }); c.solid(X - 3.4, Z - 3.4, X + 3.4, Z + 3.4, 5); fence(c, X - 6, Z - 6, X - 6, Z + 6, 0.8); fence(c, X + 6, Z - 6, X + 6, Z + 6, 0.8); fence(c, X - 6, Z - 6, X + 6, Z - 6, 0.8);
      for (const s of [-1, 1]) for (const q of [-1, 1]) { b.box(blackMat(), X + s * 5, G + 0.25, Z + q * 5, 0.4, 0.3, 0.4); c.halo(X + s * 5, G + 0.6, Z + q * 5, 0xffd9a0, 2.4); }
      // Horseshoe of yellow classical buildings.
      const wh = M('plaster', 0xf7f3e8, { rough: 0.8, snow: 0.9 });
      c.building({ x: 82, z: -80, d: 4, l: 16, floors: 2, style: 'classic', color: '#e0bd62', roof: 'hip', roofColor: 0x4f6b5a, face: -1 });
      for (const s of [-1, 1]) c.building({ x: 58, z: -80 + s * 38, d: 10, l: 3, floors: 2, style: 'classic', color: '#e0bd62', roof: 'hip', roofColor: 0x4f6b5a, face: -1 });
      const px = 74.4; columns(c, px, -87.5, -72.5, 6, G + 0.6, 7.4, 0.5, wh); b.box(stone(), px + 0.4, G + 0.3, -80, 3.6, 0.6, 18); b.box(wh, px + 0.6, G + 8.5, -80, 3.2, 0.9, 17.6, { bevel: 0.05 }); b.shape(wh, [[-8.9, 0], [8.9, 0], [0, 3.2]], 3, px - 0.8, G + 8.9, -80, { ry: Math.PI / 2 }); b.cyl(gold(), px - 0.85, G + 10, -80, 0.8, 0.8, 0.1, 28, { rz: Math.PI / 2 }); c.solid(72.6, -89, 76, -71, 9);
      plazaLamps(c, [[42, -92], [42, -68], [42, -80], [64, -92], [64, -68], [36, -104], [36, -56]]); for (const [x, z] of [[40, -100], [48, -101], [58, -100], [66, -98], [40, -60], [48, -59], [58, -60], [66, -62]]) c.tree('bare', x, z, 1); c.walk.push([44, -86], [44, -74], [60, -92], [60, -68]);
    },
  },

  sovetov: {
    plaza: 44, bus: 'Площадь Советов', cars: 12, west: ['stalin', 'office'], east: ['stalin', 'office'], floors: [5, 6], trees: 'spruce', backdrop: 'tower', backFloors: [9, 14], shops: ['Кассы театра', 'Ресторан «Алтай»', ...SHOPS],
    build(c) {
      const { b, r } = c, wh = M('stone', 0xe3e4e1, { rough: 0.5, snow: 0.9 });
      // Administration: long slab with fins, flag on the roof.
      c.building({ x: 83, z: -80, d: 5, l: 20, floors: 8, style: 'office', color: '#b9bcbc' }); for (let z = -110; z <= -50; z += 3.2) b.box(wh, 74.6, G + 13.8, z, 0.5, 26, 0.45); b.box(wh, 74.2, G + 4.6, -80, 6.4, 0.7, 26, { bevel: 0.06 }); for (let z = -91; z <= -69; z += 4.4) b.box(wh, 71.6, G + 2.2, z, 0.5, 4.6, 0.5); b.box(wh, 83, G + 28, -80, 10, 2.8, 24);
      b.cyl(steel(), 83, G + 34, -80, 0.12, 0.06, 10, 8); ['#f4f5f6', '#1d4fa8', '#d12a24'].forEach((q, i) => b.box(M(null, q, { rough: 0.8, double: true }), 83, G + 38.2 - i * 0.7, -78.3, 0.05, 0.7, 3.2)); c.solid(71, -92, 75, -68, 5);
      // Monument on the axis of the square.
      const red = M('stone', 0x7a3a34, { rough: 0.3, snow: 0.9 }), br = M('metal', 0x5b5046, { rough: 0.45, metal: 0.8, snow: 0.7 }); b.box(red, 63, G + 0.3, -80, 7, 0.6, 7, { bevel: 0.05 }); b.box(red, 63, G + 2.6, -80, 3, 4.2, 3, { bevel: 0.06 }); figure(c, 63, G + 4.7, -80, 2.6, br, -Math.PI / 2, true); c.solid(59.5, -83.5, 66.5, -76.5, 5);
      newYearTree(c, 46, -96, 19);
      // Ice town: slide, arch, blocks.
      const ic = ice(); for (let i = 0; i < 9; i++) b.box(ic, 40 + i * 1.3, G + 1.5 - i * 0.15, -58, 1.3, 3 - i * 0.32, 2.2, { bevel: 0.04 }); for (let i = 0; i < 8; i++) b.box(ic, 39.2 - i * 0.35, G + 0.2 + (7 - i) * 0.18, -58, 0.36, 0.4 + (7 - i) * 0.36, 2.2); c.solid(36.4, -59.2, 52, -56.8, 3);
      const arc = archPts(-2.2, 2.2, 2.4, 4.6, 14), arI = archPts(-1.5, 1.5, 2.4, 3.8, 14); b.shape(ic, [[-2.2, 0], ...arc, [2.2, 0], [1.5, 0], ...[...arI].reverse(), [-1.5, 0]], 0.7, 36, G, -72, { ry: Math.PI / 2 }); for (const z of [-74, -70]) c.solid(35.8, z - 0.3, 37, z + 0.3); c.halo(36.4, G + 2, -72, 0x4aa8ff, 9); c.halo(44, G + 1.5, -58, 0x5a7dff, 12);
      figure(c, 41, G + 0.4, -68, 1.25, ic, 0.6, false); b.box(ic, 41, G + 0.2, -68, 1.6, 0.4, 1.6); c.solid(40.2, -68.8, 41.8, -67.2);
      plazaLamps(c, [[36, -100], [36, -88], [36, -64], [56, -92], [56, -68], [68, -92], [68, -68]]); for (let i = 0; i < 8; i++) c.tree('spruce', 70, -118 + i * 4 + (i > 3 ? 50 : 0), 0.9 + r() * 0.3); c.walk.push([42, -84], [42, -76], [54, -84], [54, -74], [50, -106]);
    },
  },

  oktyabrya: {
    plaza: 0, tram: true, bus: 'Площадь Октября', cars: 12, west: ['stalin', 'stalin', 'brick'], east: ['stalin'], floors: [4, 6], trees: 'bare', backdrop: 'panel', backFloors: [6, 9], shops: ['Кинотеатр', 'Фотоателье', ...SHOPS],
    build(c) {
      const { b } = c;
      // The house under the spire: a corner tower with a clock in front of the street line.
      const x = 36.4, z = -72, cream = M('plaster', 0xe3c68f, { rough: 0.8, snow: 0.9 }), wh = M('plaster', 0xf6f1e2, { rough: 0.8, snow: 0.9 }), f = facade('stalin', '#d9b77e'), w = CELL * 3;
      b.at(x - w / 2, G + 4, z - w / 2, 0, () => facadeBox(b, f, w, CELL * 7, w));
      b.box(M('stone', 0x6b5a4c, { rough: 0.7 }), x, G + 2, z, w + 0.3, 4.1, w + 0.3); b.box(wh, x, G + 4.1, z, w + 0.9, 0.4, w + 0.9, { bevel: 0.08 }); const y1 = G + 4 + CELL * 7; b.box(wh, x, y1 + 0.2, z, w + 1.2, 0.7, w + 1.2, { bevel: 0.12 });
      b.box(cream, x, y1 + 3.3, z, 6.6, 5.6, 6.6); for (const s of [-1, 1]) for (const q of [-1, 1]) { b.cyl(wh, x + s * 3.3, y1 + 3.3, z + q * 3.3, 0.34, 0.3, 5.6, 14); b.lathe(wh, x + s * 4.4, y1 + 0.5, z + q * 4.4, [[0.4, 0], [0.4, 0.9], [0.22, 1.2], [0.38, 1.7], [0.1, 2.6], [0, 3]], 12); } b.box(wh, x, y1 + 6.3, z, 7.6, 0.5, 7.6, { bevel: 0.1 });
      const dial = () => panel(3.2, 3.2, 110, (g, W) => { g.translate(W / 2, W / 2); g.fillStyle = '#fff6de'; g.beginPath(); g.arc(0, 0, W * 0.49, 0, 7); g.fill(); g.strokeStyle = '#2a2118'; for (let i = 0; i < 12; i++) { g.lineWidth = i % 3 ? 6 : 12; g.beginPath(); g.moveTo(0, -W * 0.45); g.lineTo(0, -W * 0.37); g.stroke(); g.rotate(Math.PI / 6); } const d = new Date(), h = (a: number, l: number, k: number) => { g.save(); g.rotate(a); g.lineWidth = k; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, W * 0.05); g.lineTo(0, -W * l); g.stroke(); g.restore(); }; h(((d.getHours() % 12) + d.getMinutes() / 60) * Math.PI / 6, 0.24, 14); h((d.getMinutes() * Math.PI) / 30, 0.38, 9); }, { glow: 1.4, alpha: true });
      for (const [dx, dz, ry] of [[-3.34, 0, -Math.PI / 2], [0, 3.34, 0], [0, -3.34, Math.PI], [3.34, 0, Math.PI / 2]] as const) { c.add(dial(), x + dx, y1 + 3.6, z + dz, ry); b.torus(bronze(), x + dx, y1 + 3.6, z + dz, 1.68, 0.12, 40, { ry }); }
      b.cyl(cream, x, y1 + 8, z, 2.6, 2.2, 3, 8); for (let k = 0; k < 8; k++) b.cyl(wh, x + Math.cos(k * 0.785) * 2.5, y1 + 8, z + Math.sin(k * 0.785) * 2.5, 0.17, 0.15, 3, 8); b.lathe(M('metal', 0x5d7a6b, { rough: 0.6, metal: 0.4, snow: 0.5 }), x, y1 + 9.5, z, [[2.7, 0], [2.4, 0.5], [1.4, 1.4], [0.7, 2.2], [0.4, 3.6], [0.28, 6], [0.04, 13.5], [0, 13.6]], 12);
      const star: P2[] = Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 0.28 : 0.7; return [Math.cos(a) * q, Math.sin(a) * q]; }); b.shape(gold(), star, 0.12, x, y1 + 23.4, z, { ry: Math.PI / 2 }); c.halo(x, y1 + 4, z, 0x8a5a24, 16); c.solid(x - w / 2 - 0.2, z - w / 2 - 0.2, x + w / 2 + 0.2, z + w / 2 + 0.2, 20);
      c.add(textSign(6, 0.8, 'Под шпилем', { bg: 'rgba(0,0,0,0)', fg: '#ffdca0', glow: 1.8, align: 'center', font: DISPLAY }), x - w / 2 - 0.25, G + 3.2, z, -Math.PI / 2);
      for (const q of [-102, -40, -24]) c.tree('bare', 27.5, q, 1.1);
    },
  },

  transmash: {
    plaza: 44, bus: 'Завод Трансмаш', cars: 10, west: ['brick', 'stalin'], east: ['brick'], floors: [3, 5], trees: 'bare', backdrop: 'panel', backFloors: [5, 9], shops: ['Столовая № 1', 'Инструменты', ...SHOPS],
    build(c) {
      const { b, r } = c, wh = M('plaster', 0xf3ede0, { rough: 0.8, snow: 0.9 });
      // House of culture with a portico.
      c.building({ x: 66, z: -88, d: 5, l: 12, floors: 3, style: 'stalin', color: '#cfa27a', roof: 'hip', roofColor: 0x5a4a44, face: -1 }); const px = 55.4, z = -88; columns(c, px, z - 9, z + 9, 8, G + 1.2, 9, 0.55, wh); for (let i = 0; i < 6; i++) b.box(stone(), px - 0.6 - i * 0.18, G + 1.1 - i * 0.2, z, 4 + i * 0.36, 0.2, 22 + i * 0.36); b.box(wh, px + 0.8, G + 10.8, z, 4.2, 1.1, 21, { bevel: 0.06 }); b.shape(wh, [[-10.6, 0], [10.6, 0], [0, 3.8]], 4, px - 1.2, G + 11.3, z, { ry: Math.PI / 2 }); c.solid(52, z - 11.5, 58, z + 11.5, 9);
      const st: P2[] = Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 0.42 : 1.05; return [Math.cos(a) * q, Math.sin(a) * q]; }); b.shape(M(null, 0xc8352a, { rough: 0.4, glow: 0.5 }), st, 0.12, px - 1.36, G + 12.6, z, { ry: Math.PI / 2 }); letters(c, 'ДОМ КУЛЬТУРЫ', px - 1.4, G + 10.8, z, 13, 0.95, -Math.PI / 2, '#ffcf8a', 1.6);
      // Factory: saw-tooth shop, gate and smoking chimneys.
      const br = M('brick', 0x9a4f3a, { rough: 0.9, snow: 0.8 }), mt = M('ribbed', 0x707a80, { rough: 0.7, metal: 0.4, snow: 0.9, tile: 2 }); b.span(br, 44, G, -60, 74, G + 7, -40); for (let i = 0; i < 5; i++) { const x = 44 + i * 6; b.shape(mt, [[0, 0], [6, 0], [0, 3.4]], 20, x, G + 7, -60); b.quad(lamp(0xffd49a, 0.9), [x - 0.02, G + 7.3, -60], [x - 0.02, G + 7.3, -40], [x - 0.02, G + 10.1, -40], [x - 0.02, G + 10.1, -60], 'unit'); } for (let q = -58; q < -41; q += 3.4) { b.box(lamp(0xffd49a, 1.1), 43.97, G + 4, q, 0.05, 3.2, 1.9); for (const e of [-0.5, 0, 0.5]) b.box(br, 43.93, G + 4, q + e, 0.05, 3.2, 0.06); } c.solid(43.8, -60, 74, -40, 9);
      for (const [x, q, h] of [[70, -52, 38], [80, -60, 46], [86, -44, 34]]) { b.cyl(br, x, G + h / 2, q, 2.1, 1.3, h, 20); for (const k of [0.82, 0.92]) b.cyl(M(null, 0xe9e5dc), x, G + h * k, q, 1.52, 1.46, h * 0.045, 20); b.sphere(lamp(0xff2a18, 6), x, G + h + 0.3, q - 1.3, 0.22, 8); c.halo(x, G + h + 0.3, q - 1.3, 0xff3020, 4); c.smoke(x, G + h, q, 5, 34); }
      for (const q of [-66, -61.5]) b.box(br, 40, G + 2.2, q, 1.2, 4.4, 1.2); b.box(darkSteel(), 40, G + 4.8, -63.75, 0.4, 0.6, 6); c.add(textSign(5.4, 0.5, 'Проходная', { bg: '#23282c', fg: '#ffcf8a', align: 'center', glow: 1.5 }), 39.78, G + 4.8, -63.75, -Math.PI / 2); c.solid(39.4, -66.6, 40.6, -65.4); c.solid(39.4, -62.1, 40.6, -60.9);
      plazaLamps(c, [[38, -100], [38, -78], [47, -78], [47, -100], [38, -56]]); for (let i = 0; i < 6; i++) c.tree('spruce', 44 + (i % 3) * 3.4, -110 - Math.floor(i / 3) * 4, 0.8 + r() * 0.4); c.walk.push([44, -88], [44, -72], [38, -68]);
    },
  },

  kosmonavtov: {
    plaza: 34, bus: 'Проспект Космонавтов', cars: 12, west: ['panel', 'panel', 'brick'], east: ['panel'], floors: [9, 9], trees: 'bare', backdrop: 'panel', backFloors: [9, 12], shops: ['Спорттовары', 'Детский мир', ...SHOPS],
    build(c) {
      const { b, r } = c, ti = M('metal', 0xc9d1d8, { rough: 0.28, metal: 0.95, snow: 0.35 }), X = 49, Z = -80;
      // Rocket on a curved plume.
      const pts: [number, number, number][] = Array.from({ length: 15 }, (_, i) => { const t = i / 14; return [X - 3.2 * (1 - t) ** 2 * 1.6 + t * 1.2, G + 0.6 + t * 22, Z + 2.6 * (1 - t) ** 2]; }); for (let i = 0; i < 14; i++) b.tube(ti, pts[i], pts[i + 1], 0.95 * (1 - i / 15) + 0.16, 12);
      b.at(X + 1.35, G + 22.4, Z, 0, () => { b.lathe(ti, 0, 0, 0, [[0.4, 0], [0.75, 0.3], [0.85, 2], [0.75, 4.2], [0.4, 5.8], [0, 7]], 20); for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 2, () => b.shape(M(null, 0xd9372c, { rough: 0.4 }), [[0.6, 0.2], [1.8, -0.9], [1.8, 0.1], [0.75, 2.2]], 0.1, 0, 0, -0.05)); });
      b.cyl(stone(), X, G + 0.3, Z, 7.5, 7.3, 0.6, 40); b.cyl(stone(), X, G + 0.75, Z, 5.4, 5.2, 0.4, 40); for (let k = 0; k < 10; k++) { const a = k * 0.628; b.box(lamp(0x9fd0ff, 4), X + Math.cos(a) * 6.2, G + 0.64, Z + Math.sin(a) * 6.2, 0.35, 0.08, 0.35); } c.halo(X, G + 5, Z, 0x3a6fc0, 24); c.halo(X, G + 14, Z, 0x24508f, 20); c.solid(X - 6, Z - 6, X + 6, Z + 6, 3);
      letters(c, 'ПОЕХАЛИ', X - 7.8, G + 1.3, Z, 7, 1.3, -Math.PI / 2, '#bfe0ff', 1.8);
      c.building({ x: 75, z: -104, d: 4, l: 12, floors: 9, style: 'panel', color: '#bcc3c6' }); c.building({ x: 75, z: -58, d: 4, l: 12, floors: 9, style: 'panel', color: '#cfc6b8' });
      // Yard with a play frame.
      for (const [x, z, q] of [[41, -112, 0xd9372c], [41, -108, 0x1d6fd1]]) { b.torus(M(null, q, { rough: 0.5, snow: 0.7 }), x, G, z, 1.8, 0.06, 24, {}, Math.PI); b.torus(M(null, q, { rough: 0.5, snow: 0.7 }), x, G, z + 2, 1.8, 0.06, 24, {}, Math.PI); for (let k = 0; k < 7; k++) { const a = 0.3 + k * 0.42; b.tube(steel(), [x + Math.cos(a) * 1.8, G + Math.sin(a) * 1.8, z], [x + Math.cos(a) * 1.8, G + Math.sin(a) * 1.8, z + 2], 0.03, 5); } c.solid(x - 1.9, z - 0.2, x + 1.9, z + 2.2, 1.6); }
      plazaLamps(c, [[38, -92], [38, -68], [60, -92], [60, -68], [38, -46]]); for (let i = 0; i < 9; i++) c.tree(i % 3 ? 'bare' : 'spruce', 36 + r() * 24, i % 2 ? -116 + r() * 8 : -48 + r() * 8, 0.8 + r() * 0.3); c.walk.push([40, -80], [58, -80], [48, -68], [48, -94]);
    },
  },

  vokzal: {
    plaza: 44, bus: 'Железнодорожный вокзал', cars: 14, west: ['brick', 'stalin'], east: ['stalin', 'brick'], floors: [4, 5], trees: 'bare', backdrop: 'panel', backFloors: [5, 9], shops: ['Камера хранения', 'Гостиница', 'Билеты', 'Горячие беляши', ...SHOPS],
    build(c) {
      const { b } = c, wh = M('stone', 0xdfe0dc, { rough: 0.6, snow: 0.9 });
      // Station hall: glass front between wings, clock, roof letters.
      for (const s of [-1, 1]) c.building({ x: 70, z: -80 + s * 25, d: 5, l: 8, floors: 3, style: 'office', color: '#d2cfc6', face: -1 });
      b.box(M('stone', 0xcfd0cb, { rough: 0.6 }), 71, G + 7, -80, 14, 14, 24.4); const gl = facade('glass', '#4d7488'); b.at(63.8, G + 1, -92, 0, () => b.quad(gl, [0, 0, 0], [0, 0, 24], [0, 11.6, 24], [0, 11.6, 0])); for (let z = -92; z <= -68; z += 3) b.box(wh, 63.6, G + 7, z, 0.5, 14, 0.5); b.box(wh, 70, G + 14.4, -80, 17.5, 0.9, 27, { bevel: 0.1 }); b.box(wh, 61.6, G + 4.6, -80, 5, 0.5, 20, { bevel: 0.08 }); for (let z = -88; z <= -72; z += 5.3) b.cyl(wh, 59.8, G + 2.2, z, 0.25, 0.25, 4.6, 14); b.box(lamp(0xffe9c6, 2), 61.6, G + 4.3, -80, 3, 0.05, 18);
      letters(c, 'БАРНАУЛ', 61.6, G + 16.6, -80, 18, 2.9, -Math.PI / 2, '#ff4a38', 2.6); for (let z = -88; z <= -72; z += 2.6) b.box(darkSteel(), 62, G + 16, z, 0.1, 3, 0.1); c.halo(61, G + 16.6, -80, 0x8a1a10, 20);
      b.cyl(M(null, 0xfbf6e8, { glow: 0.9 }), 63.2, G + 12.2, -80, 1.5, 1.5, 0.2, 36, { rz: Math.PI / 2 }); b.torus(blackMat(), 63.1, G + 12.2, -80, 1.52, 0.1, 40, { ry: Math.PI / 2 }); b.box(blackMat(), 63.06, G + 12.6, -80, 0.04, 0.95, 0.12); b.box(blackMat(), 63.06, G + 12.3, -79.6, 0.04, 0.12, 0.8); c.solid(63, -93, 80, -67, 14); for (let z = -88; z <= -72; z += 5.3) c.solid(59.5, z - 0.3, 60.1, z + 0.3);
      // Carriages waiting behind the building.
      for (let i = 0; i < 7; i++) { const z = -160 + i * 25; b.box(M('ribbed', i % 2 ? 0x8a2f2a : 0x5f6a72, { rough: 0.6, metal: 0.3, snow: 0.9, tile: 3 }), 90, G + 2.6, z, 3, 3.2, 24, { bevel: 0.2 }); for (let k = 0; k < 9; k++) b.box(lamp(0xffd9a0, 1.2), 88.46, G + 3, z - 10 + k * 2.5, 0.05, 0.9, 1.3); }
      // Memorial: stele, wall and an eternal flame.
      const gr = M('stone', 0xa4a6a8, { rough: 0.5, snow: 0.9 }); b.box(gr, 44, G + 9, -108, 1.6, 18, 2.6, { bevel: 0.05 }); b.box(gr, 44, G + 0.3, -108, 9, 0.6, 9, { bevel: 0.05 }); b.box(M('stone', 0x6a2f2a, { rough: 0.35, snow: 0.8 }), 47.5, G + 1.7, -108, 0.8, 2.6, 8); const s0: P2[] = Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 0.45 : 1.1; return [Math.cos(a) * q, Math.sin(a) * q]; }); b.shape(bronze(), s0, 0.25, 41, G + 0.62, -108, { rx: -Math.PI / 2 }); const fl = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 9), lamp(0xff8a2a, 5)); c.add(fl, 41, G + 1.25, -107.9); c.tick.push((t) => { fl.scale.set(1 + Math.sin(t * 13) * 0.12, 1 + Math.sin(t * 9.3) * 0.2 + Math.sin(t * 17) * 0.1, 1 + Math.cos(t * 11) * 0.12); }); c.halo(41, G + 1.4, -108, 0xff8a30, 5); c.solid(39.6, -112.4, 48.4, -103.6, 1); 
      plazaLamps(c, [[37, -92], [37, -68], [50, -92], [50, -68], [37, -50], [52, -50]]); for (const [x, z] of [[40, -46], [46, -46], [52, -44], [38, -118], [50, -118]]) c.tree('bare', x, z, 1); c.walk.push([42, -80], [54, -84], [54, -74], [48, -60]);
    },
  },

  malakhova: {
    plaza: 40, tram: true, bus: 'Улица Малахова', cars: 14, west: ['panel', 'brick'], east: ['panel'], floors: [5, 9], trees: 'bare', backdrop: 'panel', backFloors: [9, 10], shops: ['Ткани', 'Обувь', ...SHOPS],
    build(c) {
      const { b, r } = c, or = M(null, 0xe0702a, { rough: 0.45, snow: 0.9 }), gr = M('metal', 0xb3bbc0, { rough: 0.5, metal: 0.4, snow: 0.9 });
      // Shopping centre with a coloured facade.
      b.span(gr, 52, G, -112, 84, G + 13, -48); const pal = [0xe0702a, 0xf0a030, 0xb5481b, 0xf6cf6a, 0xe9e2d2]; for (let i = 0; i < 20; i++) for (let k = 0; k < 4; k++) b.box(M(null, pal[Math.floor(r() * 5)], { rough: 0.5 }), 51.9, G + 6 + k * 1.75, -110.4 + i * 3.2, 0.2, 1.65, 3.1); b.at(51.85, G + 0.6, -110, 0, () => b.quad(facade('glass', '#4d7488'), [0, 0, 0], [0, 0, 60], [0, 4.4, 60], [0, 4.4, 0])); b.box(or, 49.5, G + 5.2, -80, 6, 0.6, 18, { bevel: 0.1 }); for (const z of [-87.5, -72.5]) b.cyl(gr, 47, G + 2.5, z, 0.22, 0.22, 5, 14); b.box(lamp(0xffe9c6, 2.4), 49.5, G + 4.86, -80, 3.6, 0.05, 15); letters(c, 'ТОРГОВЫЙ ЦЕНТР', 51.4, G + 14.6, -80, 26, 2.4, -Math.PI / 2, '#ffb25a', 2.2); c.halo(49, G + 14, -80, 0x7a3f12, 22); c.solid(51.6, -112, 84, -48, 13); for (const z of [-87.5, -72.5]) c.solid(46.8, z - 0.2, 47.2, z + 0.2);
      // Market stalls with awnings.
      for (let i = 0; i < 4; i++) { const z = -112 + i * 5.4, x = 40; b.box(M(null, i % 2 ? 0xd9372c : 0x1f8a4c, { rough: 0.7, snow: 0.7 }), x, G + 2.5, z, 3.2, 0.1, 4.4, { rz: 0.12 }); for (const s of [-1.4, 1.4]) for (const q of [-2, 2]) b.box(steel(), x + s, G + 1.2, z + q, 0.05, 2.5, 0.05); b.box(M('wood', 0xa9754a), x, G + 0.85, z, 1.6, 0.08, 3.8); for (let k = 0; k < 14; k++) b.sphere(M(null, [0xe88a1c, 0xb8261c, 0x6f9a2a, 0xe9d23a][k % 4], { rough: 0.5 }), x - 0.6 + r() * 1.2, G + 0.98, z - 1.7 + r() * 3.4, 0.1, 7); b.sphere(lamp(0xffd9a0, 5), x, G + 2.15, z, 0.09, 8); c.halo(x, G + 2.1, z, 0xffc070, 3); c.solid(x - 1, z - 2, x + 1, z + 2, 1); }
      plazaLamps(c, [[37, -66], [37, -54], [46, -62], [37, -90]]); for (let i = 0; i < 6; i++) c.tree('bare', 38 + i * 2, -42 - (i % 2) * 5, 0.8 + r() * 0.3); c.walk.push([43, -80], [43, -96], [43, -58]);
    },
  },

  pavlovsky: {
    plaza: 34, bus: 'Павловский тракт', cars: 20, west: ['tower', 'glass'], east: ['tower'], floors: [12, 17], trees: 'bare', backdrop: 'tower', backFloors: [16, 25], shops: ['Автозапчасти', 'Шины', 'Мебель', ...SHOPS],
    build(c) {
      const { b, r } = c, gr = M('metal', 0x8b9298, { rough: 0.5, metal: 0.5, snow: 0.8 });
      // Gantry with road signs across the avenue.
      for (const x of [-13.6, 13.6]) { b.box(gr, x, G + 3.6, -40, 0.4, 7.4, 0.4); c.solid(x - 0.3, -40.3, x + 0.3, -39.7); } for (const y of [6.7, 7.4]) b.box(gr, 0, G + y, -40, 27.6, 0.16, 0.2); for (let x = -13; x < 13; x += 1.3) b.tube(gr, [x, G + 6.7, -40], [x + 1.3, G + 7.4, -40], 0.04, 5);
      const road = (lines: string[], x: number) => { c.add(panel(7.6, 2.8, 110, (g, W, H) => { g.fillStyle = '#1b56a8'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(12, 12, W - 24, H - 24); g.fillStyle = '#fff'; g.textBaseline = 'middle'; lines.forEach((t, i) => { const [a, d] = t.split('|'); g.font = `700 ${H * 0.2}px "Onest Variable"`; g.textAlign = 'left'; g.fillText(a, W * 0.1, H * (0.25 + i * 0.26)); g.textAlign = 'right'; g.fillText(d, W * 0.92, H * (0.25 + i * 0.26)); }); }, { glow: 0.85 }), x, G + 7, -40.16, Math.PI); b.box(gr, x, G + 7, -40.08, 7.7, 2.9, 0.08); };
      road(['Аэропорт|9', 'Павловск|52', 'Камень-на-Оби|190'], -7); road(['Центр|7', 'Новосибирск|225', 'Рубцовск|290'], 7);
      // Petrol station.
      const X = 47, Z = -78; b.box(M(null, 0xf2f4f5, { rough: 0.35, snow: 1 }), X, G + 5.6, Z, 13, 0.9, 20, { bevel: 0.1 }); b.box(M(null, 0x1f9d55, { rough: 0.35, glow: 0.6 }), X, G + 5.6, Z, 13.1, 0.34, 20.1); for (const z of [-7, 0, 7]) for (let k = -1; k <= 1; k += 1) b.box(lamp(0xffffff, 4), X + k * 4, G + 5.13, Z + z, 1.4, 0.05, 1.4); for (const z of [-6, 6]) for (const x of [-3, 3]) { b.box(gr, X + x, G + 2.6, Z + z, 0.4, 5.2, 0.4); b.box(M(null, 0xe9ecee, { rough: 0.4 }), X + x, G + 0.95, Z + z + 1.2, 0.8, 1.9, 0.6, { bevel: 0.05 }); b.box(lamp(0x9fe8c4, 1.6), X + x - 0.41, G + 1.4, Z + z + 1.2, 0.02, 0.35, 0.4); b.box(stone(), X + x, G + 0.1, Z + z + 0.5, 1.4, 0.2, 3.4); c.solid(X + x - 0.7, Z + z - 1.2, X + x + 0.7, Z + z + 2.2, 2); } c.halo(X, G + 4, Z, 0x5a8a7a, 22);
      b.box(M(null, 0xf2f4f5, { rough: 0.4, snow: 0.9 }), 60, G + 2.1, Z, 7, 4.2, 14, { bevel: 0.06 }); b.box(lamp(0xffeccb, 1.4), 56.46, G + 1.8, Z, 0.05, 2.6, 11); c.add(textSign(6, 0.7, 'Дорожный', { bg: '#1f9d55', align: 'center', glow: 1.4 }), 56.4, G + 3.7, Z, -Math.PI / 2); c.solid(56.4, Z - 7, 64, Z + 7, 5);
      c.building({ x: 80, z: -118, d: 5, l: 7, floors: 24, style: 'tower', color: '#d08a4a' }); c.building({ x: 84, z: -84, d: 5, l: 7, floors: 19, style: 'tower', color: '#7f98a8' }); c.building({ x: 80, z: -48, d: 5, l: 7, floors: 22, style: 'tower', color: '#c2b8a6' });
      plazaLamps(c, [[35, -96], [35, -60], [60, -98], [60, -58]]); for (let i = 0; i < 7; i++) c.tree(i % 2 ? 'spruce' : 'bare', 37 + r() * 20, i % 2 ? -114 + r() * 10 : -46 + r() * 7, 0.8 + r() * 0.3); c.walk.push([36, -80], [36, -100], [52, -98]);
    },
  },

  vlasikha: {
    plaza: 44, village: true, bus: 'Посёлок Власиха', cars: 4, west: [], east: [], floors: [1, 2], trees: 'pine', backdrop: 'brick', backFloors: [2, 3], shops: SHOPS,
    build(c) {
      const { b, r } = c;
      // Log houses with carved windows, fences and smoking stoves.
      const izba = (x: number, z: number, face: 1 | -1, hue: number) => {
        const w = 7.4, l = 8.6, h = 3.3, log = M('log', [0xa87a4e, 0x8d6440, 0xb98a58][Math.floor(r() * 3)], { rough: 0.9 }), rf = M('metal', [0x6d3a30, 0x3f5a4a, 0x4a5560][Math.floor(r() * 3)], { rough: 0.7, snow: 1 }), tr = M(null, hue, { rough: 0.6 }), wh = M(null, 0xf3f3ee, { rough: 0.6, snow: 0.5 });
        b.at(x, G, z, face > 0 ? 0 : Math.PI, () => {
          b.box(stone(), 0, 0.25, 0, w + 0.2, 0.5, l + 0.2); b.box(log, 0, 0.5 + h / 2, 0, w, h, l); for (const s of [-1, 1]) for (const q of [-1, 1]) b.box(log, (s * w) / 2, 0.5 + h / 2, (q * l) / 2, 0.34, h, 0.34);
          const e = 0.7, rh = 3.1, y = 0.5 + h; for (const s of [-1, 1]) { const a: [number, number, number] = [0, y + rh, s > 0 ? l / 2 + e : -l / 2 - e], d: [number, number, number] = [0, y + rh, s > 0 ? -l / 2 - e : l / 2 + e], p: [number, number, number] = [s * (w / 2 + e), y - 0.45, d[2]], q: [number, number, number] = [s * (w / 2 + e), y - 0.45, a[2]]; b.quad(rf, q, p, d, a); b.quad(M('wood', 0x8d6a48), a, d, p, q); }
          for (const q of [-1, 1]) { b.shape(M('wood', 0xb58a5c, { rough: 0.8 }), [[-w / 2, 0], [w / 2, 0], [0, rh - 0.4]], 0.1, 0, y, (q * l) / 2 - 0.05); }
          const win = (px: number, pz: number, ry: number) => b.at(px, 2.15, pz, ry, () => { b.box(tr, 0, 0, 0.05, 1.5, 1.75, 0.1); b.box(wh, 0, 0, 0.09, 1.12, 1.3, 0.08); b.box(lamp(0xffc878, 1.5), 0, 0, 0.12, 0.94, 1.12, 0.05); b.box(wh, 0, 0, 0.15, 0.05, 1.12, 0.04); b.box(wh, 0, 0.2, 0.15, 0.94, 0.05, 0.04); b.shape(tr, [[-0.85, 0], [0.85, 0], [0.5, 0.28], [0, 0.5], [-0.5, 0.28]], 0.1, 0, 0.88, 0.02); for (const s of [-1, 1]) b.box(tr, s * 0.98, 0, 0.05, 0.42, 1.3, 0.06); });
          for (const q of [-2.6, 0, 2.6]) win(w / 2, q, Math.PI / 2); win(-1.6, l / 2, 0); win(1.6, l / 2, 0); win(0, -l / 2, Math.PI);
          b.box(M('brick', 0xa55a44, { snow: 0.8 }), -1.2, y + rh, 1.2, 0.7, 2.2, 0.7);
        });
        const cx = x + (face > 0 ? -1.2 : 1.2); c.smoke(cx, G + 8, z + (face > 0 ? 1.2 : -1.2), 1.5, 15); c.solid(x - w / 2 - 0.2, z - l / 2 - 0.2, x + w / 2 + 0.2, z + l / 2 + 0.2, 6); c.halo(x + face * 5, G + 2, z, 0x5a3a18, 9);
      };
      const picket = (x: number, z0: number, z1: number, col: number) => { const m = M('wood', col, { rough: 0.8, snow: 0.7 }); for (let z = z0; z < z1; z += 0.2) b.box(m, x, G + 0.62, z, 0.04, 1.15 + 0.08 * Math.sin(z * 9), 0.13); for (const y of [0.35, 0.95]) b.box(m, x + 0.05, G + y, (z0 + z1) / 2, 0.05, 0.08, z1 - z0); c.solid(x - 0.1, z0, x + 0.1, z1, 1.4); };
      const hue = [0x2d6fb0, 0xe9e9e2, 0x2f8a5a, 0x5a9ac0]; let i = 0;
      for (const z of [-152, -134, -116, -64, -44, -22, -2]) { izba(-40, z, 1, hue[i++ % 4]); picket(-33.4, z - 8, z + 8, [0x4d7a94, 0x7d5a3c, 0x5d7a55][i % 3]); } for (const z of [-154, -134, -18, 2]) { izba(40.5, z, -1, hue[i++ % 4]); picket(33.4, z - 8, z + 8, [0x4d7a94, 0x7d5a3c][i % 2]); }
      // Wooden chapel in the clearing.
      const X = 56, Z = -80, log = M('log', 0xb98a58, { rough: 0.9 }), rf = M('metal', 0x3f5a4a, { rough: 0.7, snow: 0.9 }); b.box(stone(), X, G + 0.3, Z, 9, 0.6, 9); b.box(log, X, G + 3.2, Z, 6.6, 5.4, 6.6); b.cyl(rf, X, G + 7.3, Z, 5.4, 2.0, 2.8, 4, { ry: Math.PI / 4 }); b.cyl(log, X, G + 9.7, Z, 1.6, 1.6, 2.6, 8); b.cyl(rf, X, G + 11.6, Z, 2.2, 0.6, 1.4, 8); b.cyl(log, X, G + 12.6, Z, 0.5, 0.5, 1, 10); b.lathe(gold(), X, G + 13, Z, [[0.45, 0], [0.8, 0.4], [0.85, 0.8], [0.55, 1.4], [0.15, 1.95], [0.04, 2.4], [0, 2.4]], 20); b.box(gold(), X, G + 16.1, Z, 0.07, 1.4, 0.07); b.box(gold(), X, G + 16.3, Z, 0.07, 0.07, 0.8); b.box(gold(), X, G + 15.9, Z, 0.07, 0.07, 0.4, { rx: 0.4 });
      b.box(log, X - 4.2, G + 2, Z, 2, 3, 3); b.box(rf, X - 4.3, G + 3.7, Z, 2.8, 0.2, 3.8); b.box(M('wood', 0x7a4a2c), X - 5.23, G + 1.8, Z, 0.08, 2.4, 1.4); b.box(lamp(0xffd08a, 2.5), X - 5.25, G + 3.25, Z, 0.08, 0.2, 0.3); for (const s of [-1, 1]) b.box(lamp(0xffc070, 1.5), X - 3.33, G + 3.6, Z + s * 2.4, 0.05, 1.3, 0.6); c.halo(X - 5.4, G + 3, Z, 0xffb060, 4); c.solid(X - 5.3, Z - 4.4, X + 4.4, Z + 4.4, 8);
      // Pines all around.
      for (let k = 0; k < 170; k++) { const side = r() < 0.5 ? 1 : -1, x = side * (52 + r() * 70), z = -205 + r() * 250; if (side > 0 && x < 76 && z > -122 && z < -38 && Math.hypot(x - X, z - Z) < 15 + r() * 9) continue; if (side > 0 && x < 48 && z > -124 && z < -36) continue; c.tree('pine', x, z, 0.85 + r() * 0.5); }
      for (const [x, z] of [[38, -104], [44, -112], [37, -58], [45, -50], [66, -106], [68, -58]]) c.tree('pine', x, z, 1 + r() * 0.3); for (const [x, z] of [[41, -96], [42, -63], [62, -98]]) c.tree('spruce', x, z, 0.8);
      // Snowman and firewood.
      const sn = M('snow', 0xffffff, { rough: 0.9 }); b.sphere(sn, 37, G + 0.5, -73, 0.62, 18); b.sphere(sn, 37, G + 1.35, -73, 0.44, 16); b.sphere(sn, 37, G + 1.98, -73, 0.29, 14); b.cyl(M(null, 0xe8761c), 36.68, G + 1.98, -73, 0.05, 0.005, 0.34, 8, { rz: Math.PI / 2 }); for (const q of [-0.1, 0.1]) b.sphere(blackMat(), 36.75, G + 2.07, -73 + q, 0.032, 6); b.cyl(M(null, 0x3a6ea5, { snow: 0.3 }), 37, G + 2.3, -73, 0.2, 0.17, 0.26, 12); b.torus(M(null, 0xc9402f), 37, G + 1.72, -73, 0.27, 0.06, 18, { rx: Math.PI / 2 }); c.solid(36.5, -73.5, 37.5, -72.5, 2);
      for (let q = 0; q < 26; q++) b.cyl(M('wood', q % 3 ? 0xc49a66 : 0x9a6a40), -31.6, G + 0.13 + Math.floor(q / 9) * 0.23, -76 + (q % 9) * 0.25 + (Math.floor(q / 9) % 2) * 0.12, 0.12, 0.12, 0.9, 9, { rz: Math.PI / 2 });
      plazaLamps(c, [[36, -90], [36, -68], [47, -88], [47, -72]]); c.walk.push([42, -80], [46, -88], [40, -70]);
    },
  },
} satisfies Partial<Record<StationId, StreetPlan>>;

export const PLANS: Record<StationId, StreetPlan> = { ...BUILT, pokrovskaya: BUILT.demidovskaya, yubileyny: BUILT.vlasikha, potok: BUILT.transmash, izumrudny: BUILT.oktyabrya };
