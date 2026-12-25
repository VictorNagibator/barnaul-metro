/** Trees, snowfall, smoke, sky. */
import * as THREE from 'three';
import { Builder, type P2 } from '../gfx/Builder';
import { M } from '../gfx/materials';
import { glowTexture } from '../gfx/textures';
import { rng, type Rng } from '../core/math';

type Leafless = 'bare' | 'birch' | 'poplar';
/** Bare winter tree grown by recursive branching; snow comes from the material. lite keeps fewer twigs for the distance. */
function bareTree(seed: number, h: number, kind: Leafless, lite: boolean): THREE.Mesh[] {
  const b = new Builder(), g = new THREE.Group(), r = rng(seed), twig = M('wood', kind === 'birch' ? 0x5a4640 : 0x4d443d, { rough: 0.95, snow: 0.9 }), bark = kind === 'birch' ? M('plaster', 0xe4e2dc, { rough: 0.9 }) : twig, depth = lite ? 4 : 5, poplar = kind === 'poplar';
  const grow = (p: THREE.Vector3, d: THREE.Vector3, len: number, rad: number, lvl: number) => {
    const q = p.clone().addScaledVector(d, len);
    b.tube(lvl < 2 ? bark : twig, [p.x, p.y, p.z], [q.x, q.y, q.z], rad, lite ? 3 : lvl < 2 ? 7 : lvl < 4 ? 4 : 3);
    if (lvl >= depth) return;
    const n = lvl === 0 ? (poplar ? 5 : 4) : lvl < 3 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + r() * 1.6, tilt = poplar ? 0.12 + r() * 0.2 : 0.32 + r() * 0.42 + lvl * 0.05;
      const side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), nd = d.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(side, Math.sin(tilt)); nd.y += kind === 'birch' && lvl > 2 ? -0.35 : poplar ? 0.35 : 0.1; nd.normalize();
      grow(p.clone().addScaledVector(d, len * (i === 0 ? 1 : (poplar ? 0.4 : 0.72) + r() * (poplar ? 0.6 : 0.28))), nd, len * (0.62 + r() * 0.16), rad * 0.6, lvl + 1);
    }
  };
  grow(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3((r() - 0.5) * 0.08, 1, (r() - 0.5) * 0.08).normalize(), h * 0.3, h * (kind === 'birch' ? 0.016 : 0.022), 0);
  if (kind === 'birch' && !lite) for (let i = 0; i < 12; i++) b.box(M(null, 0x2a2624, { rough: 0.9 }), 0, 0.3 + i * h * 0.024, 0, h * 0.03, 0.035, h * 0.03, { ry: i });
  return b.build(g);
}
/** Spruce: overlapping skirts with a ragged edge. */
function spruce(seed: number, h: number, lite: boolean): THREE.Mesh[] {
  const b = new Builder(), g = new THREE.Group(), r = rng(seed), needle = M('snow', 0x1f3b2a, { rough: 0.95, snow: 0.85, double: true });
  b.cyl(M('wood', 0x4d3a2b, { rough: 0.95 }), 0, h * 0.06, 0, h * 0.02, h * 0.018, h * 0.14, 7);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const t = i / n, y = h * (0.1 + t * 0.82), R = h * 0.21 * (1 - t) + 0.12, H = h * 0.17 * (1 - t * 0.45), seg = lite ? 10 : 18, geo = new THREE.ConeGeometry(R, H, seg, lite ? 1 : 2, true), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) if (p.getY(k) < -H * 0.4) { const s = (k % 2 ? 1.12 : 0.74) + r() * 0.16; p.setX(k, p.getX(k) * s); p.setZ(k, p.getZ(k) * s); p.setY(k, p.getY(k) - (k % 2 ? R * 0.14 : 0)); }
    geo.computeVertexNormals(); b.geo(needle, geo, new THREE.Matrix4().makeRotationY(r() * 6).setPosition(0, y + H * 0.3, 0)); geo.dispose();
  }
  return b.build(g);
}
/** Pine: tall bare trunk and a cloud-like crown, as in the ribbon forest. */
function pine(seed: number, h: number, lod: number): THREE.Mesh[] {
  const lite = lod > 0;
  const b = new Builder(), g = new THREE.Group(), r = rng(seed), bark = M('wood', 0xa0623a, { rough: 0.95 }), needle = M('snow', 0x35563a, { rough: 0.95, snow: 0.7 }), N = lite ? 12 : 30;
  b.lathe(bark, 0, 0, 0, [[h * 0.02, -0.1], [h * 0.016, h * 0.1], [h * 0.011, h * 0.7], [h * 0.004, h * 0.96]], lite ? 5 : 8);
  for (let i = 0; i < N; i++) {
    // Tufts sit at the ends of the branches, denser and smaller towards the top.
    const t = i / N, a = i * 2.4 + r(), y = h * (0.56 + t * 0.44), d = h * 0.125 * Math.sqrt(1 - t * 0.92) * (0.45 + r() * 0.75), x = Math.cos(a) * d, z = Math.sin(a) * d, s = h * (lite ? 0.062 : 0.043) * (1.2 - t * 0.45) * (0.8 + r() * 0.4);
    if (lod < 2) b.tube(bark, [0, y - h * 0.035, 0], [x, y, z], h * 0.0028, lite ? 3 : 4);
    const geo = new THREE.IcosahedronGeometry(1, lod < 2 ? 1 : 0), p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const q = 0.8 + 0.35 * Math.abs(Math.sin(p.getX(k) * 5 + i) * Math.cos(p.getZ(k) * 4 + i)); p.setXYZ(k, p.getX(k) * q, p.getY(k) * q, p.getZ(k) * q); }
    geo.computeVertexNormals(); b.geo(needle, geo, new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeScale(s * 1.45, s * 0.7, s * 1.2)).setPosition(x, y, z)); geo.dispose();
  }
  return b.build(g);
}

export type TreeKind = Leafless | 'spruce' | 'pine';
const library = new Map<string, THREE.Mesh[]>();
const model = (k: TreeKind, v: number, lod: number) => {
  // Bare trees have no third level: fewer twigs would thin out the crown.
  const l = k === 'pine' ? lod : Math.min(lod, 1), key = `${k}${v}${l}`; let m = library.get(key);
  if (!m) library.set(key, (m = k === 'spruce' ? spruce(v * 13 + 3, 8, l > 0) : k === 'pine' ? pine(v * 29 + 1, 17, l) : bareTree(v * 71 + 5, k === 'poplar' ? 13 : 8.5, k, l > 0)));
  return m;
};
/** Full trees up to the first distance, simple ones up to the second, m. */
const NEAR = 58, MID = 115;
interface Stand { x: number; y: number; z: number; r: number; lod: number; m: THREE.Matrix4 }
interface Grove { trees: Stand[]; lots: { meshes: THREE.InstancedMesh[]; at: THREE.InstancedBufferAttribute; n: number }[] }
/** All trees of a street. Only those in view are drawn, plus the close ones, whose shadows may fall into view. */
export class Forest {
  private groves: Grove[] = [];
  private seen = new THREE.Vector3(1e9, 0, 0); private dir = new THREE.Vector3(); private d = new THREE.Vector3();
  private frustum = new THREE.Frustum(); private pm = new THREE.Matrix4(); private ball = new THREE.Sphere();

  constructor(group: THREE.Object3D, spots: { x: number; z: number; kind: TreeKind; s: number; y: number }[], r: Rng) {
    const by = new Map<string, typeof spots>(), up = new THREE.Vector3();
    for (const t of spots) { const k = `${t.kind}|${Math.floor(r() * 3)}`; by.set(k, [...(by.get(k) ?? []), t]); }
    for (const [k, list] of by) {
      const tall = list[0].kind === 'pine' ? 17 : list[0].kind === 'poplar' ? 13 : 8.5, lots: Grove['lots'] = [];
      for (let lod = 0; lod < 3; lod++) {
        const at = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 16), 16); at.setUsage(THREE.DynamicDrawUsage);
        const meshes = model(list[0].kind, +k.split('|')[1], lod).map((m) => {
          const im = new THREE.InstancedMesh(m.geometry, m.material as THREE.Material, 0);
          im.instanceMatrix = at; im.castShadow = lod === 0; im.frustumCulled = false; im.userData.shared = true; im.matrixAutoUpdate = false; group.add(im); return im;
        });
        lots.push({ meshes, at, n: 0 });
      }
      this.groves.push({ lots, trees: list.map((t) => ({ x: t.x, y: t.y + (tall * t.s) / 2, z: t.z, r: tall * t.s * 0.62, lod: -1, m: new THREE.Matrix4().makeRotationY(t.x * 3.7 + t.z).scale(up.set(t.s, t.s * (0.92 + ((t.x * 7) % 1) * 0.08), t.s)).setPosition(t.x, t.y, t.z) })) });
    }
  }

  update(cam: THREE.PerspectiveCamera) {
    // Sorting again after every small turn is enough: the margin below covers what comes into view in between.
    cam.updateMatrixWorld(); cam.getWorldDirection(this.d); const p = cam.position;
    if (this.seen.distanceToSquared(p) < 0.25 && this.dir.dot(this.d) > 0.9997) return;
    this.seen.copy(p); this.dir.copy(this.d);
    this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
    for (const g of this.groves) {
      for (const l of g.lots) l.n = 0;
      for (const t of g.trees) {
        const d = Math.hypot(t.x - p.x, t.z - p.z), soft = (k: number, e: number) => k + (t.lod >= 0 && t.lod <= e ? 3 : -3);
        t.lod = d < soft(NEAR, 0) ? 0 : d < soft(MID, 1) ? 1 : 2;
        this.ball.center.set(t.x, t.y, t.z); this.ball.radius = t.r + 0.6 + d * 0.03; if (t.lod && !this.frustum.intersectsSphere(this.ball)) continue;
        const l = g.lots[t.lod]; t.m.toArray(l.at.array, l.n++ * 16);
      }
      for (const l of g.lots) { for (const m of l.meshes) { m.count = l.n; m.visible = l.n > 0; } if (l.n) { l.at.clearUpdateRanges(); l.at.addUpdateRange(0, l.n * 16); l.at.needsUpdate = true; } }
    }
  }
}

/** Snowflakes in a box that wraps around the camera. */
export class Snowfall {
  readonly points: THREE.Points;
  private m: THREE.ShaderMaterial;
  constructor(n = 5200) {
    const p = new Float32Array(n * 3), r = rng(77); for (let i = 0; i < p.length; i++) p[i] = r();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.m = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, cam: { value: new THREE.Vector3() }, col: { value: new THREE.Color(1, 1, 1) }, floorY: { value: 16 } }, transparent: true, depthWrite: false,
      vertexShader: `uniform float t; uniform vec3 cam; uniform float floorY; varying float a;
void main(){ vec3 b = vec3(44.0, 22.0, 44.0); vec3 q = position * b; float s = 0.7 + position.x * 0.9;
q.y -= t * s; q.x += sin(t * 0.6 + position.z * 30.0) * 0.6 + t * 0.35; q.z += cos(t * 0.5 + position.x * 30.0) * 0.6;
vec3 w = cam + mod(q - cam, b) - b * 0.5; a = smoothstep(floorY, floorY + 0.3, w.y); vec4 v = viewMatrix * vec4(w, 1.0); float d = -v.z; a *= smoothstep(0.3, 1.2, d) * smoothstep(23.0, 14.0, length(w - cam));
gl_PointSize = clamp((11.0 + position.y * 12.0) / d * 1.6, 1.4, 16.0); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'uniform vec3 col; varying float a; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(col, smoothstep(0.5, 0.1, d) * a * 0.75); }',
    });
    this.points = new THREE.Points(g, this.m); this.points.frustumCulled = false; this.points.renderOrder = 8;
  }
  update(t: number, cam: THREE.Vector3, color: THREE.Color) { this.m.uniforms.t.value = t; this.m.uniforms.cam.value.copy(cam); this.m.uniforms.col.value.copy(color); }
}

/** Slow smoke column: chimneys and the ship's funnel. */
export function smoke(x: number, y: number, z: number, size: number, height: number, uniforms: { t: { value: number }; col: { value: THREE.Color } }): THREE.Points {
  const n = 26, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([i / n, (i * 0.618) % 1, (i * 0.37) % 1], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, o: { value: new THREE.Vector3(x, y, z) }, s: { value: size }, h: { value: height }, map: { value: glowTexture() } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float t, s, h; uniform vec3 o; varying float a; void main(){ float k = fract(position.x + t * 0.035); vec3 w = o + vec3(k * k * h * 0.7 + sin(k * 9.0 + position.y * 6.0) * s * 0.25 * k, k * h, (position.z - 0.5) * s * k); a = smoothstep(0.0, 0.08, k) * (1.0 - k); vec4 v = viewMatrix * vec4(w, 1.0); gl_PointSize = min(420.0, s * (0.6 + k * 2.8) * 620.0 / -v.z); gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'uniform sampler2D map; uniform vec3 col; varying float a; void main(){ gl_FragColor = vec4(col, texture2D(map, gl_PointCoord).r * a * 0.42); }',
  });
  const q = new THREE.Points(g, m); q.frustumCulled = false; q.renderOrder = 6;
  return q;
}

export interface SkyColors { top: number; mid: number; horizon: number; glow: number; stars: number; cloud: number }
export class Sky {
  readonly mesh: THREE.Mesh;
  readonly m: THREE.ShaderMaterial;
  constructor() {
    this.m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, stars: { value: 0 }, cloud: { value: new THREE.Color() }, t: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 top, mid, hor, glow, sun, cloud; uniform float stars, t; varying vec3 d;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec3 v = normalize(d); float y = max(v.y, 0.0);
vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, y)); c = mix(c, top, smoothstep(0.15, 0.75, y));
float s = max(dot(v, normalize(sun)), 0.0); c += glow * (pow(s, 5.0) * 0.55 + pow(s, 60.0) * 0.7) * (1.0 - smoothstep(0.0, 0.7, y) * 0.6);
vec2 q = v.xz / (y + 0.16) * 1.3 + t * 0.004; float f = n(q) * 0.5 + n(q * 2.1) * 0.25 + n(q * 4.3) * 0.125 + n(q * 8.7) * 0.0625;
float cl = smoothstep(0.42, 0.72, f) * smoothstep(0.02, 0.2, y); c = mix(c, cloud + glow * pow(s, 3.0) * 0.4, cl * 0.75);
vec2 g = v.xz / (1.0 + v.y) * 160.0; float st = step(0.9965, h(floor(g))) * smoothstep(0.45, 0.0, length(fract(g) - 0.5)); c += st * stars * (1.0 - cl) * smoothstep(0.05, 0.3, y) * (0.6 + 0.4 * sin(t * 2.0 + h(floor(g)) * 90.0));
gl_FragColor = vec4(c, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
  }
  set(c: SkyColors, sun: [number, number, number]) { const u = this.m.uniforms; u.top.value.setHex(c.top); u.mid.value.setHex(c.mid); u.hor.value.setHex(c.horizon); u.glow.value.setHex(c.glow); u.cloud.value.setHex(c.cloud); u.stars.value = c.stars; u.sun.value.set(...sun); }
}
/** Lumpy snow ridge along Z. */
export function snowRidge(b: Builder, mat: THREE.Material, x: number, z0: number, z1: number, w: number, h: number, y: number, r: Rng) {
  const step = 1.1, prof = (k: number): P2[] => { const q = Array.from({ length: 7 }, (_, i): P2 => { const t = i / 6; return [x - w / 2 + w * t, y - 0.03 + Math.sin(t * Math.PI) * h * k * (0.85 + r() * 0.3)]; }); return q; };
  let a = prof(0.05);
  for (let z = z0; z < z1 - 0.01; z += step) { const e = z + step >= z1, c = prof(e ? 0.05 : 0.55 + r() * 0.6); b.sweep(mat, a, z, Math.min(z1, z + step), { flip: true, smooth: true, pts1: c }); a = c; }
}
